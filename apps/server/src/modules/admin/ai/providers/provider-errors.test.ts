import { describe, expect, it } from "vitest";
import { toProviderError } from "./provider-errors.js";
import { ContentRefusedError, ProviderError } from "./types.js";

function withStatus(status: number): Error {
  return Object.assign(new Error(`HTTP ${status}`), { status });
}

class APIConnectionTimeoutError extends Error {}
class APIConnectionError extends Error {}

describe("toProviderError", () => {
  it.each([
    [429, "rate_limited"],
    [408, "timeout"],
    [504, "timeout"],
    [500, "server_error"],
    [529, "server_error"],
    [400, "client_error"],
    [401, "client_error"],
    [404, "client_error"],
  ])("maps HTTP %i to %s", (status, kind) => {
    expect(toProviderError("anthropic", withStatus(status))).toMatchObject({
      kind,
    });
  });

  it("names the provider in the message", () => {
    expect(toProviderError("openai", withStatus(500)).message).toBe(
      "openai: HTTP 500",
    );
  });

  it("reads an SDK timeout by its class name", () => {
    expect(
      toProviderError("openai", new APIConnectionTimeoutError("slow")),
    ).toMatchObject({ kind: "timeout" });
  });

  it.each(["TimeoutError", "AbortError"])(
    "reads an aborted fetch (DOMException %s) as a timeout",
    (name) => {
      expect(
        toProviderError("google_tts", new DOMException("aborted", name)),
      ).toMatchObject({ kind: "timeout" });
    },
  );

  it("treats a dropped connection as a server error the router can fall back on", () => {
    expect(
      toProviderError("anthropic", new APIConnectionError("reset")),
    ).toMatchObject({ kind: "server_error" });
    expect(
      toProviderError("gemini", new TypeError("fetch failed")),
    ).toMatchObject({ kind: "server_error" });
  });

  it("treats anything unrecognised as a client error", () => {
    expect(toProviderError("gemini", new Error("???"))).toMatchObject({
      kind: "client_error",
    });
    expect(toProviderError("gemini", "a string")).toMatchObject({
      kind: "client_error",
    });
  });

  it("passes a ProviderError or a refusal through unchanged", () => {
    const error = new ProviderError("not_configured", "no key");
    const refusal = new ContentRefusedError("blocked");

    expect(toProviderError("gemini", error)).toBe(error);
    expect(toProviderError("gemini", refusal)).toBe(refusal);
  });
});
