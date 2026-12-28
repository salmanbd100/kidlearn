import type { WeeklyReportMetrics } from "@kidlearn/types";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../shared/errors/errors.js";
import {
  PARENT_NOTE_PROMPT_VERSION,
  type ParentNoteOutput,
} from "../admin/ai/prompts/parent-note.js";
import { createRouter, DEFAULT_ROUTES } from "../admin/ai/providers/router.js";
import type { TextProvider, TextRequest } from "../admin/ai/providers/types.js";
import type { StructuredGeneration } from "../admin/ai/types.js";
import {
  buildParentNoteInput,
  checkParentNote,
  fillName,
  PARENT_NOTE_INPUT_KEYS,
  type ParentNoteInput,
  readStoredAiNote,
  writeParentNote,
} from "./weekly-note.js";

// Distinctive enough that a substring match anywhere in a prompt cannot be a coincidence.
const CHILD = {
  id: "child-id-7f3c9e1a",
  firstName: "Zubaidaquix",
  age: 8,
  gradeLevel: "CLASS_3",
  parentId: "parent-id-b41d0c22",
  parentEmail: "rahim.quixotic@example.com",
};

const METRICS: WeeklyReportMetrics = {
  activeDays: 4,
  learningMinutes: 52,
  keyTerms: [
    { en: "sum", bn: "যোগফল" },
    { en: "add", bn: "যোগ" },
  ],
  lessonsCompleted: 3,
  storiesCompleted: 1,
  quizAccuracy: 75,
  quizFirstAttempts: 12,
  quizFirstAttemptsCorrect: 9,
  badgesEarned: [{ slug: "first-steps", name: "First Steps" }],
  noteKey: "steadyProgress",
  noteParams: { count: 3 },
};

const SUBJECTS = [
  {
    subject: { en: "Mathematics", bn: "গণিত" },
    accuracy: 75,
    questions: 12,
  },
];

const INPUT: ParentNoteInput = buildParentNoteInput(METRICS, SUBJECTS, 6);

function note(overrides: Partial<ParentNoteOutput> = {}): ParentNoteOutput {
  return {
    en: "{{name}} learned on 4 days and finished 3 lessons. Lovely work!",
    bn: "{{name}} এই সপ্তাহে ৪ দিন শিখেছে আর ৩টি পাঠ শেষ করেছে। দারুণ!",
    ...overrides,
  };
}

function answer(
  overrides: Partial<StructuredGeneration> = {},
): StructuredGeneration {
  return {
    raw: note(),
    usage: { inputTokens: 300, outputTokens: 80 },
    stopReason: "stop",
    ...overrides,
  };
}

function setup(generate: TextProvider["generateStructured"]) {
  const requests: TextRequest[] = [];
  const provider: TextProvider = {
    id: "gemini",
    isConfigured: () => true,
    defaultModel: () => "gemini-test",
    generateStructured: vi.fn(async (request: TextRequest) => {
      requests.push(request);
      return generate(request);
    }),
  };
  const records: unknown[] = [];
  const textRouter = createRouter({
    registry: {
      text: { gemini: provider },
      image: {},
      tts: {},
      moderation: {},
    },
    routeFor: (task) =>
      task === "parentNote" ? ["gemini"] : DEFAULT_ROUTES[task],
    record: async (record) => {
      records.push(record);
      return `call-${records.length}`;
    },
    remainingToday: async () => 10,
    now: () => 0,
  });
  const markInvalid = vi.fn(async (_ids: readonly string[]) => {});
  return { textRouter, requests, records, markInvalid };
}

