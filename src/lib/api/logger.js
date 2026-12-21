import { asApiError } from "./errors";

const PREFIX = "[API]";

function shouldLog() {
  if (process.env.API_DEBUG === "false") return false;
  if (process.env.API_DEBUG === "true") return true;
  return process.env.NODE_ENV !== "production";
}

export function truncate(value, max = 100) {
  if (value == null) return value;
  const text = String(value);
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Shape request metadata for logs without dumping huge prompts. */
export function summarizePayload(payload) {
  if (!payload || typeof payload !== "object") return payload;

  const {
    chapterText,
    candidates,
    characterSamples,
    characterReferences,
    cast,
    ...summary
  } = payload;
  if (Array.isArray(characterSamples)) summary.characterSampleCount = characterSamples.length;
  if (Array.isArray(characterReferences)) summary.characterReferenceCount = characterReferences.length;
  if (Array.isArray(cast)) summary.castCount = cast.length;
  if (typeof chapterText === "string") summary.chapterTextLength = chapterText.length;
  if (Array.isArray(candidates)) summary.candidateCount = candidates.length;
  if (typeof summary.prompt === "string") summary.promptLength = summary.prompt.length;
  delete summary.prompt;
  if (summary.response) summary.response = truncate(summary.response);
  if (summary.openRouterApiKey) summary.openRouterApiKey = "[redacted]";
  if (summary.apiKey) summary.apiKey = "[redacted]";
  return summary;
}

function logMeta(meta) {
  const entries = Object.entries(meta).filter(([, v]) => v !== undefined);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/** One-shot log for client events (e.g. generation started). */
export function logInfo(label, meta = {}) {
  if (!shouldLog()) return;
  const formatted = logMeta(meta);
  console.log(`${PREFIX} → ${label}`, formatted ?? "");
}

/**
 * @returns {{ finish: (extra?: object) => void, fail: (error: unknown, extra?: object) => void }}
 */
export function logApiCall(label, meta = {}) {
  const noop = () => {};
  if (!shouldLog()) {
    return { finish: noop, fail: noop };
  }

  const start = Date.now();
  const baseMeta = logMeta(meta);
  console.log(`${PREFIX} → ${label}`, baseMeta ?? "");

  return {
    finish(extra = {}) {
      const durationMs = Date.now() - start;
      console.log(`${PREFIX} ✓ ${label} (${durationMs}ms)`, {
        ...(baseMeta ?? {}),
        ...logMeta(extra),
        durationMs,
      });
    },
    fail(error, extra = {}) {
      const durationMs = Date.now() - start;
      const { status, code, message, retryable } = asApiError(error);
      console.error(`${PREFIX} ✗ ${label} (${durationMs}ms) ${code ?? `HTTP ${status}`}`, {
        ...(baseMeta ?? {}),
        ...logMeta(extra),
        durationMs,
        error: message,
        retryable,
        status,
      });
    },
  };
}
