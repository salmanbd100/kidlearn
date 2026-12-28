import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TIMEOUT_MS } from "@/shared/api/api-client";
import { GENERATION_TIMEOUT_MS, generateLesson, generateQuiz } from "./ai-api";

const LESSON = {
  gradeLevel: "CLASS_4",
  subjectId: "aaaaaaaa-0000-4000-8000-000000000001",
  topicId: "bbbbbbbb-0000-4000-8000-000000000001",
  lessonFocus: "Fractions",
  languages: ["en", "bn"],
} as const;

/** Answers after `ms`, or rejects when the client gives up first. */
function stubSlowFetch(ms: number) {
  const fetchMock = vi.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new Error("aborted")),
        );
        setTimeout(
          () =>
            resolve(
              new Response(
                JSON.stringify({
                  data: { jobId: "job-1", status: "awaiting_review" },
                }),
                {
                  status: 202,
                  headers: { "Content-Type": "application/json" },
                },
              ),
            ),
          ms,
        );
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("starting a generation", () => {
  it.each([
    ["a lesson's many model calls", DEFAULT_TIMEOUT_MS * 6],
    ["five minutes of them and then a full AI review", 8 * 60_000 - 1],
  ])(
    "waits well past the ordinary timeout for %s",
    async (_case, answerAfter) => {
      stubSlowFetch(answerAfter);

      const pending = generateLesson({ ...LESSON, languages: ["en", "bn"] });
      await vi.advanceTimersByTimeAsync(answerAfter);

      await expect(pending).resolves.toMatchObject({
        ok: true,
        data: { jobId: "job-1" },
      });
    },
  );

  it("points at the AI Queue instead of a retry when no answer comes, and never resends", async () => {
    const fetchMock = stubSlowFetch(GENERATION_TIMEOUT_MS * 2);

    const pending = generateQuiz({
      lessonId: "cccccccc-0000-4000-8000-000000000001",
      languages: ["en", "bn"],
    });
    await vi.advanceTimersByTimeAsync(GENERATION_TIMEOUT_MS);

    const result = await pending;
    expect(result.ok ? "" : result.error.message).toContain(
      "check the AI Queue before generating again",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
