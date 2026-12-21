import { logApiCall, summarizePayload } from "@/lib/api/logger";
import { getStoredOpenRouterApiKey } from "@/lib/client/openRouterApiKey";
import { createGenerationQueue } from "./generationQueue";

const IMAGE_ROUTE = "/api/generate-image";

async function postJson(url, body, select) {
  const log = logApiCall(`POST ${url}`, { request: summarizePayload(body) });
  const apiKey = getStoredOpenRouterApiKey();
  const headers = { "Content-Type": "application/json" };
  if (apiKey) headers["x-openrouter-api-key"] = apiKey;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(url === IMAGE_ROUTE ? 210000 : 120000),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      const error = new Error(data?.error || `Request failed (${response.status})`);
      error.status = response.status;
      error.retryable = data?.retryable ?? [408, 429, 502, 503, 504].includes(response.status);
      error.retryAfterMs = data?.retryAfterMs;
      throw error;
    }
    const result = select(await response.json());
    if (result === undefined) throw new Error("Missing generation result");
    log.finish({ status: response.status });
    return result;
  } catch (error) {
    if (error instanceof TypeError || error.name === "TimeoutError") error.retryable = true;
    log.fail(error);
    const { status } = error;
    const rejected = status >= 400 && status < 500 && status !== 408;
    const unconfigured = status === 501 && !error.retryable;
    if (url === IMAGE_ROUTE && !rejected && !unconfigured) {
      const unknown = new Error(
        "Stitch couldn't confirm whether an image finished. Check OpenRouter activity before starting over. Retrying may charge you again."
      );
      unknown.status = status;
      unknown.unknownImageOutcome = true;
      throw unknown;
    }
    throw error;
  }
}

async function readRemoteImage(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000), referrerPolicy: "no-referrer" });
  if (!response.ok) {
    const error = new Error(`Image download failed (${response.status})`);
    error.retryable = response.status >= 500 || [408, 429].includes(response.status);
    throw error;
  }
  const blob = await response.blob();
  if (!blob.size || blob.type.startsWith("text/")) throw new Error("Invalid image download");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

export function createGenerationApi(onWait) {
  const queue = createGenerationQueue({ onWait });
  let failures = 0;

  async function request(url, body, select) {
    const kind = url === IMAGE_ROUTE ? "image" : "text";
    let downloadUrl;
    try {
      return await queue.run(kind, async () => {
        if (!downloadUrl) {
          const result = await postJson(url, body, select);
          if (kind !== "image" || !/^https?:/.test(result)) return result;
          downloadUrl = result;
        }

        try {
          return await readRemoteImage(downloadUrl);
        } catch (error) {
          if (error instanceof TypeError || error.name === "TimeoutError") error.retryable = true;
          throw error;
        }
      });
    } catch (error) {
      failures++;
      throw error;
    }
  }

  return {
    get stopError() {
      return queue.stopError;
    },
    get failures() {
      return failures;
    },
    planCast(body) {
      return request("/api/generate-story-atlas-plan", body, (data) => data.plan);
    },
    selectSections(body) {
      return request("/api/select-illustration-sections", body,
        (data) => Array.isArray(data.sections) ? data.sections : undefined);
    },
    planOpener(body) {
      return request("/api/generate-prompt", body,
        (data) => data.response ? data : undefined);
    },
    image(prompt, imageStyle, imageModel, characterReferences) {
      return request(IMAGE_ROUTE, {
        prompt,
        imageStyle,
        imageModel,
        characterReferences: characterReferences?.length ? characterReferences : undefined,
      }, (data) => {
        const image = Array.isArray(data.result) && data.result[0];
        return typeof image === "string" && /^(https?:\/\/|data:image\/)/.test(image)
          ? image
          : undefined;
      });
    },
  };
}
