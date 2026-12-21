import { castMetadata, isCharacterImage } from "@/lib/characterReferences";

async function preparePortrait(url) {
  if (isCharacterImage(url)) return url;
  if (!/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(url)) return null;

  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.src = url;
    await image.decode();

    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 896 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = canvas.toDataURL("image/jpeg", 0.9);
    if (isCharacterImage(jpeg)) return jpeg;
    const smaller = canvas.toDataURL("image/jpeg", 0.68);
    if (isCharacterImage(smaller)) return smaller;
  } catch {
    // A failed portrait must not prevent rendering the scene.
  }
  console.warn("Could not prepare a character reference. Using its text description.");
  return null;
}

export function createSceneCast(characters, imageModel) {
  const cast = castMetadata(characters);
  const prepared = new Map();
  // Reserve one input for the selected style.
  const limit = Math.max(0, imageModel.supportedParams.maxReferences - 1);

  async function select(characterIds = []) {
    if (!characterIds.length || !limit) return [];
    const selected = [];
    for (const id of characterIds) {
      const character = characters.find((entry) => entry.id === id);
      if (!character?.imageUrl) continue;
      if (!prepared.has(id)) {
        prepared.set(id, preparePortrait(character.imageUrl));
      }
      const imageUrl = await prepared.get(id);
      if (imageUrl) selected.push({ id, name: character.name, imageUrl });
      if (selected.length === limit) break;
    }
    return selected;
  }

  return { cast: cast.length ? cast : undefined, select };
}
