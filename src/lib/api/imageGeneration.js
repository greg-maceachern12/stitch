import { isCharacterImage } from "@/lib/characterReferences";
import { MAX_REFERENCE_CHARACTERS } from "@/lib/storyAtlas/constants";
import { getImageModel } from "@/lib/imageModels";
import { getImageStyle } from "@/lib/imageStyles";
import { softenImagePrompt } from "@/lib/imagePromptSafety";
import { resolveStyleReferenceForApi } from "@/lib/server/styleReference";
import { ApiError } from "./errors";
import { logApiCall, summarizePayload } from "./logger";
import { generateOpenRouterImage } from "./openrouter";

const PLACEHOLDER_IMAGE =
  "https://cdn.iconscout.com/icon/free/png-256/free-error-2653315-2202987.png";

/** Landscape ratio for all generated book images (OpenRouter Image API). */
const DEFAULT_IMAGE_ASPECT_RATIO = "16:9";

function toDataUrl(b64, mediaType) {
  const type = mediaType || "image/png";
  return `data:${type};base64,${b64}`;
}

function extractImageUrls(payload) {
  const data = payload?.data;
  if (!Array.isArray(data) || data.length === 0) {
    return [];
  }

  return data
    .map((image) => {
      if (typeof image?.url === "string" && image.url.length > 0) {
        return image.url;
      }
      const b64 = image?.b64_json ?? image?.b64Json;
      if (typeof b64 === "string" && b64.length > 0) {
        return toDataUrl(b64, image?.media_type ?? image?.mediaType);
      }
      return null;
    })
    .filter(Boolean);
}

function selectPortraits(entries, limit) {
  if (!Array.isArray(entries)) return [];
  const portraits = new Map();
  for (const entry of entries.slice(0, MAX_REFERENCE_CHARACTERS)) {
    if (portraits.size >= limit) break;
    if (typeof entry?.id !== "string" || !entry.id || portraits.has(entry.id)) continue;
    if (typeof entry.name !== "string" || !entry.name.trim()) continue;
    if (!isCharacterImage(entry.imageUrl)) continue;
    const name = entry.name.replace(/[\r\n]+/g, " ").trim().slice(0, 120);
    portraits.set(entry.id, { name, imageUrl: entry.imageUrl });
  }
  return [...portraits.values()];
}

async function sendImageRequest({
  model,
  fullPrompt,
  style,
  includeReferenceImage,
  referenceDataUrl,
  portraits,
  aspectRatio = DEFAULT_IMAGE_ASPECT_RATIO,
  resolution,
  quality,
}) {
  const urls = [];
  const instructions = [fullPrompt];
  if (includeReferenceImage && referenceDataUrl && style.referenceInstruction) {
    urls.push(referenceDataUrl);
    instructions.push(style.referenceInstruction);
  }
  if (portraits.length) {
    for (const portrait of portraits) {
      urls.push(portrait.imageUrl);
      instructions.push(`Image ${urls.length} identifies ${JSON.stringify(portrait.name)}.`);
    }
    instructions.push("Use these portraits only for the broad silhouettes and colors of distant figures already in the scene. Preserve the setting, viewpoint and scale. Follow the passage for pose and attire. Never add or enlarge a figure, reproduce facial detail or copy portrait framing.");
  }

  return generateOpenRouterImage({
    model,
    prompt: instructions.join(" "),
    aspectRatio,
    resolution,
    quality,
    inputReferences: urls.map((url) => ({
      type: "image_url",
      image_url: { url },
    })),
  });
}

export async function generateImage(
  prompt,
  imageStyle,
  imageModel,
  characterReferences
) {
  if (!prompt || typeof prompt !== "string") {
    throw new ApiError("prompt is required", 400);
  }

  if (process.env.API_USE_MOCKS === "true") {
    logApiCall("OpenRouter image", { mock: true }).finish();
    return [PLACEHOLDER_IMAGE];
  }

  const style = getImageStyle(imageStyle);
  const imageModelConfig = getImageModel(imageModel);
  const model = imageModelConfig.id;
  const safePrompt = softenImagePrompt(prompt);
  const fullPrompt = `${safePrompt}${style.promptSuffix}`;
  const wantsReferenceImage = Boolean(
    style.referenceImageUrl && style.referenceInstruction
  );
  let referenceDataUrl = null;
  if (wantsReferenceImage) {
    try {
      referenceDataUrl = await resolveStyleReferenceForApi(
        style.referenceImageUrl
      );
    } catch (error) {
      console.warn(
        "Could not load style reference from disk; generating without reference.",
        { style: style.id, error: error.message }
      );
    }
  }
  const hasReferenceImage = Boolean(referenceDataUrl);
  const portraits = selectPortraits(
    characterReferences,
    imageModelConfig.supportedParams.maxReferences - Number(hasReferenceImage)
  );

  const log = logApiCall("OpenRouter image", {
    provider: "openrouter",
    model,
    imageStyle: style.id,
    imageModel: model,
    request: summarizePayload({
      prompt: safePrompt,
      imageStyle: style.id,
      imageModel: model,
      resolution: imageModelConfig.resolution ?? null,
      quality: imageModelConfig.quality ?? null,
      referenceImage: hasReferenceImage,
      characterReferenceCount: portraits.length,
    }),
  });

  const baseRequest = {
    model,
    fullPrompt,
    style,
    includeReferenceImage: hasReferenceImage,
    referenceDataUrl,
    portraits,
    resolution: imageModelConfig.resolution,
    quality: imageModelConfig.quality,
  };

  try {
    let retriedWithoutReference = false;
    let response;
    try {
      response = await sendImageRequest(baseRequest);
    } catch (error) {
      if (!hasReferenceImage || !error.invalidReference) throw error;
      retriedWithoutReference = true;
      console.warn("OpenRouter rejected the style reference. Retrying without it.", { model });
      response = await sendImageRequest({
        ...baseRequest,
        includeReferenceImage: false,
      });
    }

    const urls = extractImageUrls(response);
    if (!urls.length) throw new ApiError("No image URL returned from provider", 502);
    log.finish({ images: urls.length, retriedWithoutReference });
    return urls;
  } catch (error) {
    log.fail(error);
    throw error;
  }
}
