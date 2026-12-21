"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_IMAGE_MODEL, getImageModel } from "@/lib/imageModels";
import { DEFAULT_IMAGE_STYLE } from "@/lib/imageStyles";
import {
  DEFAULT_ILLUSTRATION_MODE,
  getIllustrationMode,
  ILLUSTRATION_MODES,
  shouldUseSectionArt,
} from "@/lib/illustrationModes";
import {
  MAX_ILLUSTRATED_CHAPTERS,
  STITCH_STATUS,
  applyFullBookUnlock,
  applyFullBookLock,
  createReadyProgress,
  createCompleteProgress,
  createErrorProgress,
  createParsingProgress,
  PHASES,
  setStitchingProgress,
  withReadyPlacement,
} from "@/lib/generationProgress";
import { isFullBookPasscodeValid } from "@/lib/fullBookUnlock";
import { getStoredOpenRouterApiKey } from "@/lib/client/openRouterApiKey";
import { downloadEpubBlob } from "@/lib/client/downloads";
import { fetchBlobAndConvertToBase64 } from "@/lib/epub/assets";
import { buildEpub } from "@/lib/epub/buildEpub";
import {
  extractStoryChapters,
  flattenToc,
  parseEpubFile,
} from "@/lib/epub/chapters";
import { createGenerationApi } from "@/lib/client/api";
import { logGenerationStart } from "@/lib/client/generationLog";
import { analyzeStoryChapters } from "@/lib/epub/illustrationEstimates";
import { runImagePipeline } from "@/lib/epub/imagePipeline";
import { extractBookIdentity } from "@/lib/storyAtlas/metadata";
import { shouldGenerateStoryAtlas } from "@/lib/storyAtlas/enabled";
import { prepareStoryAtlasForEpub } from "@/lib/storyAtlas/prepareStoryAtlas";
import { runStoryAtlasPipeline } from "@/lib/storyAtlas/atlasPipeline";

const FALLBACK_COVER = "https://i.imgur.com/c4VGri2.jpeg";
const CHAPTER_CONCURRENCY = 4;
const DEFAULT_CHARACTER_OPTIONS = {
  storyAtlasEnabled: false,
  consistentCharacters: false,
};
const UNLOCK_SOURCE = {
  PASSCODE: "passcode",
  API_KEY: "apiKey",
};

function isEpubFile(file) {
  return file?.type === "application/epub+zip";
}

async function readBookCover(epubReader) {
  try {
    const coverBlob = await epubReader.coverUrl();
    if (!coverBlob) {
      return null;
    }

    const base64 = await fetchBlobAndConvertToBase64(coverBlob);
    return base64 ? `data:image/png;base64,${base64}` : null;
  } catch (error) {
    console.error("Error processing cover image:", error);
    return null;
  }
}

function formatMetadataValue(value) {
  if (!value) return null;
  if (Array.isArray(value)) {
    const joined = value.filter(Boolean).join(", ");
    return joined || null;
  }
  return String(value);
}

function bookMetaFrom(metadata, cover, storyChapters, fullBookUnlocked = false) {
  const chapterCount = storyChapters.length;
  return {
    title: metadata.title || "Untitled",
    author: metadata.creator || "Unknown",
    cover: cover || FALLBACK_COVER,
    chapterCount,
    illustratedChapterCount: fullBookUnlocked
      ? chapterCount
      : Math.min(MAX_ILLUSTRATED_CHAPTERS, chapterCount),
    fullBookUnlocked,
    language: formatMetadataValue(metadata.language),
    publisher: formatMetadataValue(metadata.publisher),
  };
}

async function loadParsedBook(epubFile, fullBookUnlocked = false) {
  const { epubReader, metadata, packageMetadata, toc } =
    await parseEpubFile(epubFile);
  const cover = await readBookCover(epubReader);
  const allChapters = flattenToc(toc);
  const storyChapters = extractStoryChapters(allChapters);
  const { chapterTargetCounts, characterSamples } = await analyzeStoryChapters(
    epubReader,
    storyChapters
  );
  const bookMeta = bookMetaFrom(metadata, cover, storyChapters, fullBookUnlocked);
  const bookIdentity = extractBookIdentity(metadata, packageMetadata);

  return {
    epubReader,
    bookMeta,
    bookIdentity,
    allChapters,
    storyChapters,
    chapterTargetCounts,
    characterSamples,
  };
}

