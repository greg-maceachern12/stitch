import { asApiError } from "./errors";
import { logApiCall, summarizePayload } from "./logger";
import { runWithOpenRouterApiKey } from "./openrouter";

const OPENROUTER_API_KEY_HEADER = "x-openrouter-api-key";

export async function handlePost(request, handler, routeLabel) {
  const label = routeLabel || "POST (unknown route)";
  const userApiKey = request.headers.get(OPENROUTER_API_KEY_HEADER);
  const usingUserApiKey = Boolean(userApiKey?.trim());
  const log = logApiCall(label, { method: "POST", usingUserApiKey });

  try {
    const body = await request.json();
    const result = await runWithOpenRouterApiKey(userApiKey, () =>
      handler(body)
    );
    const status = result instanceof Response ? result.status : 200;
    log.finish({
      request: summarizePayload(body),
      status,
    });
    return result;
  } catch (error) {
    const failure = asApiError(error);
    if (failure.status === 401) {
      failure.message = usingUserApiKey
        ? "OpenRouter rejected the key saved in this browser. Replace or clear it in Options → Pro unlocked → Manage."
        : "OpenRouter rejected the server key. Check OPENROUTER_API_KEY or add your own key in Options.";
    }
    log.fail(failure);
    const { message, status, retryable, retryAfterMs } = failure;
    return Response.json({ error: message, retryable, retryAfterMs }, { status });
  }
}