describe("buildParentNoteInput — privacy (NFR-SAFE-08)", () => {
  it("carries exactly the D1 allow-list of keys", () => {
    expect(Object.keys(INPUT).sort()).toEqual(
      [...PARENT_NOTE_INPUT_KEYS].sort(),
    );
    expect(Object.keys(INPUT.subjectAccuracy[0] ?? {}).sort()).toEqual([
      "accuracy",
      "questions",
      "subject",
    ]);
    expect(INPUT.subjectAccuracy[0]?.subject).toEqual({
      en: "Mathematics",
      bn: "গণিত",
    });
  });

  it("holds nothing that identifies the child, in the input or in the prompt the provider receives", async () => {
    const { textRouter, requests, markInvalid } = setup(async () => answer());

    await writeParentNote(INPUT, { textRouter, markInvalid });

    const serialised = JSON.stringify(INPUT);
    const sent = requests
      .map((request) => `${request.system}\n${request.user}`)
      .join("\n");
    expect(requests).toHaveLength(1);
    for (const identifying of [
      CHILD.id,
      CHILD.firstName,
      CHILD.gradeLevel,
      CHILD.parentId,
      CHILD.parentEmail,
      "Class 3",
    ]) {
      expect(serialised).not.toContain(identifying);
      expect(sent).not.toContain(identifying);
    }
    // No age either: 8 is not one of this week's figures, so it cannot appear by coincidence.
    expect(serialised).not.toMatch(/\b8\b/);
    // No date: nothing that places the week, and so the child, on a calendar.
    expect(sent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("asks for the placeholder, never a name", async () => {
    const { textRouter, requests, markInvalid } = setup(async () => answer());

    await writeParentNote(INPUT, { textRouter, markInvalid });

    expect(requests[0]?.system).toContain("{{name}}");
    expect(requests[0]?.promptVersion).toBe(PARENT_NOTE_PROMPT_VERSION);
    expect(requests[0]?.task).toBe("parentNote");
  });
});

describe("checkParentNote — the D3 checks", () => {
  it("passes a warm note that keeps to the figures", () => {
    expect(checkParentNote(note(), INPUT)).toBeUndefined();
  });

  it.each([
    [
      "no placeholder",
      { en: "Lovely week with 4 active days." },
      "placeholder",
    ],
    [
      "two placeholders",
      { en: "{{name}} did well. Well done, {{name}}." },
      "placeholder",
    ],
    [
      "a stray template",
      { en: "{{name}} did well, {{child}}." },
      "placeholder",
    ],
    ["Bangla without the placeholder", { bn: "দারুণ সপ্তাহ।" }, "placeholder"],
    [
      "over 280 characters",
      { en: `{{name}} ${"did well. ".repeat(30)}` },
      "length",
    ],
    [
      "four sentences",
      { en: "{{name}} learned. Then rested. Then read. Then played." },
      "sentences",
    ],
    ["a link", { en: "{{name}} did well. See kidlearn.com for more." }, "url"],
    [
      "a number the week does not hold",
      { en: "{{name}} learned for 90 minutes this week." },
      "unknown_number",
    ],
    [
      "a Bangla numeral the week does not hold",
      { bn: "{{name}} এই সপ্তাহে ৯০ মিনিট শিখেছে।" },
      "unknown_number",
    ],
    [
      "a comparison with other children",
      { en: "{{name}} is ahead of other children this week." },
      "denied_word",
    ],
    [
      "a diagnosis",
      { en: "{{name}} may have ADHD; keep sessions short." },
      "denied_word",
    ],
    [
      "a Bangla comparison",
      { bn: "{{name}} অন্যদের চেয়ে ভালো করেছে।" },
      "denied_word",
    ],
    [
      "a promise",
      { en: "{{name}} is guaranteed to top the class." },
      "denied_word",
    ],
  ] as const)("refuses %s", (_label, overrides, reason) => {
    expect(checkParentNote(note(overrides), INPUT)?.reason).toBe(reason);
  });

  it("accepts a number that is in the figures, written as a Bangla numeral", () => {
    expect(
      checkParentNote(note({ bn: "{{name}} ৫২ মিনিট শিখেছে। খুব ভালো!" }), INPUT),
    ).toBeUndefined();
  });
});

describe("checkParentNote — the Bangla deny list", () => {
  // U+09DF is one character; U+09AF U+09BC is the same letter as two. They look identical on screen.
  it.each([
    ["one character", "\u09df"],
    ["two characters", "\u09af\u09bc"],
  ])("refuses a comparison or 'behind' with য় written as %s", (_label, ya) => {
    for (const bn of [
      `{{name}} অন্যদের চে${ya}ে ভালো করেছে।`,
      `{{name}} একটু পিছি${ya}ে আছে।`,
    ]) {
      expect(checkParentNote(note({ bn }), INPUT)?.reason).toBe("denied_word");
    }
  });

  it.each([
    ["autism", "{{name}} এর অটিজম থাকতে পারে।"],
    ["ADHD", "{{name}} এর এডিএইচডি থাকতে পারে।"],
    ["a disease", "{{name}} এর কোনো রোগ আছে।"],
    ["a compound of 'disabled'", "{{name}} বুদ্ধিপ্রতিবন্ধী হতে পারে।"],
    ["an average", "{{name}} গড়ের তুলনায় ভালো করেছে।"],
  ])("refuses %s", (_label, bn) => {
    expect(checkParentNote(note({ bn }), INPUT)?.reason).toBe("denied_word");
  });

  it.each([
    ["'programme', which contains 'disease'", "{{name}} প্রোগ্রামটি শেষ করেছে।"],
    ["'building a habit', near 'average'", "{{name}} শেখার অভ্যাস গড়ে তুলছে।"],
  ])("allows %s", (_label, bn) => {
    expect(checkParentNote(note({ bn }), INPUT)).toBeUndefined();
  });
});

describe("writeParentNote — every failure falls back", () => {
  it("returns the note with its placeholder, provider and prompt version", async () => {
    const { textRouter, markInvalid, records } = setup(async () => answer());

    const result = await writeParentNote(INPUT, { textRouter, markInvalid });

    expect(result).toEqual({
      ...note(),
      provider: "gemini",
      model: "gemini-test",
      promptVersion: PARENT_NOTE_PROMPT_VERSION,
    });
    // The ledger row belongs to no generation job.
    expect(records[0]).not.toHaveProperty("jobId");
    expect(markInvalid).not.toHaveBeenCalled();
  });

  it.each([
    ["a refusal", answer({ stopReason: "refusal", raw: null })],
    ["a max_tokens stop", answer({ stopReason: "max_tokens" })],
  ])("falls back on %s", async (_label, generated) => {
    const { textRouter, markInvalid } = setup(async () => generated);

    expect(
      await writeParentNote(INPUT, { textRouter, markInvalid }),
    ).toBeUndefined();
  });

  it("falls back on an answer that is not the schema, and marks the call invalid", async () => {
    const { textRouter, markInvalid } = setup(async () =>
      answer({ raw: { en: "only one locale" } }),
    );

    expect(
      await writeParentNote(INPUT, { textRouter, markInvalid }),
    ).toBeUndefined();
    expect(markInvalid).toHaveBeenCalledWith(["call-1"]);
  });

  it("rejects a note without the placeholder before any name is available", async () => {
    const { textRouter, markInvalid } = setup(async () =>
      answer({ raw: note({ en: "What a lovely week of learning!" }) }),
    );

    expect(
      await writeParentNote(INPUT, { textRouter, markInvalid }),
    ).toBeUndefined();
    expect(markInvalid).toHaveBeenCalledWith(["call-1"]);
  });

  it("falls back when the provider is down", async () => {
    const { textRouter, markInvalid } = setup(async () => {
      throw Object.assign(new Error("upstream"), { status: 503 });
    });

    expect(
      await writeParentNote(INPUT, { textRouter, markInvalid }),
    ).toBeUndefined();
  });

  it("falls back when no provider is configured or every cap is spent", async () => {
    const textRouter = {
      text: vi.fn(async () => {
        throw new ApiError(429, "RATE_LIMITED", "cap spent");
      }),
    };

    expect(await writeParentNote(INPUT, { textRouter })).toBeUndefined();
  });
});

describe("fillName", () => {
  it("puts the first name where the placeholder was, in both locales", () => {
    expect(fillName(note(), "Ava")).toEqual({
      en: "Ava learned on 4 days and finished 3 lessons. Lovely work!",
      bn: "Ava এই সপ্তাহে ৪ দিন শিখেছে আর ৩টি পাঠ শেষ করেছে। দারুণ!",
    });
  });

  it("inserts a name holding `$&` literally, not as a replacement pattern", () => {
    expect(fillName(note(), "A$&B")?.en.startsWith("A$&B learned")).toBe(true);
  });

  it("returns nothing unless each locale holds the placeholder exactly once", () => {
    expect(fillName(note({ en: "No name here." }), "Ava")).toBeUndefined();
  });
});

describe("readStoredAiNote", () => {
  it("reads a stored note and treats anything else as none", () => {
    const stored = {
      ...note(),
      provider: "gemini",
      model: "gemini-test",
      promptVersion: "parentNote.v1",
    };

    expect(readStoredAiNote(stored)).toEqual(stored);
    expect(readStoredAiNote(null)).toBeUndefined();
    expect(readStoredAiNote({ en: "x" })).toBeUndefined();
  });
});
