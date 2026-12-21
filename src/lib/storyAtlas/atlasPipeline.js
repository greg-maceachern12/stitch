import {
  ATLAS_CHARACTER_STATUS,
  ATLAS_STATUS,
  createAtlasCharacterEntries,
  setAtlasCharacterStatus,
  setAtlasPlanning,
  setAtlasPortraits,
  setAtlasSkipped,
} from "@/lib/generationProgress";
import { boundedCharacterSamples } from "@/lib/storyAtlas/characterSamples";
import { buildCharacterPortraitPrompt } from "@/lib/storyAtlas/portraitPrompt";

/**
 * @returns {Promise<{ plan: object, portraits: Record<string, string> } | null>}
 */
export async function runStoryAtlasPipeline({
  api,
  bookIdentity,
  imageStyle,
  imageModel,
  consistentCharacters = false,
  storyAtlasEnabled = true,
  characterSamples = [],
  initialProgress,
  onProgress,
}) {
  if (!storyAtlasEnabled && !consistentCharacters) return null;
  const planning = consistentCharacters
    ? "Identifying recurring characters…"
    : "Researching and planning Story Atlas…";
  const rendering = consistentCharacters
    ? "Generating character references"
    : "Rendering character portraits";
  let currentProgress = setAtlasPlanning(initialProgress, planning);
  onProgress?.(currentProgress);

  let plan;
  try {
    plan = await api.planCast({
      bookTitle: bookIdentity.bookTitle,
      author: bookIdentity.author,
      seriesName: bookIdentity.seriesName,
      seriesIndex: bookIdentity.seriesIndex,
      imageStyle,
      storyAtlasEnabled,
      consistentCharacters,
      characterSamples: consistentCharacters
        ? boundedCharacterSamples(characterSamples)
        : undefined,
    });
  } catch (error) {
    if (api.stopError || consistentCharacters) throw error;
    console.error("Cast planning failed:", error);
    currentProgress = setAtlasSkipped(currentProgress, "Story Atlas skipped.");
    onProgress?.(currentProgress);
    return null;
  }

  const characters = plan?.characters ?? [];
  if (!characters.length && !plan?.recap?.text && !plan?.locations?.length) {
    onProgress?.(setAtlasSkipped(currentProgress, "No recurring characters found."));
    return null;
  }
  const entries = characters.map(({ id, name, description }, index) => ({
    id,
    name: description ? name : `Character ${index + 1}`,
  }));
  currentProgress = setAtlasPortraits(
    currentProgress,
    createAtlasCharacterEntries(entries),
    characters.length ? `${rendering} (0/${characters.length})…` : "Preparing Story Atlas…"
  );
  onProgress?.(currentProgress);

  const portraits = Object.create(null);

  await Promise.all(
    characters.map(async (character) => {
      currentProgress = setAtlasCharacterStatus(
        currentProgress,
        character.id,
        ATLAS_CHARACTER_STATUS.IMAGE
      );
      onProgress?.(currentProgress);

      try {
        const prompt = buildCharacterPortraitPrompt(
          character.name,
          character.visualBrief,
          imageStyle,
          consistentCharacters
        );
        const imageUrl = await api.image(
          prompt,
          imageStyle,
          imageModel
        );
        portraits[character.id] = imageUrl;

        currentProgress = setAtlasCharacterStatus(
          currentProgress,
          character.id,
          ATLAS_CHARACTER_STATUS.DONE
        );
      } catch (error) {
        console.error(`Portrait failed for ${character.name}:`, error);
        currentProgress = setAtlasCharacterStatus(
          currentProgress,
          character.id,
          ATLAS_CHARACTER_STATUS.ERROR
        );
      }

      const doneCount = currentProgress.atlas.characters.filter(
        (entry) =>
          entry.status === ATLAS_CHARACTER_STATUS.DONE ||
          entry.status === ATLAS_CHARACTER_STATUS.ERROR
      ).length;

      currentProgress = {
        ...currentProgress,
        message: `${rendering} (${doneCount}/${characters.length})…`,
      };
      onProgress?.(currentProgress);
    })
  );
  if (api.stopError) throw api.stopError;

  const ready = Object.keys(portraits).length;
  currentProgress = {
    ...currentProgress,
    atlas: {
      ...currentProgress.atlas,
      status: ATLAS_STATUS.DONE,
    },
    message: consistentCharacters && characters.length
      ? `Character references ready (${ready}/${characters.length})`
      : "Story Atlas ready",
  };
  onProgress?.(currentProgress);

  return { plan, portraits };
}
