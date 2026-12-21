import { AsyncLocalStorage } from "node:async_hooks";
import { OpenRouter } from "@openrouter/sdk";
import { DEFAULT_IMAGE_MODEL, getImageModel } from "@/lib/imageModels";
import { ApiError } from "./errors";

export const PROMPT_GENERATION_MODEL = "anthropic/claude-sonnet-5.5";
export const ATLAS_SECTION_TEXT_MODEL = "openai/gpt-6.2-sol";

export { DEFAULT_IMAGE_MODEL };

/** Request-scoped OpenRouter key from the client (BYOK). */
const openRouterApiKeyStore = new AsyncLocalStorage();

export function normalizeOpenRouterApiKey(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

/** Run an API handler with an optional per-request OpenRouter API key. */
export function runWithOpenRouterApiKey(apiKey, fn) {
  return openRouterApiKeyStore.run(normalizeOpenRouterApiKey(apiKey), fn);
}

const OPENROUTER_IMAGES_URL = "https://openrouter.ai/api/v1/images";

function getOpenRouterApiKey() {
  return openRouterApiKeyStore.getStore() || process.env.OPENROUTER_API_KEY;
}

export function requireOpenRouterApiKey(routeLabel) {
  const apiKey = getOpenRouterApiKey();
  if (!apiKey) {
    throw new ApiError(
      `${routeLabel} not configured. Add an OpenRouter API key in Options, or set OPENROUTER_API_KEY in .env.local.`,
      501
    );
  }
  return apiKey;
}

/**
 * Build a validated request body for OpenRouter's Image API (`POST /api/v1/images`).
 * Only includes parameters supported by the resolved model so providers never
 * receive unsupported sizing or quality fields (for example `resolution` on
 * MAI/OpenAI or `quality: "medium"` on FLUX 3.1).
 */
export function buildOpenRouterImageRequestBody({
  model,
  prompt,
  aspectRatio,
  inputReferences,
  resolution,
  quality,
}) {
  const modelConfig = getImageModel(model);
  const { resolutions, qualities, maxReferences = 0 } =
    modelConfig.supportedParams ?? {};

  const body = {
    model: modelConfig.id,
    prompt,
  };

  if (typeof aspectRatio === "string" && aspectRatio.length > 0) {
    body.aspect_ratio = aspectRatio;
  }

  const resolvedResolution =
    Array.isArray(resolutions) && resolutions.includes(resolution)
      ? resolution
      : Array.isArray(resolutions) && resolutions.includes(modelConfig.resolution)
        ? modelConfig.resolution
        : undefined;
  if (resolvedResolution) {
    body.resolution = resolvedResolution;
  }

  const resolvedQuality =
    Array.isArray(qualities) && qualities.includes(quality)
      ? quality
      : Array.isArray(qualities) && qualities.includes(modelConfig.quality)
        ? modelConfig.quality
        : undefined;
  if (resolvedQuality) {
    body.quality = resolvedQuality;
  }

  if (
    maxReferences > 0 &&
    Array.isArray(inputReferences) &&
    inputReferences.length > 0
  ) {
    body.input_references = inputReferences.slice(0, maxReferences);
  }

  return body;
}

/**
 * Dedicated Image API (`POST /api/v1/images`). All Stitch image models go
 * through this endpoint — not chat/completions.
 */
export async function generateOpenRouterImage({
  model,
  prompt,
  aspectRatio,
  inputReferences,
  resolution,
  quality,
}) {
  const apiKey = requireOpenRouterApiKey("Image generation route");
  const body = buildOpenRouterImageRequestBody({
    model,
    prompt,
    aspectRatio,
    inputReferences,
    resolution,
    quality,
  });

  const response = await fetch(OPENROUTER_IMAGES_URL, {
    method: "POST",
    signal: AbortSignal.timeout(180_000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch((error) => {
    if (!response.ok) return null;
    if (error instanceof SyntaxError) throw new ApiError("Invalid OpenRouter image response", 502);
    throw error;
  });
  if (response.ok) return payload;

  const error = new Error("OpenRouter image request failed");
  error.rawResponse = response;
  if ([400, 415, 422].includes(response.status)) {
    const message = payload?.error?.message ?? payload?.message ?? "";
    error.invalidReference =
      /\b(input_references?|reference images?|image references?|style refs?|image inputs?)\b/i.test(message) &&
      /\b(bad|invalid|unsupported|not supported|does not support|too many|too large|exceeds?|unexpected|unknown|unrecognized)\b/i.test(message);
  }
  throw error;
}

export function getOpenRouterTextModel() {
  return process.env.OPENROUTER_MODEL || PROMPT_GENERATION_MODEL;
}

export function getStoryAtlasTextModel() {
  return process.env.OPENROUTER_ATLAS_MODEL || ATLAS_SECTION_TEXT_MODEL;
}

export function getSectionSelectionModel() {
  return process.env.OPENROUTER_ATLAS_MODEL || ATLAS_SECTION_TEXT_MODEL;
}

export function getOpenRouterImageModel(requestedModel) {
  return getImageModel(requestedModel).id;
}

export function requireOpenRouterClient(routeLabel) {
  return new OpenRouter({
    apiKey: requireOpenRouterApiKey(routeLabel),
    retryConfig: { strategy: "none" },
    timeoutMs: 90_000,
  });
}
