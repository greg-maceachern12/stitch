import {
  CHAPTER_STATUS,
  MAX_ILLUSTRATED_CHAPTERS,
  createChapterProgress,
  setChapterStatus,
  setPreparing,
} from "@/lib/generationProgress";
import { createSceneCast } from "@/lib/client/sceneCast";
import { frameChapterScene } from "@/lib/imageComposition";
import { getImageModel } from "@/lib/imageModels";
import { removeImages, renderChapterHtml } from "./chapters";
import { prepareChapterForSectionIllustrations } from "./sectionIllustrations";

async function mapWithConcurrency(items, concurrency, fn) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await fn(items[current], current);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker()
  );

  await Promise.all(workers);
  return results;
}

async function generateChapterIllustrations({
  chapter,
  bookTitle,
  onStep,
  sceneCast,
  imageStyle,
  imageModel,
  api,
}) {
  onStep?.("prompt");
  const selections = await api.selectSections({
    bookTitle,
    chapterTitle: chapter.title,
    imageStyle,
    targetCount: chapter.targetCount,
    candidates: chapter.candidates,
    cast: sceneCast.cast,
  });

  if (!selections.length) {
    return [];
  }

  onStep?.("image");

  const results = await Promise.all(
    selections.map(async (selection) => {
      try {
        const imageUrl = await api.image(
          frameChapterScene(selection.prompt),
          imageStyle,
          imageModel,
          await sceneCast.select(selection.characterIds)
        );

        return {
          ...selection,
          imageUrl,
        };
      } catch (error) {
        console.error(
          `Section illustration failed for "${chapter.title}" at ${selection.anchorId}:`,
          error
        );
        return null;
      }
    })
  );

  const illustrations = results.filter(Boolean);
  if (illustrations.length === 0) {
    throw new Error(
      `All section illustrations failed for chapter "${chapter.title}"`
    );
  }

  return illustrations;
}

async function generateChapterOpenerImage({
  api,
  chapter,
  bookTitle,
  onStep,
  sceneCast,
  imageStyle,
  imageModel,
}) {
  onStep?.("prompt");
  const { response: imagePrompt, characterIds } = await api.planOpener({
    bookTitle,
    chapterTitle: chapter.title,
    imageStyle,
    chapterText: chapter.candidates.map(({ excerpt }) => excerpt).join("\n\n"),
    cast: sceneCast.cast,
  });

  if (imagePrompt === "False") return null;
  if (!imagePrompt || imagePrompt.startsWith("Error:")) {
    throw new Error("Invalid chapter prompt");
  }

  onStep?.("image");
  return api.image(
    frameChapterScene(imagePrompt),
    imageStyle,
    imageModel,
    await sceneCast.select(characterIds)
  );
}

export async function runImagePipeline({
  api,
  allChapters,
  storyChapters,
  epubReader,
  bookTitle,
  concurrency = 4,
  imageStyle,
  imageModel,
  useSectionArt = false,
  characterReferences = [],
  initialProgress,
  onProgress,
}) {
  const model = getImageModel(imageModel);
  const sceneCast = createSceneCast(characterReferences, model);
  const sectionArtEnabled = useSectionArt === true;
  const storyHrefs = new Set(storyChapters.map((chapter) => chapter.href));
  const storyIdByHref = new Map(
    storyChapters.map((chapter, index) => [
      chapter.href,
      chapter.href || `chapter-${index}`,
    ])
  );
  const rendered = [];
  const storyChapterTargetCounts = [];

  let progress =
    initialProgress ?? createChapterProgress(bookTitle, storyChapters);
  if (initialProgress) {
    progress = setPreparing(progress, true);
    onProgress?.(progress);
  } else {
    onProgress?.(progress);
  }

  for (let i = 0; i < allChapters.length; i++) {
    const chapter = allChapters[i];
    const { html } = await renderChapterHtml(chapter, epubReader);
    const prepared = prepareChapterForSectionIllustrations(html, i);
    const targetCount = sectionArtEnabled
      ? prepared.targetCount
      : Number(prepared.candidates.length > 0);

    rendered.push({
      id: chapter.href || `chapter-${i}`,
      title: chapter.label,
      html: sectionArtEnabled ? prepared.html : removeImages(html),
      candidates: prepared.candidates,
      targetCount,
      illustrations: [],
      imageUrl: null,
      isStory: storyHrefs.has(chapter.href),
      order: i,
    });

    if (storyHrefs.has(chapter.href)) {
      storyChapterTargetCounts.push(targetCount);
    }

    progress = setPreparing(progress, true);
    onProgress?.(progress);
  }

  const storyRendered = rendered.filter((chapter) => chapter.isStory);
  const fullBookUnlocked = Boolean(initialProgress?.fullBookUnlocked);
  const chaptersToIllustrate = fullBookUnlocked
    ? storyRendered
    : storyRendered.slice(0, MAX_ILLUSTRATED_CHAPTERS);
  progress = setPreparing(progress, false);
  progress = {
    ...progress,
    chapterTargetCounts: storyChapterTargetCounts,
  };
  onProgress?.(progress);

  await mapWithConcurrency(chaptersToIllustrate, concurrency, async (chapter) => {
    if (api.stopError) return;
    const chapterId = storyIdByHref.get(chapter.id) ?? chapter.id;

    const reportGenerating = (step) => {
      const status =
        step === "prompt" ? CHAPTER_STATUS.PROMPT : CHAPTER_STATUS.IMAGE;
      progress = setChapterStatus(progress, chapterId, status);
      onProgress?.(progress);
    };

    if (!chapter.targetCount) {
      progress = setChapterStatus(progress, chapterId, CHAPTER_STATUS.SKIPPED);
      onProgress?.(progress);
      return;
    }

    try {
      if (sectionArtEnabled) {
        chapter.illustrations = await generateChapterIllustrations({
          chapter,
          bookTitle,
          onStep: reportGenerating,
          imageStyle,
          imageModel: model.id,
          sceneCast,
          api,
        });
      } else {
        chapter.imageUrl = await generateChapterOpenerImage({
          chapter,
          bookTitle,
          onStep: reportGenerating,
          imageStyle,
          imageModel: model.id,
          sceneCast,
          api,
        });
      }
      const status = chapter.imageUrl || chapter.illustrations.length
        ? CHAPTER_STATUS.DONE
        : CHAPTER_STATUS.SKIPPED;
      progress = setChapterStatus(progress, chapterId, status);
    } catch (error) {
      console.error(`Image pipeline failed for "${chapter.title}":`, error);
      chapter.illustrations = [];
      chapter.imageUrl = null;
      progress = setChapterStatus(progress, chapterId, CHAPTER_STATUS.ERROR);
    }

    onProgress?.(progress);
  });

  if (api.stopError) throw api.stopError;

  return rendered.map((chapter) => ({
    title: chapter.title,
    html: chapter.html,
    illustrations: chapter.illustrations ?? [],
    imageUrl: chapter.imageUrl,
    order: chapter.order,
  }));
}
