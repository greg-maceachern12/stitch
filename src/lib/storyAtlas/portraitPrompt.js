import { getImageStyle } from "@/lib/imageStyles";

export function buildCharacterPortraitPrompt(name, visualBrief, imageStyle, consistentCharacters = false) {
  const style = getImageStyle(imageStyle);
  const brief = String(visualBrief || "").trim();
  const subject = String(name || "Character").trim();

  return [
    `Portrait of ${subject}.`,
    brief,
    style.promptStyleGuide,
    consistentCharacters
      ? "One character reference sheet on a plain neutral background. Show the same individual in three views: a large frontal portrait, a three-quarter portrait and a full-length view. Match proportions, features, colors and outfit exactly across views. Preserve the species and distinctive anatomy described."
      : "Bust or shoulders, neutral background, centered composition.",
    "Any people are adults in modest clothing, fully dressed.",
    "No text, watermark, or caption in the image.",
    "Clear facial features are allowed and encouraged.",
  ]
    .filter(Boolean)
    .join(" ");
}
