import type { LessonDetailResponse, LessonStep } from "@kidlearn/types";
import { validExplainer, validMcq } from "@kidlearn/types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { LOCALE_COOKIE_NAME } from "@/shared/lib/locale";

const LESSON_ID = "33333333-3333-4333-8333-333333333333";
const SUBJECT_ID = "subject_bangla";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const content = vi.hoisted(() => ({
  getLesson: vi.fn(),
  getOpenLesson: vi.fn(),
}));
const progress = vi.hoisted(() => ({
  getLessonProgress: vi.fn(),
  reportStep: vi.fn(),
  sendSessionEvent: vi.fn(),
  // `RewardStep` calls this on mount.
  completeLesson: vi.fn(),
  submitQuizResponses: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/features/content/content-api", () => content);
vi.mock("@/shared/api/progress-api", () => progress);
// Stubbed so the suite makes no request; beats are covered by `lib/use-heartbeat.test.tsx`. The
// player reports milestones via `sendSessionEvent`, so only the hook is stubbed.
const heartbeat = vi.hoisted(() => ({ useHeartbeat: vi.fn() }));
vi.mock("@/features/events/use-heartbeat", () => ({
  useHeartbeat: (options?: { enabled?: boolean }) => {
    heartbeat.useHeartbeat(options);
    return { minutesToday: null };
  },
}));

const audio = vi.hoisted(() => ({
  play: vi.fn(async () => {}),
  stop: vi.fn(),
  isPlaying: false,
  muted: false,
  setMuted: vi.fn(),
}));
vi.mock("@/shared/components/AudioProvider", async () => {
  const actual = await vi.importActual<
    typeof import("@/shared/components/AudioProvider")
  >("@/shared/components/AudioProvider");
  return { ...actual, useAudio: () => audio };
});

const { LessonPlayer } = await import("./LessonPlayer");

function lessonDetail(): LessonDetailResponse {
  return {
    id: LESSON_ID,
    slug: "letter-a-sounds",
    title: "The Letter A",
    subject: {
      id: SUBJECT_ID,
      slug: "bangla",
      name: "Bangla",
      sortOrder: 0,
      icon: "bangla",
      palette: { primary: "#2E7D32" },
      mascot: null,
    },
    locale: "en",
    introScript: "Hello! Today we learn the letter A.",
    introAudioUrl: null,
    assetFallbacks: {
      introAudioUrl: false,
    },
    explainer: validExplainer,
    activity: null,
    quiz: null,
    progress: null,
  };
}

function renderPlayer() {
  return render(
    <Providers locale="en">
      <LessonPlayer lessonId={LESSON_ID} />
    </Providers>,
  );
}

function currentStep(): string | null {
  return (
    document.querySelector("section[data-step]")?.getAttribute("data-step") ??
    null
  );
}

const ADVANCE_LABEL: Record<string, RegExp> = {
  intro: /Let's go!/,
  explain: /Let's play!/,
  // This lesson has no activity, so the step shows the way onward it gives a child whose activity
  // failed to parse.
  activity: /Let's go on!/,
  quiz: /Let's go on!/,
  // The celebration appears once the completion call has answered.
  reward: /Done!/,
};

function completeStep() {
  const step = currentStep() ?? "";
  // Explain completes from its last card: page through the others first.
  if (step === "explain") {
    for (let card = 1; card < validExplainer.cards.length; card += 1) {
      fireEvent.click(screen.getByRole("button", { name: /^Next/ }));
    }
  }
  fireEvent.click(
    screen.getByRole("button", { name: ADVANCE_LABEL[step] ?? "Next" }),
  );
}

async function walkTheLesson() {
  for (const step of ["intro", "explain", "activity", "quiz"] as const) {
    completeStep();
    await waitFor(() => expect(currentStep()).not.toBe(step));
  }
  await screen.findByRole("button", { name: ADVANCE_LABEL.reward });
  completeStep();
  await screen.findByRole("heading", { name: "All done!" });
}

function eventsOfType(type: string): unknown[] {
  return progress.sendSessionEvent.mock.calls
    .map(([event]) => event as { type: string })
    .filter((event) => event.type === type);
}

describe("LessonPlayer", () => {
  beforeEach(() => {
    resetI18nForTests();
    router.push.mockReset();
    router.replace.mockReset();
    content.getLesson.mockReset();
    heartbeat.useHeartbeat.mockReset();
    audio.play.mockClear();
    audio.stop.mockReset();
    for (const fn of Object.values(progress)) fn.mockReset();

    content.getLesson.mockResolvedValue({
      ok: true,
      data: { lesson: lessonDetail() },
    });
    progress.getLessonProgress.mockResolvedValue({
      ok: true,
      data: { progress: null },
    });
    progress.reportStep.mockResolvedValue({
      ok: true,
      data: {
        progress: {
          lessonId: LESSON_ID,
          currentStep: "intro",
          completedAt: null,
        },
      },
    });

    // `RewardStep` finishes the lesson itself; none of these tests are about the numbers.
    progress.completeLesson.mockResolvedValue({
      ok: true,
      data: {
        starsEarned: 2,
        coinsEarned: 5,
        newBadges: [],
        newCharacters: [],
        streak: { current: 1, milestone: null },
        totals: { stars: 2, coins: 5 },
      },
    });
  });

  it("opens a fresh lesson on the intro step", async () => {
    renderPlayer();

    await waitFor(() => expect(currentStep()).toBe("intro"));
    // The lesson's greeting, not its title: a child who cannot read has no use for "The Letter A".
    expect(
      screen.getByText("Hello! Today we learn the letter A."),
    ).toBeInTheDocument();
  });

  it("fetches the lesson and the saved position in parallel", async () => {
    renderPlayer();

    await waitFor(() => expect(currentStep()).toBe("intro"));
    expect(content.getLesson).toHaveBeenCalledWith(
      LESSON_ID,
      expect.anything(),
    );
    expect(progress.getLessonProgress).toHaveBeenCalledWith(LESSON_ID);
  });

  it("announces the start once, and only once", async () => {
    renderPlayer();

    await waitFor(() => expect(currentStep()).toBe("intro"));
    expect(eventsOfType("lesson_start")).toEqual([
      { type: "lesson_start", lessonId: LESSON_ID },
    ]);
  });

  it("walks all five steps and lands on the finish screen", async () => {
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));

    for (const step of ["intro", "explain", "activity", "quiz"] as const) {
      expect(currentStep()).toBe(step);
      completeStep();
      await waitFor(() => expect(currentStep()).not.toBe(step));
    }

    expect(currentStep()).toBe("reward");
    completeStep();

    expect(
      await screen.findByRole("heading", { name: "All done!" }),
    ).toBeInTheDocument();
  });

  it("posts one step report per step, and finishes through the completion endpoint", async () => {
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));

    await walkTheLesson();

    // Four reports, not five: `RewardStep` calls the completion endpoint on mount, which does the
    // reward report and writes the grants.
    expect(progress.reportStep.mock.calls.map(([, report]) => report)).toEqual([
      { step: "intro", completed: false },
      { step: "explain", completed: false },
      { step: "activity", completed: false },
      { step: "quiz", completed: false },
    ]);
    for (const [lessonId] of progress.reportStep.mock.calls) {
      expect(lessonId).toBe(LESSON_ID);
    }
    expect(progress.completeLesson).toHaveBeenCalledTimes(1);
    expect(progress.completeLesson).toHaveBeenCalledWith(LESSON_ID);
  });

  it("emits lesson_start, five step_completes and lesson_complete (FR-LSN-07)", async () => {
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));

    await walkTheLesson();

    expect(
      progress.sendSessionEvent.mock.calls.map(([event]) => event),
    ).toEqual([
      { type: "lesson_start", lessonId: LESSON_ID },
      // Steps that play a server-resolved asset say which language they got; the others render
      // their own payloads and say nothing.
      {
        type: "step_complete",
        lessonId: LESSON_ID,
        step: "intro",
        fallback: false,
      },
      { type: "step_complete", lessonId: LESSON_ID, step: "explain" },
      { type: "step_complete", lessonId: LESSON_ID, step: "activity" },
      { type: "step_complete", lessonId: LESSON_ID, step: "quiz" },
      { type: "step_complete", lessonId: LESSON_ID, step: "reward" },
      { type: "lesson_complete", lessonId: LESSON_ID },
    ]);
  });

  it("carries the locale fallback the finished step played (FR-I18N-01)", async () => {
    content.getLesson.mockResolvedValue({
      ok: true,
      data: {
        lesson: {
          ...lessonDetail(),
          assetFallbacks: {
            introAudioUrl: true,
          },
        },
      },
    });
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));

    completeStep();
    await waitFor(() => expect(currentStep()).toBe("explain"));
    completeStep();
    await waitFor(() => expect(currentStep()).toBe("activity"));

    expect(eventsOfType("step_complete")).toEqual([
      {
        type: "step_complete",
        lessonId: LESSON_ID,
        step: "intro",
        fallback: true,
      },
      // The cards carry both locales; there is no server-substituted asset to report.
      { type: "step_complete", lessonId: LESSON_ID, step: "explain" },
    ]);
  });

  it("reports nothing before the child has completed anything", async () => {
    renderPlayer();

    await waitFor(() => expect(currentStep()).toBe("intro"));
    expect(progress.reportStep).not.toHaveBeenCalled();
  });
});

