import { type Explainer, validExplainer } from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import { localDayStartUtc } from "../../shared/utils/local-date.js";
import {
  assertMondayWeekStart,
  computeWeeklyMetrics,
  lastCompletedWeekStart,
  type NoteFacts,
  QUIZ_STAR_MIN_ACCURACY,
  QUIZ_STAR_MIN_ATTEMPTS,
  renderEnglishNote,
  selectNote,
  weekBounds,
} from "./weekly-report.service.js";

const TZ = "Asia/Dhaka";

const WEEK_START = new Date("2026-08-17T00:00:00.000Z");

const FROM = localDayStartUtc(TZ, "2026-08-17");
const TO = localDayStartUtc(TZ, "2026-08-24");

type Input = Parameters<typeof computeWeeklyMetrics>[0];

function metricsFor(overrides: Partial<Input> = {}) {
  return computeWeeklyMetrics({
    eventTimestamps: [],
    completedLessons: [],
    storyCompletions: [],
    quizResponses: [],
    badges: [],
    weekStart: FROM,
    weekEnd: TO,
    timeZone: TZ,
    ...overrides,
  });
}

function beatsFrom(start: string, count: number): Date[] {
  const first = new Date(start).getTime();
  return Array.from(
    { length: count },
    (_, index) => new Date(first + index * 30_000),
  );
}

/** The valid fixture with the given key terms on its cards, in order; `null` leaves a card without one. */
function explainerWith(
  terms: ({ en: string; bn: string } | null)[],
): Explainer {
  return {
    ...validExplainer,
    cards: validExplainer.cards.map((card, index) => {
      const { keyTerm: _dropped, ...rest } = card;
      const term = terms[index];
      return term ? { ...rest, keyTerm: term } : rest;
    }),
  };
}

function lesson(at: string, explainer: unknown = null) {
  return { completedAt: new Date(at), explainer };
}

function answer(questionId: string, isCorrect: boolean, at: string) {
  return { questionId, isCorrect, answeredAt: new Date(at) };
}

describe("computeWeeklyMetrics — an empty week", () => {
  it("reports zeros, empty arrays and a null accuracy", () => {
    const metrics = metricsFor();

    expect(metrics).toMatchObject({
      activeDays: 0,
      learningMinutes: 0,
      keyTerms: [],
      lessonsCompleted: 0,
      storiesCompleted: 0,
      // `null`, never 0: a screen that cannot tell zero percent from "nothing answered" accuses a child of failing.
      quizAccuracy: null,
      quizFirstAttempts: 0,
      badgesEarned: [],
    });
  });
});

describe("computeWeeklyMetrics — activeDays", () => {
  it("counts local calendar days, not UTC ones", () => {
    // 23:30 and 00:30 in Dhaka on consecutive dates; in UTC both are 18 August.
    const metrics = metricsFor({
      eventTimestamps: [
        new Date("2026-08-18T17:30:00.000Z"), // 18 Aug 23:30 local
        new Date("2026-08-18T18:30:00.000Z"), // 19 Aug 00:30 local
      ],
    });

    expect(metrics.activeDays).toBe(2);
  });

  it("counts a day once however many events it holds", () => {
    expect(
      metricsFor({ eventTimestamps: beatsFrom("2026-08-18T04:00:00Z", 40) }),
    ).toMatchObject({ activeDays: 1 });
  });

  it("ignores events outside the week it was asked about", () => {
    const metrics = metricsFor({
      eventTimestamps: [
        new Date("2026-08-16T12:00:00.000Z"),
        new Date("2026-08-18T04:00:00.000Z"),
        new Date("2026-08-24T12:00:00.000Z"),
      ],
    });

    // Filtered here as well as in the query: a `where` clause is a promise about one caller.
    expect(metrics.activeDays).toBe(1);
  });

  it("caps at seven, which is what the schema allows", () => {
    const metrics = metricsFor({
      eventTimestamps: Array.from({ length: 7 }, (_, day) =>
        localDayStartUtc(TZ, `2026-08-${17 + day}`),
      ),
    });

    expect(metrics.activeDays).toBe(7);
  });
});

describe("computeWeeklyMetrics — learning minutes", () => {
  it("uses the same density rule the dashboard and the limit use", () => {
    expect(
      metricsFor({ eventTimestamps: beatsFrom("2026-08-18T04:00:00Z", 21) })
        .learningMinutes,
    ).toBe(11);
  });
});

