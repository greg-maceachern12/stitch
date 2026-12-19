/**
 * Approximate OpenRouter cost per generated chapter image at Stitch settings
 * (16:9, 1K when the model supports a resolution pin, style reference attached).
 * Sources: openrouter.ai model pages, Image API endpoint records, and
 * Artificial Analysis default-settings list prices where billing is token-based.
 *
 * @typedef {"per_image" | "per_megapixel" | "per_tokens"} PricingKind
 */

/** @param {number} tokens @param {number} usdPerMillion */
function tokensToUsd(tokens, usdPerMillion) {
  return (tokens / 1_000_000) * usdPerMillion;
}

/**
 * @param {{ inputTokens?: number, outputTokens?: number, imageOutputTokens?: number }} counts
 * @param {{ inputUsdPerM?: number, outputUsdPerM?: number, imageOutputUsdPerM?: number }} rates
 */
function computeTokenCostUsd(counts, rates) {
  const inputTokens = counts.inputTokens ?? 0;
  const outputTokens = counts.outputTokens ?? 0;
  const imageOutputTokens = counts.imageOutputTokens ?? 0;
  return (
    tokensToUsd(inputTokens, rates.inputUsdPerM ?? 0) +
    tokensToUsd(outputTokens, rates.outputUsdPerM ?? 0) +
    tokensToUsd(imageOutputTokens, rates.imageOutputUsdPerM ?? 0)
  );
}

/** @type {Record<string, { kind: PricingKind, usd?: number, note?: string } & Record<string, unknown>>} */
export const IMAGE_MODEL_COST_USD = {
  "black-forest-labs/flux-3-image-klein": {
    kind: "per_image",
    usd: 0.009,
    note: "OpenRouter: $0.009/image at 1K",
  },
  "microsoft/mai-image-2.7-flash": {
    kind: "per_image",
    usd: 0.01,
    note: "Artificial Analysis default-settings list price ~$0.010/image; OpenRouter bills tokens",
  },
  "meta/muse-image-2": {
    kind: "per_image",
    usd: 0.01,
    note: "OpenRouter: $0.01/image",
  },
  "black-forest-labs/flux-3-1-image": {
    kind: "per_image",
    usd: 0.01125,
    note: "OpenRouter: $0.01125/image at low/fast 1K; input images included",
  },
  "bytedance-seed/seedream-5-5": {
    kind: "per_image",
    usd: 0.028,
    note: "OpenRouter: $0.02/image + $0.008 style reference",
  },
  "google/gemini-nano-banana-2.1": {
    kind: "per_image",
    usd: 0.036,
    note: "OpenRouter playground: ~$0.036 at 16:9 1K",
  },
  "google/gemini-nano-banana-3": {
    kind: "per_image",
    usd: 0.034,
    note: "Artificial Analysis ~$0.034/image at default 1K; OpenRouter 4K playground was ~$0.13",
  },
  "microsoft/mai-image-2.7": {
    kind: "per_image",
    usd: 0.035,
    note: "Artificial Analysis default-settings list price ~$0.035/image; OpenRouter bills tokens",
  },
  "openai/gpt-image-2.6-sunburst": {
    kind: "per_image",
    usd: 0.13,
    note: "OpenRouter playground: ~$0.13 at 16:9 high quality (1536x864)",
  },
  "openai/gpt-image-2.6-flare": {
    kind: "per_tokens",
    inputUsdPerM: 8,
    imageOutputUsdPerM: 30,
    estimatedInputTokens: 1500,
    estimatedImageOutputTokens: 1056,
    note: "GPT Image 2.6 Flare at medium quality: ~1536x864 + prompt/ref @ $8/M in, $30/M image out",
  },
};

/** 16:9 at 1K — used for megapixel-based models (Flux). */
const FLUX_1K_16_9_MEGAPIXELS = (1024 * 576) / 1_000_000;

const DEFAULT_PRICED_MODEL = "microsoft/mai-image-2.7-flash";

export function getImageCostUsd(modelId) {
  const entry =
    IMAGE_MODEL_COST_USD[modelId] ?? IMAGE_MODEL_COST_USD[DEFAULT_PRICED_MODEL];
  if (entry.kind === "per_megapixel") {
    const mp = FLUX_1K_16_9_MEGAPIXELS;
    return entry.usd * Math.max(1, Math.ceil(mp));
  }
  if (entry.kind === "per_tokens") {
    return computeTokenCostUsd(
      {
        inputTokens: entry.estimatedInputTokens,
        outputTokens: entry.estimatedOutputTokens,
        imageOutputTokens: entry.estimatedImageOutputTokens,
      },
      {
        inputUsdPerM: entry.inputUsdPerM,
        outputUsdPerM: entry.outputUsdPerM,
        imageOutputUsdPerM: entry.imageOutputUsdPerM,
      }
    );
  }
  return entry.usd;
}

export function formatUsd(amount) {
  if (amount < 0.01) {
    return `$${amount.toFixed(3)}`;
  }
  if (amount < 1) {
    return `$${amount.toFixed(2)}`;
  }
  return `$${amount.toFixed(2)}`;
}

export function formatPerImageCost(modelId) {
  return `~${formatUsd(getImageCostUsd(modelId))}/img`;
}

export function estimateIllustrationCostUsd(modelId, imageCount) {
  const images = Math.max(0, Number(imageCount) || 0);
  return getImageCostUsd(modelId) * images;
}

export function formatIllustrationCostEstimate(modelId, imageCount) {
  const perImage = getImageCostUsd(modelId);
  const total = estimateIllustrationCostUsd(modelId, imageCount);
  const images = Math.max(0, Number(imageCount) || 0);

  if (images === 0) {
    return `~${formatUsd(perImage)} per illustration`;
  }

  const imageLabel = images === 1 ? "1 image" : `up to ${images} images`;
  return `~${formatUsd(total)} for ${imageLabel} (~${formatUsd(perImage)} each)`;
}

/** Total illustration price for display (e.g. "$0.55"). Returns null when imageCount is 0. */
export function formatIllustrationPrice(modelId, imageCount) {
  const images = Math.max(0, Number(imageCount) || 0);
  if (images === 0) return null;
  return formatUsd(estimateIllustrationCostUsd(modelId, imageCount));
}
