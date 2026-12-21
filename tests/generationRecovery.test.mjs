import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as flush } from "node:timers/promises";
import { createGenerationQueue } from "../src/lib/client/generationQueue.js";
import { asApiError } from "../src/lib/api/errors.js";

function disconnected() {
  const cause = Object.assign(new Error(), { code: "ECONNRESET" });
  return asApiError(new TypeError("fetch failed", { cause }));
}

test("images fill three slots, refill on completion and leave text independent", async () => {
  const queue = createGenerationQueue();
  const finish = [];
  const work = Array.from({ length: 5 }, () =>
    queue.run("image", () => new Promise((resolve) => finish.push(resolve)))
  );
  await queue.run("text", async () => {});
  assert.equal(finish.length, 3);
  finish.shift()();
  await flush();
  assert.equal(finish.length, 3);
  finish.splice(0).forEach((done) => done());
  await flush();
  assert.equal(finish.length, 1);
  finish[0]();
  await Promise.all(work);
});

test("a burst pauses new work and only one retry checks recovery", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const queue = createGenerationQueue();
  const starts = [];
  let succeed;
  const attempt = async () => {
    starts.push(Date.now());
    if (starts.length < 3) throw disconnected();
    if (starts.length === 3) return new Promise((resolve) => { succeed = resolve; });
  };
  const requests = [queue.run("image", attempt), queue.run("image", attempt)];
  await flush();
  requests.push(queue.run("text", attempt));
  t.mock.timers.tick(3000);
  await flush();
  assert.deepEqual(starts, [0, 0, 3000]);
  succeed();
  await Promise.all(requests);
  assert.equal(starts.length, 5);
});

test("sustained network errors stop after three delayed retries", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const queue = createGenerationQueue();
  const starts = [];
  const failure = assert.rejects(queue.run("image", async () => {
    starts.push(Date.now());
    throw disconnected();
  }), { status: 502, code: "ECONNRESET" });
  for (const delay of [3000, 10000, 30000]) {
    await flush();
    t.mock.timers.tick(delay);
  }
  await failure;
  assert.deepEqual(starts, [0, 3000, 13000, 43000]);
  await assert.rejects(queue.run("text", () => assert.fail()), { code: "ECONNRESET" });
});

test("rate limiting honors Retry-After and insufficient credit stops immediately", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const queue = createGenerationQueue();
  let calls = 0;
  const failed = assert.rejects(queue.run("image", async () => {
    if (++calls === 1) {
      throw asApiError({ rawResponse: new Response(null, {
        status: 429, headers: { "Retry-After": "8" },
      }) });
    }
    throw asApiError({ status: 402 });
  }), { status: 402 });
  await flush();
  t.mock.timers.tick(7999);
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  await failed;
  assert.equal(queue.stopError.status, 402);
  assert.equal(calls, 2);
});
