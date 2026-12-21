import { BookMarked, Cpu, Layers, Users } from "lucide-react";
import { MAX_REFERENCE_CHARACTERS } from "@/lib/storyAtlas/constants";

/**
 * Single source of truth for the Stitch Pro feature set.
 *
 * `id`/`icon`/`title`/`description` drive the compact feature rows in the Pro
 * modal. `slug` plus the `detail` block power the standalone deep-dive pages at
 * `/pro/[slug]`, so the modal and the marketing pages never drift apart.
 */
export const PRO_FEATURES = [
  {
    id: "story-atlas",
    slug: "story-atlas",
    icon: BookMarked,
    title: "Story Atlas",
    description:
      "Character portraits, key places, and a spoiler-free recap before chapter one.",
    detail: {
      eyebrow: "Stitch Pro",
      tagline:
        "Before chapter one, you get a visual briefing: who matters, where you are, and what already happened. Nothing from later in the book.",
      intro:
        "Story Atlas builds an illustrated orientation page from the book itself and puts it in front of chapter one. Handy if you're returning to a series after months away, or if you just want faces and places locked in before the plot starts moving.",
      sections: [
        {
          heading: "Portraits that stick",
          body: "Stitch pulls the main cast from how the author actually describes them, and draws a consistent portrait for each. Names come with faces, so you stop flipping back to remember who did what.",
          image: {
            src: "/pro/story-atlas-characters.webp",
            alt: "Story Atlas character portraits with names and short descriptions",
            width: 364,
            height: 600,
          },
        },
        {
          heading: "Places before you're dropped in",
          body: "Cities, keeps, ships, planets — the locations that matter get establishing art, grouped so the world makes sense before the story throws you into it.",
        },
        {
          heading: "A recap that stops where you start",
          body: "For later books in a series, the Atlas only summarizes up to your starting point. It never reads ahead, so the next twist stays a twist.",
          image: {
            src: "/pro/story-atlas-recap.webp",
            alt: "Story Atlas recap page for Death's End with a spoiler-free Previously section",
            width: 600,
            height: 573,
          },
        },
      ],
      highlights: [
        "Portraits grounded in the prose",
        "Establishing art for key locations",
        "A recap that won't spoil what comes next",
      ],
    },
  },
  {
    id: "consistent-characters",
    slug: "consistent-characters",
    icon: Users,
    title: "Consistent Characters",
    description:
      "Keep the cast recognizable across scenes with reusable character portraits.",
    detail: {
      eyebrow: "Stitch Pro",
      tagline: "Recognize a familiar face when a character returns chapters later.",
      intro:
        `Turn on Consistent Characters in Options. Before drawing the scenes, Stitch looks for recurring characters in the selected chapters and creates up to ${MAX_REFERENCE_CHARACTERS} reference images in your chosen style.`,
      sections: [
        {
          heading: "The right faces for each scene",
          body: "Stitch uses a portrait when a character is close enough to recognize. Distant figures can stay small. Details can still vary, especially in group scenes.",
        },
        {
          heading: "Shared with Story Atlas",
          body: "Turn on Story Atlas to include portraits in the book. Stitch reuses the same images so you only pay to generate each portrait once.",
        },
      ],
    },
  },
  {
    id: "in-chapter",
    slug: "in-chapter-art",
    icon: Layers,
    title: "In-chapter art",
    description:
      "See richly described scenes just after you read them.",
    detail: {
      eyebrow: "Stitch Pro",
      tagline:
        "See the details the author lingered on.",
      intro:
        "Chapter openers draw from the first scene. In-chapter art looks through the whole chapter for passages that build a vivid picture.",
      sections: [
        {
          heading: "One view across several paragraphs",
          body: "An author might lead you through a doorway, trace the curve of a ceiling and then describe the throne at the far end. Stitch brings those details together after the description.",
          image: {
            src: "/pro/in-chapter-art.webp",
            alt: "In-chapter illustration placed above the passage it depicts, with caption and body text below",
            width: 600,
            height: 590,
          },
        },
        {
          heading: "Room for quiet chapters",
          body: "A chapter may have several illustrations, just one, or none. A long conversation can stay on the page without a series of portraits.",
        },
        {
          heading: "Built for the EPUB, not a gallery dump",
          body: "Images are sized to sit in the text flow of the exported file. Closer to a printed illustrated edition than a slideshow stapled on afterward.",
        },
      ],
      highlights: [
        "Art after vivid descriptions",
        "Each one tied to a specific passage",
        "More art where the chapter earns it",
      ],
    },
  },
  {
    id: "custom-models",
    slug: "custom-models",
    icon: Cpu,
    title: "Custom models",
    description:
      "Pick the image model per book — cheap, balanced, best quality, or fast.",
    detail: {
      eyebrow: "Stitch Pro",
      tagline:
        "Pick the look that fits the book — gritty, painterly, photoreal, stylized — and change it per title.",
      intro:
        "A noir thriller and a high-fantasy epic shouldn't have to share one house style. Custom models let you choose the engine behind the illustrations for that book. Set it once; every image follows.",
      sections: [
        {
          heading: "The models you can pick",
          body: "The picker is grouped as Cheap, Balanced, Best quality, and Fast. Cost comes first, then quality. Each option shows an approximate per-image price.",
        },
        {
          heading: "One choice per book",
          body: "Model choice stays with the book you're working on. Run one title in cinematic concept art and another in soft watercolor without resetting anything.",
        },
        {
          heading: "New models show up in the same place",
          body: "When we add engines, they land in the picker. Same workflow, bigger menu.",
        },
      ],
      highlights: [
        "Cheap, Balanced, Best quality, and Fast",
        "Model choice scoped per book",
        "New engines added to the picker as they land",
      ],
    },
  },
];

export function getProFeature(slug) {
  return PRO_FEATURES.find((feature) => feature.slug === slug) ?? null;
}

export function getProFeatureSlugs() {
  return PRO_FEATURES.map((feature) => feature.slug);
}