describe("computeWeeklyMetrics — key terms", () => {
  const SUM = { en: "sum", bn: "যোগফল" };
  const ADD = { en: "add", bn: "যোগ" };
  const TEN = { en: "ten", bn: "দশ" };

  it("collects the key terms of the explainer cards, in both locales", () => {
    const metrics = metricsFor({
      completedLessons: [
        lesson("2026-08-18T04:00:00Z", explainerWith([SUM, null, ADD])),
      ],
    });

    expect(metrics.keyTerms).toEqual([SUM, ADD]);
  });

  it("dedupes a term two lessons share by its English text, oldest lesson first", () => {
    const metrics = metricsFor({
      completedLessons: [
        lesson(
          "2026-08-19T04:00:00Z",
          explainerWith([{ en: "Sum", bn: "যোগফল!" }, TEN]),
        ),
        lesson("2026-08-18T04:00:00Z", explainerWith([SUM, ADD])),
      ],
    });

    // Two lessons about sums is one term met; the first lesson's spelling is kept.
    expect(metrics.keyTerms).toEqual([SUM, ADD, TEN]);
    expect(metrics.lessonsCompleted).toBe(2);
  });

  it("counts a lesson with no explainer, or one that no longer reads, but takes no terms from it", () => {
    const metrics = metricsFor({
      completedLessons: [
        lesson("2026-08-18T04:00:00Z", null),
        lesson("2026-08-18T05:00:00Z", { schemaVersion: 1, cards: [] }),
        lesson("2026-08-18T06:00:00Z", explainerWith([SUM])),
      ],
    });

    expect(metrics.lessonsCompleted).toBe(3);
    expect(metrics.keyTerms).toEqual([SUM]);
  });

  it("counts nothing from a lesson finished in another week", () => {
    const metrics = metricsFor({
      completedLessons: [lesson("2026-08-10T04:00:00Z", explainerWith([SUM]))],
    });

    expect(metrics.lessonsCompleted).toBe(0);
    expect(metrics.keyTerms).toEqual([]);
  });
});

describe("computeWeeklyMetrics — first-attempt quiz accuracy", () => {
  it("counts a wrong-then-right question as one incorrect first attempt", () => {
    const metrics = metricsFor({
      quizResponses: [
        answer("q1", true, "2026-08-18T04:00:00Z"),
        answer("q2", true, "2026-08-18T04:01:00Z"),
        answer("q3", false, "2026-08-18T04:02:00Z"),
        // The retry that got q3 right. A quiz has no fail state, so counting it would report 100% for every child who kept tapping.
        answer("q3", true, "2026-08-18T04:03:00Z"),
      ],
    });

    expect(metrics.quizFirstAttempts).toBe(3);
    expect(metrics.quizAccuracy).toBe(67);
  });

  it("takes the earliest answer whatever order the rows arrive in", () => {
    const metrics = metricsFor({
      quizResponses: [
        answer("q1", true, "2026-08-18T04:03:00Z"),
        answer("q1", false, "2026-08-18T04:01:00Z"),
      ],
    });

    // Unsorted on purpose: `orderBy` only promises something about a query.
    expect(metrics.quizAccuracy).toBe(0);
    expect(metrics.quizFirstAttempts).toBe(1);
  });

  it("rounds to a whole percent", () => {
    const metrics = metricsFor({
      quizResponses: [
        answer("q1", true, "2026-08-18T04:00:00Z"),
        answer("q2", true, "2026-08-18T04:01:00Z"),
        answer("q3", false, "2026-08-18T04:02:00Z"),
        answer("q4", false, "2026-08-18T04:03:00Z"),
        answer("q5", false, "2026-08-18T04:04:00Z"),
        answer("q6", false, "2026-08-18T04:05:00Z"),
        answer("q7", false, "2026-08-18T04:06:00Z"),
      ],
    });

    expect(metrics.quizAccuracy).toBe(29);
  });

  it("ignores answers from outside the week", () => {
    const metrics = metricsFor({
      quizResponses: [
        answer("q1", false, "2026-08-10T04:00:00Z"),
        answer("q2", true, "2026-08-18T04:00:00Z"),
      ],
    });

    expect(metrics.quizAccuracy).toBe(100);
    expect(metrics.quizFirstAttempts).toBe(1);
  });

  it("takes the first attempt inside the week, not the child's first ever", () => {
    const metrics = metricsFor({
      quizResponses: [
        answer("q1", false, "2026-08-12T04:00:00Z"),
        answer("q1", true, "2026-08-18T04:00:00Z"),
      ],
    });

    expect(metrics.quizAccuracy).toBe(100);
  });
});

