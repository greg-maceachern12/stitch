import { buildStoryAtlasXhtml } from "@/lib/storyAtlas/atlasXhtml";
import { atlasPortraitPath } from "@/lib/storyAtlas/atlasPaths";
import { MAX_ATLAS_CHARACTERS } from "@/lib/storyAtlas/constants";

export function prepareStoryAtlasForEpub(plan, portraits, bookTitle) {
  if (!plan) return null;

  // Characters introduced later have no opening-safe description.
  const characters = (plan.characters ?? [])
    .filter((character) => character.description)
    .slice(0, MAX_ATLAS_CHARACTERS)
    .map((character) => ({
      ...character,
      imagePath: portraits[character.id] ? atlasPortraitPath(character.id) : null,
    }));

  if (!characters.length && !plan.recap?.text && !plan.locations?.length) return null;

  return {
    xhtml: buildStoryAtlasXhtml({ ...plan, characters }, bookTitle),
    characters: characters.map((character) => ({
      id: character.id,
      imageUrl: portraits[character.id] ?? null,
    })),
  };
}
