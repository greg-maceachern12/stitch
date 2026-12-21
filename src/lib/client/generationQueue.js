export const IMAGE_LIMIT = 3;
const RETRY_DELAYS = [3000, 10000, 30000];
const FAILURE_WINDOW = 3000;

export function createGenerationQueue({ onWait } = {}) {
  const pending = [];
  let activeImages = 0;
  let lastFailure = -Infinity;
  let recovery = null;
  let stopError = null;
  let timer;

  function resume() {
    if (!recovery) return;
    recovery = null;
    lastFailure = -Infinity;
    onWait?.(0);
  }

  function retry(job, error) {
    const now = Date.now();
    job.readyAt = now + Math.max(RETRY_DELAYS[job.retries++], error.retryAfterMs || 0);
    pending.unshift(job);

    if (recovery || error.status === 429 || now - lastFailure < FAILURE_WINDOW) {
      recovery ??= { until: 0, probe: null };
      if (job.readyAt > recovery.until) {
        recovery.until = job.readyAt;
        onWait?.(recovery.until);
      }
    }
    lastFailure = now;
  }

  async function attempt(job) {
    if (job.kind === "image") activeImages++;
    if (recovery) recovery.probe = job;

    try {
      const value = await job.task();
      if (recovery?.probe === job && Date.now() >= recovery.until) resume();
      job.resolve(value);
    } catch (error) {
      const fatal = error.unknownImageOutcome || [401, 402, 403].includes(error.status);
      if (fatal || (error.retryable && job.retries === RETRY_DELAYS.length)) {
        stopError ??= error;
        for (const waiting of pending.splice(0)) waiting.reject(stopError);
        resume();
      }

      if (!stopError && error.retryable) {
        retry(job, error);
      } else {
        job.reject(stopError ?? error);
      }
    } finally {
      if (job.kind === "image") activeImages--;
      if (recovery?.probe === job) {
        recovery.probe = null;
        if (!pending.length) resume();
      }
      queueMicrotask(dispatch);
    }
  }

  function dispatch() {
    clearTimeout(timer);
    if (recovery?.probe || !pending.length) return;
    const now = Date.now();
    let next = Infinity;
    for (const job of [...pending]) {
      if (job.kind === "image" && activeImages >= IMAGE_LIMIT) continue;
      const readyAt = Math.max(job.readyAt, recovery?.until ?? 0);
      if (readyAt > now) {
        next = Math.min(next, readyAt);
        continue;
      }
      pending.splice(pending.indexOf(job), 1);
      attempt(job);
      if (stopError || recovery) return;
    }
    if (Number.isFinite(next)) {
      timer = setTimeout(dispatch, Math.min(next - now, 2147483647));
    }
  }

  return {
    run(kind, task) {
      if (stopError) return Promise.reject(stopError);
      return new Promise((resolve, reject) => {
        pending.push({ kind, task, resolve, reject, retries: 0, readyAt: 0 });
        dispatch();
      });
    },
    get stopError() {
      return stopError;
    },
  };
}
