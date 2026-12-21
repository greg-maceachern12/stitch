import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import "./resolveSource.mjs";

const { generateImage } = await import("../src/lib/api/imageGeneration.js");
const { runWithOpenRouterApiKey } = await import("../src/lib/api/openrouter.js");
const { generateImagePrompt } = await import("../src/lib/api/promptGeneration.js");
const { selectIllustrationSections } = await import("../src/lib/api/sectionSelection.js");
const { frameChapterScene } = await import("../src/lib/imageComposition.js");
const { IMAGE_STYLE_OPTIONS } = await import("../src/lib/imageStyles.js");
const { buildCharacterPortraitPrompt } = await import("../src/lib/storyAtlas/portraitPrompt.js");
process.env.API_USE_MOCKS = "true";
process.env.API_DEBUG = "false";

const face = "Her scarred face glowed beneath a woven gold veil, blue eyes wide above a curved silver collar.";
const hall = "Sunlight crossed the stone floor between rows of pillars.";
const valley = "Mist hung above the valley beyond the river.";

test("mock opener chooses the room over a detailed face and ignores later scenery", async () => {
  const chapter = [face, hall, "They spoke for hours. ".repeat(20), valley].join("\n");
  const prompt = await generateImagePrompt("Book", "Arrival", "watercolor", chapter);
  assert.match(prompt, /stone floor/);
  assert.doesNotMatch(prompt, /veil|valley/);
});

test("mock section art chooses the passage describing the terrain", async () => {
  const sections = await selectIllustrationSections({
    chapterTitle: "Arrival",
    targetCount: 1,
    candidates: [
      { anchorId: "person", excerpt: face },
      { anchorId: "view", excerpt: valley },
    ],
  });
  assert.deepEqual(sections.map(({ anchorId }) => anchorId), ["view"]);
});

test("a face alone does not qualify for mock chapter art", async () => {
  assert.equal(await generateImagePrompt("Book", "Arrival", "watercolor", face), "False");
  assert.deepEqual(await selectIllustrationSections({
    chapterTitle: "Arrival",
    targetCount: 1,
    candidates: [{ anchorId: "person", excerpt: face }],
  }), []);
});

test("Oil painting sends the picker artwork and keeps wide framing out of Atlas portraits", async (t) => {
  process.env.API_USE_MOCKS = "false";
  t.after(() => { process.env.API_USE_MOCKS = "true"; });
  const requests = [];
  t.mock.method(globalThis, "fetch", async (_, { body }) => {
    requests.push(JSON.parse(body));
    return Response.json({ data: [{ url: "https://example.invalid/art" }] });
  });

  const style = "oil-painting";
  const preview = IMAGE_STYLE_OPTIONS.find(({ id }) => id === style).previewImageUrl;
  const jpeg = await readFile(`public${preview}`, "base64");
  await runWithOpenRouterApiKey("test", async () => {
    await generateImage(frameChapterScene(hall), style);
    await generateImage(buildCharacterPortraitPrompt("Ada", face, style), style);
  });

  const [scene, portrait] = requests;
  assert.equal(scene.input_references[0].image_url.url, `data:image/jpeg;base64,${jpeg}`);
  assert.match(scene.prompt, /distant silhouettes/);
  assert.match(scene.prompt, /stone floor/);
  assert.match(scene.prompt, /matte oil and gouache/);
  assert.match(portrait.prompt, /Portrait of Ada/);
  assert.doesNotMatch(portrait.prompt, /distant silhouettes/);
});