describe("resuming (FR-LSN-06)", () => {
  beforeEach(() => {
    resetI18nForTests();
    router.push.mockReset();
    content.getLesson.mockReset();
    for (const fn of Object.values(progress)) fn.mockReset();

    content.getLesson.mockResolvedValue({
      ok: true,
      data: { lesson: lessonDetail() },
    });
    progress.reportStep.mockResolvedValue({
      ok: true,
      data: {
        progress: {
          lessonId: LESSON_ID,
          currentStep: "explain",
          completedAt: null,
        },
      },
    });

    progress.completeLesson.mockResolvedValue({
      ok: true,
      data: {
        starsEarned: 2,
        coinsEarned: 5,
        newBadges: [],
        newCharacters: [],
        streak: { current: 1, milestone: null },
        totals: { stars: 2, coins: 5 },
      },
    });
  });

  function withSavedProgress(
    currentSaved: LessonStep,
    completedAt: string | null = null,
  ) {
    progress.getLessonProgress.mockResolvedValue({
      ok: true,
      data: {
        progress: {
          lessonId: LESSON_ID,
          currentStep: currentSaved,
          completedAt,
        },
      },
    });
  }

  it.each([
    ["intro", "explain"],
    ["explain", "activity"],
    ["activity", "quiz"],
    ["quiz", "reward"],
  ] as const)(
    "a lesson interrupted after %s reopens at %s",
    async (saved, expected) => {
      withSavedProgress(saved);
      renderPlayer();

      await waitFor(() => expect(currentStep()).toBe(expected));
    },
  );

  it("does not report the step it resumed past as freshly completed", async () => {
    withSavedProgress("explain");
    renderPlayer();

    await waitFor(() => expect(currentStep()).toBe("activity"));
    // Watched in an earlier session: reporting it again would record work that did not just happen.
    expect(progress.reportStep).not.toHaveBeenCalled();
  });

  it("never starts the intro narration on a resumed lesson (R-14)", async () => {
    const introAudioUrl = "https://res.cloudinary.com/kidlearn/intro-a.mp3";
    content.getLesson.mockResolvedValue({
      ok: true,
      data: { lesson: { ...lessonDetail(), introAudioUrl } },
    });
    withSavedProgress("explain");
    renderPlayer();

    await waitFor(() => expect(currentStep()).toBe("activity"));
    // Mounting the intro for one commit and jumping in an effect restarted its narration.
    expect(audio.play).not.toHaveBeenCalledWith(
      introAudioUrl,
      expect.anything(),
    );
  });

  it("stops the narration when the child leaves the lesson (R-14)", async () => {
    const { unmount } = renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));

    unmount();

    expect(audio.stop).toHaveBeenCalled();
  });

  it("reports the resumed step when the child finishes it", async () => {
    withSavedProgress("explain");
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("activity"));

    completeStep();

    await waitFor(() =>
      expect(progress.reportStep).toHaveBeenCalledWith(LESSON_ID, {
        step: "activity",
        completed: false,
      }),
    );
  });

  it("replays a completed lesson from the intro", async () => {
    withSavedProgress("reward", "2026-08-01T10:00:00.000Z");
    renderPlayer();

    // A finished lesson starts over, and the server's `completedAt` is left where it was.
    await waitFor(() => expect(currentStep()).toBe("intro"));
  });

  it("opens at the intro rather than refusing when the progress read fails", async () => {
    progress.getLessonProgress.mockResolvedValue({
      ok: false,
      error: { code: "NETWORK_ERROR", message: "offline" },
    });
    renderPlayer();

    // Starting over beats refusing a lesson the child asked for.
    await waitFor(() => expect(currentStep()).toBe("intro"));
  });
});

