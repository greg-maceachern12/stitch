import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as flush } from "node:timers/promises";
import "./resolveSource.mjs";

const { createGenerationApi } = await import("../src/lib/client/api.js");
process.env.API_DEBUG = "false";

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  return createGenerationApi();
}

test("starting over generates fresh images", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ result: ["data:image/png;base64,YQ=="] })
  );
  await createGenerationApi().image("scene");
  await createGenerationApi().image("scene");
  assert.equal(fetch.mock.callCount(), 2);
});

for (const [reason, fail] of [
  ["timeout", () => { throw new DOMException("Timed out", "TimeoutError"); }],
  ["disconnect", () => { throw new TypeError("Failed to fetch"); }],
  ["gateway error", () => Response.json({ retryable: true }, { status: 502 })],
  ["upstream timeout", () => new Response(null, { status: 408 })],
  ["retryable upstream 501", () => Response.json({ retryable: true }, { status: 501 })],
  ["unreadable response", () => new Response("{")],
  ["missing result", () => Response.json({ result: [] })],
  ["invalid result", () => Response.json({ result: "bad" })],
]) {
  test(`image POST stops after one ${reason} and warns before a manual retry`, async (t) => {
    const api = setup(t);
    const fetch = t.mock.method(globalThis, "fetch", fail);
    const failed = assert.rejects(api.image("scene"));
    for (const delay of [3000, 10000, 30000]) {
      await flush();
      t.mock.timers.tick(delay);
    }
    await failed;
    assert.equal(fetch.mock.callCount(), 1);
    assert.match(api.stopError?.message ?? "", /charg/i);
    await assert.rejects(api.image("scene"), api.stopError);
    assert.equal(fetch.mock.callCount(), 1);
  });
}

test("a rejected image key stops the run with the original key instructions", async (t) => {
  const api = setup(t);
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "Replace the saved browser key." }, { status: 401 })
  );
  await assert.rejects(api.image("scene"), /Replace the saved browser key/);
  assert.equal(api.stopError.status, 401);
  assert.equal(fetch.mock.callCount(), 1);
});

test("missing server configuration keeps the local setup message", async (t) => {
  const api = setup(t);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "Add an OpenRouter key.", retryable: false }, { status: 501 })
  );
  await assert.rejects(api.image("scene"), /Add an OpenRouter key/);
});

test("a rate-limited image request waits, then only retries the download", async (t) => {
  const api = setup(t);
  const methods = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    methods.push(options.method ?? "GET");
    if (methods.length === 1) return Response.json({ retryAfterMs: 7000 }, { status: 429 });
    if (methods.length === 2) return Response.json({ result: ["https://example.invalid/art"] });
    if (methods.length === 3) throw new TypeError("Download failed");
    return new Response(null, { status: 410 });
  });
  const failed = assert.rejects(api.image("scene"), /download failed \(410\)/i);
  await flush();
  t.mock.timers.tick(6999);
  assert.deepEqual(methods, ["POST"]);
  t.mock.timers.tick(1);
  await flush();
  t.mock.timers.tick(10000);
  await failed;
  assert.deepEqual(methods, ["POST", "POST", "GET", "GET"]);
  assert.equal(api.stopError, null);
});