describe("computeWeeklyMetrics — stories and badges", () => {
  it("counts stories and names badges earned inside the week", () => {
    const metrics = metricsFor({
      storyCompletions: [
        new Date("2026-08-18T04:00:00Z"),
        new Date("2026-08-19T04:00:00Z"),
        new Date("2026-08-10T04:00:00Z"),
      ],
      badges: [
        {
          slug: "first-lesson",
          name: "First Lesson",
          earnedAt: new Date("2026-08-18T04:00:00Z"),
        },
        {
          slug: "old-hand",
          name: "Old Hand",
          earnedAt: new Date("2026-08-01T04:00:00Z"),
        },
      ],
    });

    expect(metrics.storiesCompleted).toBe(2);
    expect(metrics.badgesEarned).toEqual([
      { slug: "first-lesson", name: "First Lesson" },
    ]);
  });
});

describe("selectNote — the rule order is the specification", () => {
  function facts(overrides: Partial<NoteFacts> = {}): NoteFacts {
    return {
      activeDays: 0,
      learningMinutes: 0,
      keyTerms: [],
      lessonsCompleted: 0,
      storiesCompleted: 0,
      quizAccuracy: null,
      quizFirstAttempts: 0,
      quizFirstAttemptsCorrect: 0,
      badgesEarned: [],
      ...overrides,
    };
  }

  it("calls an empty week quiet, and does not congratulate it", () => {
    expect(selectNote(facts())).toEqual({
      noteKey: "quietWeek",
      noteParams: {},
    });
  });

  it("prefers perfectWeek over quizStar when both apply", () => {
    const note = selectNote(
      facts({
        activeDays: 7,
        quizAccuracy: 95,
        quizFirstAttempts: 20,
        lessonsCompleted: 9,
      }),
    );

    // All seven days is the part a four-year-old controls, so it is what the parent is told about.
    expect(note.noteKey).toBe("perfectWeek");
    expect(note.noteParams).toEqual({ activeDays: 7 });
  });

  it("prefers quizStar over strongWeek", () => {
    const note = selectNote(
      facts({
        activeDays: 6,
        quizAccuracy: 92,
        quizFirstAttempts: 14,
        lessonsCompleted: 6,
      }),
    );

    expect(note.noteKey).toBe("quizStar");
    expect(note.noteParams).toEqual({ accuracy: 92, questions: 14 });
  });

  it("will not call a tiny sample a quiz star", () => {
    const note = selectNote(
      facts({
        activeDays: 5,
        quizAccuracy: 100,
        quizFirstAttempts: QUIZ_STAR_MIN_ATTEMPTS - 1,
        lessonsCompleted: 3,
      }),
    );

    // 100% of nine questions is a sample, not an assessment; the floor stops two lucky taps earning the "understanding" note.
    expect(note.noteKey).toBe("strongWeek");
  });

  it("takes the accuracy threshold as inclusive", () => {
    const note = selectNote(
      facts({
        activeDays: 3,
        quizAccuracy: QUIZ_STAR_MIN_ACCURACY,
        quizFirstAttempts: QUIZ_STAR_MIN_ATTEMPTS,
      }),
    );

    expect(note.noteKey).toBe("quizStar");
  });

  it("prefers strongWeek over bookworm", () => {
    const note = selectNote(
      facts({ activeDays: 5, storiesCompleted: 6, lessonsCompleted: 2 }),
    );

    expect(note.noteKey).toBe("strongWeek");
    expect(note.noteParams).toEqual({ activeDays: 5 });
  });

  it("prefers bookworm over steadyProgress", () => {
    const note = selectNote(
      facts({ activeDays: 2, storiesCompleted: 5, lessonsCompleted: 1 }),
    );

    expect(note.noteKey).toBe("bookworm");
    expect(note.noteParams).toEqual({ stories: 5 });
  });

  it("falls back to steadyProgress for a single finished lesson", () => {
    const note = selectNote(facts({ activeDays: 1, lessonsCompleted: 1 }));

    expect(note.noteKey).toBe("steadyProgress");
    // `count` is the key i18next selects plurals with: "1 lesson", not "1 lessons".
    expect(note.noteParams).toEqual({ count: 1 });
  });

  it("nudges a week with presence but nothing finished", () => {
    const note = selectNote(facts({ activeDays: 2, learningMinutes: 8 }));

    expect(note.noteKey).toBe("gentleNudge");
    expect(note.noteParams).toEqual({ count: 8 });
  });

  it("is what computeWeeklyMetrics attaches", () => {
    const metrics = metricsFor({
      eventTimestamps: beatsFrom("2026-08-18T04:00:00Z", 4),
      completedLessons: [lesson("2026-08-18T04:00:00Z")],
    });

    expect(metrics.noteKey).toBe("steadyProgress");
    expect(metrics.noteParams).toEqual({ count: 1 });
  });
});