describe("leaving (FR-LSN-06, Pillar A)", () => {
  beforeEach(() => {
    resetI18nForTests();
    router.push.mockReset();
    content.getLesson.mockReset();
    for (const fn of Object.values(progress)) fn.mockReset();

    content.getLesson.mockResolvedValue({
      ok: true,
      data: { lesson: lessonDetail() },
    });
    progress.getLessonProgress.mockResolvedValue({
      ok: true,
      data: { progress: null },
    });
    progress.reportStep.mockResolvedValue({
      ok: true,
      data: {
        progress: {
          lessonId: LESSON_ID,
          currentStep: "intro",
          completedAt: null,
        },
      },
    });

    // `RewardStep` finishes the lesson itself; none of these tests are about the numbers.
    progress.completeLesson.mockResolvedValue({
      ok: true,
      data: {
        starsEarned: 2,
        coinsEarned: 5,
        newBadges: [],
        newCharacters: [],
        streak: { current: 1, milestone: null },
        totals: { stars: 2, coins: 5 },
      },
    });
  });

  it("always asks before leaving", async () => {
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));

    fireEvent.click(screen.getByRole("button", { name: "Leave the lesson" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("Stay loses nothing — the same step is still on screen", async () => {
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));
    completeStep();
    await waitFor(() => expect(currentStep()).toBe("explain"));

    fireEvent.click(screen.getByRole("button", { name: "Leave the lesson" }));
    fireEvent.click(await screen.findByRole("button", { name: "Stay" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(currentStep()).toBe("explain");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("Leave returns to the subject screen", async () => {
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));

    fireEvent.click(screen.getByRole("button", { name: "Leave the lesson" }));
    fireEvent.click(await screen.findByRole("button", { name: "Leave" }));

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(`/subject/${SUBJECT_ID}`),
    );
  });

  it("keeps the progress already saved — leaving writes nothing extra", async () => {
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));
    completeStep();
    await waitFor(() => expect(progress.reportStep).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "Leave the lesson" }));
    fireEvent.click(await screen.findByRole("button", { name: "Leave" }));
    await waitFor(() => expect(router.push).toHaveBeenCalled());

    // The intro is reported when it finishes, not on the way out, so a tablet dying mid-explainer still
    // resumes correctly.
    expect(progress.reportStep).toHaveBeenCalledTimes(1);
  });

  it("goes back to the subject from the finish screen", async () => {
    renderPlayer();
    await waitFor(() => expect(currentStep()).toBe("intro"));
    await walkTheLesson();

    fireEvent.click(
      await screen.findByRole("button", { name: "Back to the lessons" }),
    );

    expect(router.push).toHaveBeenCalledWith(`/subject/${SUBJECT_ID}`);
  });
});

