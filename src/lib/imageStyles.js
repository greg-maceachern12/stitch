export const DEFAULT_IMAGE_STYLE = "oil-painting";

/** @type {Record<string, { label: string; previewImageUrl?: string; referenceImageUrl?: string; promptSuffix: string; promptStyleGuide: string; referenceInstruction?: string }>} */
export const IMAGE_STYLES = {
  "oil-painting": {
    label: "Oil painting",
    referenceImageUrl: "/style-refs/oil-atmosphere.jpg",
    promptSuffix:
      ", atmospheric book illustration in matte oil and gouache, bold silhouettes, luminous washes over deep colored shadows, fine dry pigment grain, selective crisp brushwork",
    promptStyleGuide:
      "a hand-painted book illustration in matte oil and gouache. Choose a dominant hue from the passage and a contrasting accent of light. Group shadows into broad shapes of deep color. Layer soft glazes and fine dry pigment grain. Let edges dissolve into the distance and pick out a few highlights with delicate, precise strokes",
    referenceInstruction:
      "Match image 1's paint texture, contrast, atmospheric depth and selective detail. Take the subject, shapes, palette and time of day from the written scene. Leave out any reference scenery or figures absent from it.",
  },
  watercolor: {
    label: "Watercolor",
    referenceImageUrl: "/style-refs/watercolor.png",
    promptSuffix:
      ", soft watercolor illustration, translucent washes, paper texture, gentle edges, muted palette, storybook illustration",
    promptStyleGuide:
      "soft watercolor illustration with translucent washes, visible paper texture, gentle edges, and a muted storybook palette",
    referenceInstruction:
      "Use image 1 for washes, paper texture and soft edges only. Follow the written scene for subject, composition, colors and light.",
  },
  anime: {
    label: "Anime",
    referenceImageUrl: "/style-refs/anime.jpg",
    promptSuffix:
      ", anime illustration style, clean cel shading, vibrant colors, cinematic composition, detailed backgrounds",
    promptStyleGuide:
      "anime illustration with clean cel shading, vibrant colors, expressive lighting, and detailed cinematic backgrounds",
    referenceInstruction:
      "Use image 1 for line work and cel shading only. Follow the written scene for subject, composition, colors and light.",
  },
  photoreal: {
    label: "Photoreal",
    referenceImageUrl: "/style-refs/photoreal.jpg",
    promptSuffix:
      ", photorealistic cinematic still, natural lighting, film photography, high detail",
    promptStyleGuide:
      "photorealistic cinematic still with natural lighting, film photography texture, and high detail",
    referenceInstruction:
      "Use image 1 for photographic texture and realism only. Follow the written scene for subject, composition, colors and light.",
  },
};

export const IMAGE_STYLE_OPTIONS = Object.entries(IMAGE_STYLES).map(
  ([id, style]) => ({
    id,
    label: style.label,
    previewImageUrl: style.previewImageUrl ?? style.referenceImageUrl,
  })
);

export function isValidImageStyle(styleId) {
  return typeof styleId === "string" && styleId in IMAGE_STYLES;
}

export function getImageStyle(styleId) {
  const id = isValidImageStyle(styleId) ? styleId : DEFAULT_IMAGE_STYLE;
  return { id, ...IMAGE_STYLES[id] };
}

/** Absolute URL for a style reference (display / legacy). Image generation inlines local files via `resolveStyleReferenceForApi`. */
export function resolveStyleReferenceUrl(pathOrUrl) {
  if (!pathOrUrl || typeof pathOrUrl !== "string") {
    return pathOrUrl;
  }
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  if (pathOrUrl.startsWith("/")) {
    const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
    if (base) {
      return `${base}${pathOrUrl}`;
    }
  }
  return pathOrUrl;
}
