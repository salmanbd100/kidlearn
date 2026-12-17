import { ContentRefusedError, ProviderError } from "./types.js";

// Read by shape, not `instanceof`: each SDK is imported lazily (D8), so its error classes are not loaded here. The
// Anthropic, OpenAI and Google SDKs all put the HTTP status on `status`, and name their connection errors alike.
const TIMEOUT_NAMES = new Set([
  "APIConnectionTimeoutError",
  "TimeoutError",
  "AbortError",
]);
const CONNECTION_NAMES = new Set(["APIConnectionError", "FetchError"]);

function statusOf(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return undefined;
  }
  const { status } = error;
  return typeof status === "number" ? status : undefined;
}

function namesOf(error: unknown): string[] {
  if (!(error instanceof Error)) return [];
  // Both: some SDKs leave `name` as the base "Error", while an aborted `fetch` is a DOMException whose class name says
  // nothing and whose `name` is "TimeoutError" or "AbortError".
  return [error.constructor.name, error.name];
}

/** Maps anything an SDK or `fetch` threw to the router's vocabulary; a `ProviderError` or refusal passes through. */
export function toProviderError(
  provider: string,
  error: unknown,
): ProviderError | ContentRefusedError {
  if (error instanceof ProviderError || error instanceof ContentRefusedError) {
    return error;
  }

  const message = `${provider}: ${error instanceof Error ? error.message : String(error)}`;
  const status = statusOf(error);

  if (status !== undefined) {
    if (status === 429) {
      return new ProviderError("rate_limited", message, { cause: error });
    }
    if (status === 408 || status === 504) {
      return new ProviderError("timeout", message, { cause: error });
    }
    if (status >= 500) {
      return new ProviderError("server_error", message, { cause: error });
    }
    return new ProviderError("client_error", message, { cause: error });
  }

  const names = namesOf(error);
  if (names.some((name) => TIMEOUT_NAMES.has(name))) {
    return new ProviderError("timeout", message, { cause: error });
  }
  // `fetch` rejects with a bare TypeError when the connection fails: a network error, which the router falls back on.
  if (
    names.some((name) => CONNECTION_NAMES.has(name)) ||
    (error instanceof TypeError && /fetch failed/i.test(error.message))
  ) {
    return new ProviderError("server_error", message, { cause: error });
  }

  // Unclassified: treated as our bug, which no other provider should be asked to hide.
  return new ProviderError("client_error", message, { cause: error });
}