describe("a lesson played without an account (FR-SITE-06)", () => {
  const EXIT = "/?class=1#lessons";

  beforeEach(() => {
    // biome-ignore lint/suspicious/noDocumentCookie: jsdom implements document.cookie, not the Cookie Store API.
    document.cookie = `${LOCALE_COOKIE_NAME}=; Max-Age=0; path=/`;
    resetI18nForTests();
    router.push.mockReset();
    content.getLesson.mockReset();
    heartbeat.useHeartbeat.mockReset();
    for (const fn of Object.values(progress)) fn.mockReset();
    content.getOpenLesson.mockReset().mockResolvedValue({
      ok: true,
      data: {
        lesson: {
          ...lessonDetail(),
          quiz: {
            id: "44444444-4444-4444-8444-444444444444",
            title: "Colours",
            questions: [
              {
                id: "q_1",
                format: "mcq",
                schemaVersion: 1,
                sortOrder: 0,
                definition: validMcq,
              },
            ],
          },
        },
      },
    });
  });

  async function openSample(locale: "en" | "bn" = "en") {
    render(
      <Providers locale={locale}>
        <LessonPlayer lessonId={LESSON_ID} mode="sample" exitHref={EXIT} />
      </Providers>,
    );
    await waitFor(() => expect(currentStep()).toBe("intro"));
  }

  it("plays to the end without reading or writing anything about the visitor", async () => {
    await openSample();
    for (const step of ["intro", "explain", "activity"] as const) {
      completeStep();
      await waitFor(() => expect(currentStep()).not.toBe(step));
    }
    for (const name of [/Apple/i, "Yay!", "Done!"]) {
      fireEvent.click(
        await screen.findByRole("button", { name }, { timeout: 4000 }),
      );
    }

    expect(
      await screen.findByRole("heading", { name: "Well done!" }),
    ).toBeInTheDocument();
    for (const call of Object.values(progress)) {
      expect(call).not.toHaveBeenCalled();
    }
    expect(content.getLesson).not.toHaveBeenCalled();
    expect(heartbeat.useHeartbeat).not.toHaveBeenCalledWith({ enabled: true });

    expect(
      screen.getByRole("link", { name: "Parents: sign in" }),
    ).toHaveAttribute("href", "/?signin=parent");
    fireEvent.click(
      screen.getByRole("button", { name: "Play another lesson" }),
    );
    expect(router.push).toHaveBeenCalledWith(EXIT);
  }, 15_000);

  it("asks for the lesson in the language on screen", async () => {
    await openSample("bn");

    expect(content.getOpenLesson).toHaveBeenCalledWith(
      LESSON_ID,
      expect.objectContaining({ language: "bn" }),
    );
  });

  it("changes language in the middle of the lesson without losing the place", async () => {
    await openSample();
    completeStep();
    await waitFor(() => expect(currentStep()).toBe("explain"));
    audio.stop.mockClear();

    fireEvent.click(screen.getByRole("button", { name: "Switch to বাংলা" }));

    // A clip in the old language does not talk on, and the choice outlives this page.
    expect(audio.stop).toHaveBeenCalled();
    expect(document.cookie).toContain(`${LOCALE_COOKIE_NAME}=bn`);

    await waitFor(() =>
      expect(content.getOpenLesson).toHaveBeenLastCalledWith(
        LESSON_ID,
        expect.objectContaining({ language: "bn" }),
      ),
    );
    expect(
      await screen.findByRole("button", { name: /English/ }),
    ).toBeInTheDocument();
    expect(currentStep()).toBe("explain");
  });

  it("keeps the lesson open when it cannot be fetched in the other language", async () => {
    await openSample();
    content.getOpenLesson.mockResolvedValue({
      ok: false,
      error: { kind: "network", code: "NETWORK", message: "x" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Switch to বাংলা" }));

    await waitFor(() => expect(content.getOpenLesson).toHaveBeenCalledTimes(2));
    await screen.findByRole("button", { name: /English/ });
    expect(currentStep()).toBe("intro");
  });

  it("leaves for the homepage, and does not say a place was saved", async () => {
    await openSample();
    fireEvent.click(screen.getByRole("button", { name: "Leave the lesson" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).not.toHaveTextContent("We saved your place");
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(router.push).toHaveBeenCalledWith(EXIT);
  });

  it("offers the homepage when the lesson is not an open one", async () => {
    content.getOpenLesson.mockResolvedValue({
      ok: false,
      error: { kind: "http", status: 404, code: "NOT_FOUND", message: "x" },
    });
    render(
      <Providers locale="en">
        <LessonPlayer lessonId={LESSON_ID} mode="sample" exitHref={EXIT} />
      </Providers>,
    );

    fireEvent.click(await screen.findByRole("button", { name: /home/i }));
    expect(router.push).toHaveBeenCalledWith(EXIT);
  });
});

describe("a lesson that is not there", () => {
  beforeEach(() => {
    resetI18nForTests();
    content.getLesson.mockReset();
    for (const fn of Object.values(progress)) fn.mockReset();
    progress.getLessonProgress.mockResolvedValue({
      ok: true,
      data: { progress: null },
    });
  });

  it("says the door is closed on a 404, and records nothing", async () => {
    content.getLesson.mockResolvedValue({
      ok: false,
      error: { code: "NOT_FOUND", message: "no lesson", status: 404 },
    });
    renderPlayer();

    expect(
      await screen.findByText("That lesson is closed."),
    ).toBeInTheDocument();
    expect(progress.reportStep).not.toHaveBeenCalled();
    expect(progress.sendSessionEvent).not.toHaveBeenCalled();
  });

  it.each(["NOT_FOUND", "NETWORK_ERROR"])(
    "gives the child a way home when the lesson fails with %s",
    async (code) => {
      content.getLesson.mockResolvedValue({
        ok: false,
        error: { code, message: "no lesson" },
      });
      renderPlayer();

      fireEvent.click(await screen.findByRole("button", { name: "Go home" }));

      expect(router.push).toHaveBeenCalledWith("/home");
    },
  );

  it("offers to try again on a real failure", async () => {
    content.getLesson.mockResolvedValue({
      ok: false,
      error: { code: "NETWORK_ERROR", message: "offline" },
    });
    renderPlayer();

    expect(
      await screen.findByText("Let's try that again."),
    ).toBeInTheDocument();
  });

  it("plays a Bangla preview's quiz in Bangla on an English interface (R-13)", async () => {
    content.getLesson.mockResolvedValue({
      ok: true,
      data: {
        lesson: {
          ...lessonDetail(),
          quiz: {
            id: "44444444-4444-4444-8444-444444444444",
            title: "Colours",
            questions: [
              {
                id: "q_1",
                format: "mcq",
                schemaVersion: 1,
                sortOrder: 0,
                definition: validMcq,
              },
            ],
          },
        },
      },
    });
    render(
      <Providers locale="en">
        <LessonPlayer
          lessonId={LESSON_ID}
          mode="preview"
          previewLanguage="bn"
        />
      </Providers>,
    );
    await waitFor(() => expect(currentStep()).toBe("intro"));

    for (const step of ["intro", "explain", "activity"] as const) {
      completeStep();
      await waitFor(() => expect(currentStep()).not.toBe(step));
    }

    // The reviewer approves the Bangla content; the interface stays in their own language.
    expect(await screen.findByText(validMcq.prompt.bn)).toBeInTheDocument();
    expect(screen.queryByText(validMcq.prompt.en)).not.toBeInTheDocument();
  });
});
