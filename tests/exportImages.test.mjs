import assert from "node:assert/strict";
import { test } from "node:test";
import JSZip from "jszip";
import "./resolveSource.mjs";

const { buildEpub } = await import("../src/lib/epub/buildEpub.js");

function stubBitmapDecoder(t, decode) {
  const original = globalThis.createImageBitmap;
  globalThis.createImageBitmap = decode;
  t.after(() => {
    if (original) globalThis.createImageBitmap = original;
    else delete globalThis.createImageBitmap;
  });
}

test("export rejects all broken generated images together with their recovery keys", async (t) => {
  stubBitmapDecoder(t, async () => {
    throw new DOMException("Cannot decode image", "InvalidStateError");
  });

  await assert.rejects(buildEpub({
    title: "Test",
    storyAtlas: {
      xhtml: "<html/>",
      characters: [
        { id: "guest", imageUrl: null },
        { id: "pilot", imageUrl: "data:image/png;base64,NOT_VALID!" },
      ],
    },
    chapters: [{
      title: "Sample",
      order: 7,
      imageUrl: "data:image/png;base64,bm90IGFuIGltYWdl",
      illustrations: [{ anchorId: "scene", imageUrl: "data:image/png;base64," }],
    }],
  }), (error) => {
    assert.deepEqual(error.failedImageKeys?.sort(), ["opener:7", "portrait:pilot", "scene"]);
    return true;
  });
});

test("a decoded image survives a resize failure and intentional omissions still export", async (t) => {
  stubBitmapDecoder(t, async () => ({ width: 600, height: 900, close() {} }));
  t.mock.method(console, "warn", () => {});
  // Node has no canvas, so the resize falls back to the original bytes.
  const book = await buildEpub({
    title: "Test",
    chapters: [
      { title: "Skipped", order: 1, imageUrl: null },
      { title: "Sample", order: 7, imageUrl: "data:image/jpeg;base64,/9j/2Q==" },
    ],
  });
  const zip = await JSZip.loadAsync(await book.arrayBuffer());
  assert.equal(await zip.file("OEBPS/images/ch-002.jpg").async("base64"), "/9j/2Q==");
  assert.equal(zip.file("OEBPS/images/ch-001.jpg"), null);
});

for (const [reason, decoder] of [
  ["unsupported decoder", undefined],
  ["resource failure", async () => { throw new RangeError("Out of memory"); }],
]) {
  test(`${reason} does not mark saved images for regeneration`, async (t) => {
    stubBitmapDecoder(t, decoder);
    await assert.rejects(buildEpub({
      title: "Test",
      chapters: [{ title: "Sample", order: 0, imageUrl: "data:image/jpeg;base64,/9j/2Q==" }],
    }), (error) => {
      assert.equal(error.failedImageKeys, undefined);
      assert.match(error.message, /cannot decode images|Out of memory/);
      return true;
    });
  });
}
