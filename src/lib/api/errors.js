export class ApiError extends Error {
  constructor(message, status = 500, options = {}) {
    super(message);
    this.status = status;
    this.retryable = options.retryable ?? false;
    this.retryAfterMs = options.retryAfterMs;
    this.code = options.code;
  }
}

function retryAfterMs(headers) {
  const value = headers?.get?.("retry-after");
  if (!value) return undefined;
  const ms = /^\d+$/.test(value)
    ? Number(value) * 1000
    : Date.parse(value) - Date.now();
  return Number.isFinite(ms) && ms > 0 ? ms : undefined;
}

const NETWORK_CODES = new Set([
  "ECONNRESET", "ECONNREFUSED", "ECONNABORTED", "ETIMEDOUT", "EPIPE",
  "ENOTFOUND", "EAI_AGAIN", "ENETUNREACH", "EHOSTUNREACH", "ENETDOWN",
  "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
]);

function networkCode(error) {
  let code;
  for (let cause = error, depth = 0; cause && depth < 6; cause = cause.cause, depth++) {
    if (NETWORK_CODES.has(cause.code)) return cause.code;
    if (["TimeoutError", "RequestTimeoutError"].includes(cause.name)) return "ETIMEDOUT";
    if (cause.name === "ConnectionError" || cause.message === "fetch failed") {
      code = "FETCH_FAILED";
    }
  }
  return code;
}

const HTTP_MESSAGES = {
  401: "Check your OpenRouter API key.",
  402: "OpenRouter reports insufficient credits.",
  403: "OpenRouter denied access to this request.",
  408: "OpenRouter timed out.",
  429: "OpenRouter is rate limiting requests.",
};

export function asApiError(error) {
  if (error instanceof ApiError) return error;

  const status = error?.rawResponse?.status ?? error?.statusCode ?? error?.status;
  if (Number.isInteger(status) && status >= 400 && status <= 599) {
    const retryable = status === 408 || status === 429 || status >= 500;
    const message = HTTP_MESSAGES[status] ?? `OpenRouter request failed (HTTP ${status}).`;
    const headers = error.rawResponse?.headers ?? error.headers;
    return new ApiError(message, status, {
      retryable,
      retryAfterMs: retryable ? retryAfterMs(headers) : undefined,
    });
  }

  const code = networkCode(error);
  if (code) {
    const timeout = code === "ETIMEDOUT" || code.endsWith("_TIMEOUT");
    return new ApiError(
      timeout ? "OpenRouter request timed out." : "Could not connect to OpenRouter.",
      timeout ? 504 : 502,
      { retryable: true, code }
    );
  }
  if (error?.name === "ResponseValidationError") {
    return new ApiError("Invalid OpenRouter response.", 502);
  }
  return new ApiError("Internal server error");
}
