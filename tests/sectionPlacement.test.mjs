import assert from "node:assert/strict";
import { test } from "node:test";
import "./resolveSource.mjs";

const { insertIllustrationsIntoHtml } = await import("../src/lib/epub/sectionIllustrations.js");

test("an unplaced illustration blocks export and preserves the image for recovery", () => {
  const html = '<p data-stitch-anchor="hall">The hall.</p><p>The gate.</p>';
  const hall = { anchorId: "hall", imagePath: "images/hall.jpg" };
  const gate = { anchorId: "gate", imagePath: "images/gate.jpg" };
  assert.match(insertIllustrationsIntoHtml(html, [hall]), /hall\.<\/p><figure.*hall\.jpg/);
  assert.throws(() => insertIllustrationsIntoHtml(html, [hall, gate]), (error) => {
    assert.match(error.message, /place an illustration/);
    assert.equal(error.failedImageKeys, undefined);
    return true;
  });
});
