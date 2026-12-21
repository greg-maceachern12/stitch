import { sampleChapterText } from "@/lib/storyAtlas/characterSamples";
import { renderChapterHtml } from "./chapters";
import { prepareChapterForSectionIllustrations } from "./sectionIllustrations";

export async function analyzeStoryChapters(epubReader, storyChapters) {
  const chapterTargetCounts = [];
  const characterSamples = [];

  for (let i = 0; i < storyChapters.length; i++) {
    try {
      const { html } = await renderChapterHtml(storyChapters[i], epubReader);
      const { targetCount, candidates } = prepareChapterForSectionIllustrations(html, i);
      const text = candidates.map(({ excerpt }) => excerpt).join("\n");
      characterSamples.push(sampleChapterText(text));
      chapterTargetCounts.push(targetCount);
    } catch (error) {
      console.error(
        `Failed to estimate illustrations for "${storyChapters[i]?.label}":`,
        error
      );
      characterSamples.push("");
      chapterTargetCounts.push(0);
    }
  }

  return { chapterTargetCounts, characterSamples };
}
