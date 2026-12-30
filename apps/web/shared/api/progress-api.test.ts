import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { completeStory, submitQuizResponses } from "./progress-api";

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const notStarted = () =>
  reply(409, {
    error: {
      code: "CONFLICT",
      message: "Story has not been opened",
      details: { code: "STORY_NOT_STARTED" },
    },
  });

function stubFetch(...replies: Array<Response | Error>) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => {
    const next = replies.shift();
    if (next === undefined) throw new Error("fetch called too often");
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal("fetch", fetchMock);
  return () =>
    fetchMock.mock.calls.map(([url]) =>
      url.replace("http://localhost:4000", ""),
    );
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("completeStory", () => {
  it("records the opening again when the server never saw it, then completes", async () => {
    const urls = stubFetch(
      notStarted(),
      reply(201, { data: { event: {} } }),
      reply(200, { data: { alreadyCompleted: false } }),
    );

    const result = await completeStory("story_1");

    expect(result.ok).toBe(true);
    expect(urls()).toEqual([
      "/api/progress/stories/story_1/complete",
      "/api/events/activity",
      "/api/progress/stories/story_1/complete",
    ]);
  });

  it("gives up after one recovery, and leaves any other refusal alone", async () => {
    const twice = stubFetch(
      notStarted(),
      reply(201, { data: { event: {} } }),
      notStarted(),
    );
    expect((await completeStory("story_1")).ok).toBe(false);
    expect(twice()).toHaveLength(3);

    const missing = stubFetch(
      reply(404, { error: { code: "NOT_FOUND", message: "gone" } }),
    );
    expect((await completeStory("story_1")).ok).toBe(false);
    expect(missing()).toHaveLength(1);
  });
});

describe("submitQuizResponses", () => {
  it("sends the answers again after a dropped connection", async () => {
    const urls = stubFetch(
      new TypeError("Failed to fetch"),
      reply(200, { data: { score: 100 } }),
    );

    const pending = submitQuizResponses("quiz_1", []);
    await vi.runAllTimersAsync();

    expect((await pending).ok).toBe(true);
    expect(urls()).toHaveLength(2);
  });
});
