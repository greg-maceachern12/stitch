import { formatPerImageCost, getImageCostUsd } from "@/lib/imageModelPricing";

/**
 * Default OpenRouter image model. MAI-Image-2.7 Flash is the cheap default:
 * about $0.01/image, with higher human-preference scores than the other
 * ~1¢ options.
 */
export const DEFAULT_IMAGE_MODEL = "microsoft/mai-image-2.7-flash";

/** @typedef {"cheap" | "balanced" | "best" | "fast"} ImageModelTier */

/** @type {Record<ImageModelTier, string>} */
export const IMAGE_MODEL_TIER_LABELS = {
  cheap: "Cheap",
  balanced: "Balanced",
  best: "Best quality",
  fast: "Fast",
};

export const IMAGE_MODEL_TIER_ORDER = /** @type {ImageModelTier[]} */ ([
  "cheap",
  "balanced",
  "best",
  "fast",
]);

/** Variant id for `StitchLinearBadge` (maps to `.stitch-linear-badge--*`). */
export const IMAGE_MODEL_TIER_BADGE_VARIANT = /** @type {Record<ImageModelTier, string>} */ ({
  cheap: "cheap",
  balanced: "balanced",
  best: "best",
  fast: "fast",
});

/**
 * Cost-first mix for high-volume book illustration.
 * Every model uses OpenRouter's Image API (`POST /api/v1/images`) and accepts
 * a style reference. Resolution/quality are pinned per model to match each
 * provider's supported parameters and avoid silent 2K/4K or auto-quality spikes.
 *
 * @type {Record<string, {
 *   label: string;
 *   logoUrl: string;
 *   tier: ImageModelTier;
 *   resolution?: string;
 *   quality?: string;
 *   supportedParams: {
 *     resolutions?: string[];
 *     qualities?: string[];
 *     maxReferences: number;
 *   };
 * }>}
 */
export const IMAGE_MODELS = {
  "black-forest-labs/flux-3-image-klein": {
    label: "FLUX 3 Klein",
    logoUrl: "/model-logos/flux.png",
    tier: "cheap",
    resolution: "1K",
    supportedParams: {
      resolutions: ["768", "1K", "1.5K", "2K", "4K"],
      maxReferences: 10,
    },
  },
  "microsoft/mai-image-2.7-flash": {
    label: "MAI Image 2.7 Flash",
    logoUrl: "/model-logos/microsoft.png",
    tier: "cheap",
    supportedParams: {
      maxReferences: 5,
    },
  },
  "meta/muse-image-2": {
    label: "Muse Image 2",
    logoUrl: "/model-logos/meta.png",
    tier: "cheap",
    resolution: "1K",
    supportedParams: {
      resolutions: ["512", "768", "1K", "1.5K", "2K", "2.5K", "3.5K", "4K"],
      maxReferences: 10,
    },
  },
  "black-forest-labs/flux-3-1-image": {
    label: "FLUX 3.1 Fast",
    logoUrl: "/model-logos/flux.png",
    tier: "balanced",
    resolution: "1K",
    quality: "low",
    supportedParams: {
      resolutions: ["1K", "1.5K", "2K", "2.5K", "3.5K", "4K"],
      qualities: ["low", "high"],
      maxReferences: 10,
    },
  },
  "bytedance-seed/seedream-5-5": {
    label: "Seedream 5.5",
    logoUrl: "/model-logos/bytedance.png",
    tier: "balanced",
    resolution: "1K",
    supportedParams: {
      resolutions: ["1K", "1.5K", "2K"],
      maxReferences: 10,
    },
  },
  "google/gemini-nano-banana-2.1": {
    label: "Nano Banana 2.1",
    logoUrl: "/model-logos/google.png",
    tier: "balanced",
    resolution: "1K",
    supportedParams: {
      resolutions: ["1K", "2K", "4K"],
      maxReferences: 14,
    },
  },
  "google/gemini-nano-banana-3": {
    label: "Nano Banana 3",
    logoUrl: "/model-logos/google.png",
    tier: "best",
    resolution: "1K",
    supportedParams: {
      resolutions: ["1K", "2K", "4K", "8K"],
      maxReferences: 14,
    },
  },
  "microsoft/mai-image-2.7": {
    label: "MAI Image 2.7",
    logoUrl: "/model-logos/microsoft.png",
    tier: "best",
    supportedParams: {
      maxReferences: 5,
    },
  },
  "openai/gpt-image-2.6-sunburst": {
    label: "GPT Image 2.6 Sunburst",
    logoUrl: "/model-logos/openai.png",
    tier: "best",
    quality: "high",
    supportedParams: {
      qualities: ["auto", "low", "medium", "high", "xhigh", "max"],
      maxReferences: 16,
    },
  },
  "openai/gpt-image-2.6-flare": {
    label: "GPT Image 2.6 Flare",
    logoUrl: "/model-logos/openai.png",
    tier: "fast",
    quality: "medium",
    supportedParams: {
      qualities: ["auto", "low", "medium", "high", "xhigh", "max"],
      maxReferences: 16,
    },
  },
};

export const IMAGE_MODEL_OPTIONS = Object.entries(IMAGE_MODELS).map(
  ([id, model]) => ({
    id,
    label: model.label,
    logoUrl: model.logoUrl,
    tier: model.tier,
    tierLabel: IMAGE_MODEL_TIER_LABELS[model.tier],
    costPerImageUsd: getImageCostUsd(id),
    costLabel: formatPerImageCost(id),
  })
);

export const IMAGE_MODEL_OPTION_GROUPS = IMAGE_MODEL_TIER_ORDER.map((tier) => ({
  tier,
  label: IMAGE_MODEL_TIER_LABELS[tier],
  options: IMAGE_MODEL_OPTIONS.filter((option) => option.tier === tier),
})).filter((group) => group.options.length > 0);

export function isValidImageModel(modelId) {
  return typeof modelId === "string" && modelId in IMAGE_MODELS;
}

export function getImageModel(modelId) {
  const id = isValidImageModel(modelId) ? modelId : DEFAULT_IMAGE_MODEL;
  const model = IMAGE_MODELS[id];
  return {
    id,
    ...model,
    tierLabel: IMAGE_MODEL_TIER_LABELS[model.tier],
  };
}

/** Resolve a user-selected model id; invalid/missing values fall back to the cheap default. */
export function resolveImageModel(requestedModel) {
  return getImageModel(requestedModel).id;
}