describe("renderEnglishNote", () => {
  it("interpolates the note's own params", () => {
    expect(
      renderEnglishNote({ noteKey: "bookworm", noteParams: { stories: 6 } }),
    ).toBe("6 stories finished this week. A proper little bookworm!");
  });

  it("leaves a placeholder alone rather than printing undefined", () => {
    // Reachable only if a rule and its template disagree on a param name, and then must not print "undefined".
    expect(
      renderEnglishNote({ noteKey: "bookworm", noteParams: {} }),
    ).toContain("{{stories}}");
  });
});

describe("weekBounds", () => {
  it("resolves both edges as local midnights", () => {
    const { from, to, weekEndInclusive } = weekBounds(WEEK_START, TZ);

    // Dhaka is UTC+6, so a local Monday starts at 18:00 UTC the day before.
    expect(from.toISOString()).toBe("2026-08-16T18:00:00.000Z");
    expect(to.toISOString()).toBe("2026-08-23T18:00:00.000Z");
    // The Sunday in `weekStart`'s date-only encoding, inclusive: the screen renders "17–23 Aug".
    expect(weekEndInclusive.toISOString()).toBe("2026-08-23T00:00:00.000Z");
  });

  it("spans exactly seven local days", () => {
    const { from, to } = weekBounds(WEEK_START, TZ);
    expect(to.getTime() - from.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

describe("assertMondayWeekStart", () => {
  it("accepts a Monday at UTC midnight", () => {
    expect(assertMondayWeekStart(WEEK_START)).toBe("2026-08-17");
  });

  it("rejects any other weekday with a 400", () => {
    expect(() =>
      assertMondayWeekStart(new Date("2026-08-19T00:00:00.000Z")),
    ).toThrowError(expect.objectContaining({ statusCode: 400 }));
  });

  it("rejects an instant that is not midnight", () => {
    // A `new Date()` on a Monday would otherwise be silently floored, merging two intents under the unique index.
    expect(() =>
      assertMondayWeekStart(new Date("2026-08-17T09:30:00.000Z")),
    ).toThrowError(expect.objectContaining({ statusCode: 400 }));
  });

  it("rejects an invalid date rather than producing NaN bounds", () => {
    expect(() => assertMondayWeekStart(new Date("nonsense"))).toThrowError(
      expect.objectContaining({ statusCode: 400 }),
    );
  });
});

describe("lastCompletedWeekStart", () => {
  it("returns the Monday before the week containing now", () => {
    expect(
      lastCompletedWeekStart(new Date("2026-08-19T06:00:00.000Z"), TZ)
        .toISOString()
        .slice(0, 10),
    ).toBe("2026-08-10");
  });

  it("does not treat the week in progress as finished", () => {
    // The week that just began is not reportable: a report for a week being lived through would be replaced on every read.
    expect(
      lastCompletedWeekStart(new Date("2026-08-17T06:00:00.000Z"), TZ)
        .toISOString()
        .slice(0, 10),
    ).toBe("2026-08-10");
  });

  it("counts Sunday as the end of its week, not the start of the next", () => {
    expect(
      lastCompletedWeekStart(new Date("2026-08-23T06:00:00.000Z"), TZ)
        .toISOString()
        .slice(0, 10),
    ).toBe("2026-08-10");
  });

  it("reads the local date, so a late-evening UTC instant is already tomorrow", () => {
    // 23 Aug 19:00 UTC is 24 Aug in Dhaka, a new week locally; a UTC implementation answers 10 August.
    expect(
      lastCompletedWeekStart(new Date("2026-08-23T19:00:00.000Z"), TZ)
        .toISOString()
        .slice(0, 10),
    ).toBe("2026-08-17");
  });

  it("always returns a Monday, which is what generation demands", () => {
    for (let day = 1; day <= 28; day += 1) {
      const now = new Date(
        `2026-08-${String(day).padStart(2, "0")}T06:00:00.000Z`,
      );
      expect(() =>
        assertMondayWeekStart(lastCompletedWeekStart(now, TZ)),
      ).not.toThrow();
    }
  });
});