export function useIllustratedEpub() {
  const [epubFile, setEpubFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [imageStyle, setImageStyle] = useState(DEFAULT_IMAGE_STYLE);
  const [imageModel, setImageModelState] = useState(DEFAULT_IMAGE_MODEL);
  const [illustrationMode, setIllustrationModeState] = useState(
    DEFAULT_ILLUSTRATION_MODE
  );
  const setImageModel = (modelId) => {
    setImageModelState(getImageModel(modelId).id);
  };
  const [bookPreview, setBookPreview] = useState(null);
  const [completedDownload, setCompletedDownload] = useState(null);
  const [proUnlocked, setProUnlocked] = useState(false);
  const [proUnlockError, setProUnlockError] = useState("");
  const [fullBookUnlocked, setFullBookUnlocked] = useState(false);
  const [characterOptions, setCharacterOptions] = useState(DEFAULT_CHARACTER_OPTIONS);
  const { storyAtlasEnabled, consistentCharacters } = characterOptions;
  const unlockSourceRef = useRef(null);
  const [retryAt, setRetryAt] = useState(0);
  const [generationError, setGenerationError] = useState("");
  const runActive = useRef(false);
  const settings = useMemo(() => ({
    imageModel: proUnlocked ? imageModel : DEFAULT_IMAGE_MODEL,
    imageStyle,
    fullBookUnlocked: proUnlocked && fullBookUnlocked,
    useSectionArt: shouldUseSectionArt(proUnlocked, illustrationMode),
    storyAtlasEnabled: shouldGenerateStoryAtlas(proUnlocked, storyAtlasEnabled),
    consistentCharacters: proUnlocked && consistentCharacters,
  }), [imageModel, imageStyle, illustrationMode, proUnlocked, fullBookUnlocked,
    storyAtlasEnabled, consistentCharacters]);

  const setIllustrationMode = (mode) => {
    const resolved = getIllustrationMode(mode);
    if (resolved === ILLUSTRATION_MODES.SECTION_ART && !proUnlocked) {
      setIllustrationModeState(DEFAULT_ILLUSTRATION_MODE);
      return;
    }
    setIllustrationModeState(resolved);
    setProgress((current) =>
      withReadyPlacement(
        current,
        shouldUseSectionArt(proUnlocked, resolved)
      )
    );
  };
  const parsedBookRef = useRef(null);
  const parseGenerationRef = useRef(0);

  useEffect(() => {
    if (getStoredOpenRouterApiKey()) {
      unlockSourceRef.current = UNLOCK_SOURCE.API_KEY;
      setProUnlocked(true);
    }
  }, []);

  function clearParsedBook() {
    parsedBookRef.current = null;
    setBookPreview(null);
    setProgress(null);
    setCompletedDownload(null);
    setGenerationError("");
  }

  function redownload() {
    if (completedDownload) {
      downloadEpubBlob(completedDownload.blob, completedDownload.title);
    }
  }

  async function selectFile(file) {
    if (!file) {
      setEpubFile(null);
      setFileError("No file selected.");
      clearParsedBook();
      return;
    }

    if (!isEpubFile(file)) {
      setEpubFile(null);
      setFileError("Please select a valid EPUB file.");
      clearParsedBook();
      return;
    }

    const parseGeneration = ++parseGenerationRef.current;

    setEpubFile(file);
    setFileError("");
    setBookPreview(null);
    setIllustrationModeState(DEFAULT_ILLUSTRATION_MODE);
    setIsParsing(true);
    setProgress(createParsingProgress());

    try {
      const parsed = await loadParsedBook(file, fullBookUnlocked);
      if (parseGeneration !== parseGenerationRef.current) {
        return;
      }

      parsedBookRef.current = parsed;
      setProUnlockError("");
      setBookPreview(parsed.bookMeta);
      setProgress(
        createReadyProgress(
          parsed.bookMeta.title,
          parsed.storyChapters,
          fullBookUnlocked,
          false,
          storyAtlasEnabled && proUnlocked,
          parsed.chapterTargetCounts,
          consistentCharacters && proUnlocked
        )
      );
    } catch (error) {
      if (parseGeneration !== parseGenerationRef.current) {
        return;
      }
      console.error("Error while reading EPUB:", error);
      parsedBookRef.current = null;
      setBookPreview(null);
      setFileError(error.message || "Error while reading EPUB.");
      setProgress(
        createErrorProgress(
          error.message || "Error while reading EPUB.",
          createParsingProgress()
        )
      );
    } finally {
      setIsParsing(false);
    }
  }

  function unlockPro(passcode) {
    if (!isFullBookPasscodeValid(passcode)) {
      setProUnlockError("Invalid passcode. Please try again.");
      return false;
    }

    unlockSourceRef.current = UNLOCK_SOURCE.PASSCODE;
    setProUnlocked(true);
    setProUnlockError("");
    setIllustrationModeState(DEFAULT_ILLUSTRATION_MODE);
    return true;
  }

  function unlockProWithOpenRouterKey() {
    if (unlockSourceRef.current !== UNLOCK_SOURCE.PASSCODE) {
      unlockSourceRef.current = UNLOCK_SOURCE.API_KEY;
    }
    setProUnlocked(true);
    setProUnlockError("");
    return true;
  }

  function clearOpenRouterKeyUnlock() {
    if (unlockSourceRef.current !== UNLOCK_SOURCE.API_KEY) {
      return;
    }

    unlockSourceRef.current = null;
    setProUnlocked(false);
    setProUnlockError("");
    setFullBookUnlocked(false);
    setCharacterOptions(DEFAULT_CHARACTER_OPTIONS);
    setIllustrationModeState(DEFAULT_ILLUSTRATION_MODE);
    setImageModelState(DEFAULT_IMAGE_MODEL);

    if (bookPreview) {
      setBookPreview({
        ...bookPreview,
        fullBookUnlocked: false,
        illustratedChapterCount: Math.min(
          MAX_ILLUSTRATED_CHAPTERS,
          bookPreview.chapterCount
        ),
      });
    }

    if (progress?.phase === PHASES.READY && parsedBookRef.current?.storyChapters) {
      setProgress(
        createReadyProgress(
          bookPreview?.title ?? progress.bookTitle,
          parsedBookRef.current.storyChapters,
          false,
          false,
          false,
          parsedBookRef.current.chapterTargetCounts
        )
      );
    }
  }

  function setFullBookEnabled(enabled) {
    if (!proUnlocked) return;

    setFullBookUnlocked(enabled);

    if (bookPreview) {
      setBookPreview({
        ...bookPreview,
        fullBookUnlocked: enabled,
        illustratedChapterCount: enabled
          ? bookPreview.chapterCount
          : Math.min(MAX_ILLUSTRATED_CHAPTERS, bookPreview.chapterCount),
      });
    }

    if (progress?.phase === PHASES.READY) {
      setProgress(
        enabled
          ? applyFullBookUnlock(progress, progress.sectionArtEnabled)
          : applyFullBookLock(progress, progress.sectionArtEnabled)
      );
    }
  }

  function updateCharacterOptions(changes) {
    if (!proUnlocked || isParsing || isLoading) return;
    const next = { ...characterOptions, ...changes };
    setCharacterOptions(next);

    if (progress?.phase === PHASES.READY && parsedBookRef.current?.storyChapters) {
      setProgress((current) =>
        createReadyProgress(
          bookPreview?.title ?? current.bookTitle,
          parsedBookRef.current.storyChapters,
          current.fullBookUnlocked,
          current.sectionArtEnabled,
          next.storyAtlasEnabled,
          parsedBookRef.current.chapterTargetCounts,
          next.consistentCharacters
        )
      );
    }
  }

  function dismissBook() {
    if (isLoading) {
      return;
    }

    parseGenerationRef.current += 1;
    setEpubFile(null);
    setFileError("");
    setIsParsing(false);
    unlockSourceRef.current = getStoredOpenRouterApiKey()
      ? UNLOCK_SOURCE.API_KEY
      : null;
    setProUnlocked(Boolean(unlockSourceRef.current));
    setProUnlockError("");
    setFullBookUnlocked(false);
    setCharacterOptions(DEFAULT_CHARACTER_OPTIONS);
    setIllustrationModeState(DEFAULT_ILLUSTRATION_MODE);
    clearParsedBook();
  }

  async function generateIllustratedEpub() {
    const parsed = parsedBookRef.current;

    if (!epubFile) {
      setProgress(
        createErrorProgress("No EPUB file selected. Please select a file.")
      );
      return null;
    }

    if (!parsed) {
      setProgress(
        createErrorProgress(
          "EPUB is still loading. Wait for chapters to appear, then try again."
        )
      );
      return null;
    }

    if (runActive.current) return;
    runActive.current = true;
    setIsLoading(true);
    setCompletedDownload(null);
    setGenerationError("");
    const api = createGenerationApi(setRetryAt);
    const { epubReader, bookMeta, allChapters, storyChapters } = parsed;
    const {
      imageModel: selectedImageModel,
      fullBookUnlocked: effectiveFullBook,
      useSectionArt,
      storyAtlasEnabled: generateAtlas,
      consistentCharacters: useCharacterReferences,
    } = settings;
    const castOptions = {
      storyAtlasEnabled: generateAtlas,
      consistentCharacters: useCharacterReferences,
    };
    const ready = createReadyProgress(
      bookMeta.title, storyChapters, effectiveFullBook, useSectionArt,
      generateAtlas, parsed.chapterTargetCounts, useCharacterReferences
    );
    let currentProgress = ready;
    setProgress(ready);

    function reportProgress(update) {
      currentProgress = update;
      setProgress(update);
    }

    async function generate() {
      logGenerationStart({
        bookMeta,
        storyChapters,
        allChapters,
        imageStyle,
        imageModel: selectedImageModel,
        illustrationMode,
        useSectionArt,
        proUnlocked,
        fullBookUnlocked: effectiveFullBook,
        ...castOptions,
        concurrency: CHAPTER_CONCURRENCY,
        chapterTargetCounts: parsed.chapterTargetCounts,
      });

      let storyAtlas = null;
      let characterReferences;
      if (generateAtlas || useCharacterReferences) {
        const atlasResult = await runStoryAtlasPipeline({
          api,
          bookIdentity: parsed.bookIdentity,
          ...castOptions,
          characterSamples: useCharacterReferences
            ? parsed.characterSamples.slice(
                0,
                effectiveFullBook ? undefined : MAX_ILLUSTRATED_CHAPTERS
              )
            : [],
          imageStyle,
          imageModel: selectedImageModel,
          initialProgress: currentProgress,
          onProgress: reportProgress,
        });

        if (atlasResult?.plan) {
          const { plan, portraits } = atlasResult;
          if (generateAtlas) {
            storyAtlas = prepareStoryAtlasForEpub(plan, portraits, bookMeta.title);
          }
          if (useCharacterReferences) {
            characterReferences = plan.characters.map(({ id, name, visualBrief }) => ({
              id,
              name,
              visualBrief,
              imageUrl: portraits[id] ?? null,
            }));
          }
        }
      }

      const chapters = await runImagePipeline({
        api,
        allChapters,
        storyChapters,
        epubReader,
        bookTitle: bookMeta.title,
        concurrency: CHAPTER_CONCURRENCY,
        imageStyle,
        imageModel: selectedImageModel,
        useSectionArt,
        characterReferences,
        initialProgress: currentProgress,
        onProgress: reportProgress,
      });

      currentProgress = setStitchingProgress(
        currentProgress,
        STITCH_STATUS.ACTIVE,
        "Assembling illustrated EPUB…"
      );
      setProgress(currentProgress);

      const epubBlob = await buildEpub({
        title: bookMeta.title,
        author: bookMeta.author,
        cover: bookMeta.cover,
        storyAtlas,
        chapters,
      }).catch((error) => {
        const keys = error.failedImageKeys;
        if (!keys?.length) throw error;
        const count = keys.length === 1 ? "one image" : `${keys.length} images`;
        throw new Error(
          `Export stopped because Stitch couldn't read ${count}. Starting over may use additional OpenRouter credits.`,
          { cause: error }
        );
      });

      setCompletedDownload({
        blob: epubBlob,
        failures: api.failures,
        title: bookMeta.title,
        cover: bookMeta.cover,
      });

      currentProgress = setStitchingProgress(
        currentProgress,
        STITCH_STATUS.ACTIVE,
        "Starting download…"
      );
      setProgress(currentProgress);
      downloadEpubBlob(epubBlob, bookMeta.title);

      currentProgress = createCompleteProgress(bookMeta.title, currentProgress);
      setProgress(currentProgress);

      return { title: bookMeta.title };
    }

    try {
      return await generate();
    } catch (error) {
      console.error("Error while processing EPUB:", error);
      setGenerationError(error.message || "Could not finish this book.");
      setProgress(ready);
      return null;
    } finally {
      runActive.current = false;
      setRetryAt(0);
      setIsLoading(false);
    }
  }

  return {
    epubFile,
    fileError,
    isParsing,
    isLoading,
    progress,
    bookPreview,
    imageStyle,
    imageModel,
    illustrationMode,
    selectFile,
    dismissBook,
    generateIllustratedEpub,
    setImageStyle,
    setImageModel,
    setIllustrationMode,
    completedDownload,
    generationError,
    retryAt,
    redownload,
    proUnlocked,
    proUnlockError,
    unlockPro,
    unlockProWithOpenRouterKey,
    clearOpenRouterKeyUnlock,
    clearProUnlockError: () => setProUnlockError(""),
    fullBookUnlocked,
    setFullBookEnabled,
    storyAtlasEnabled,
    setStoryAtlasEnabled: (enabled) => updateCharacterOptions({ storyAtlasEnabled: enabled }),
    consistentCharacters,
    setConsistentCharacters: (enabled) => updateCharacterOptions({ consistentCharacters: enabled }),
  };
}
