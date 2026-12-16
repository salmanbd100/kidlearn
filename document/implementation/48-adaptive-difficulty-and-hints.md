# 48 — Adaptive Difficulty and Hints: Quiz Pools, Server-Picked Mix, Hint Coins

> **Estimated effort:** 7–8 hours, in two phases that each ship as their own pull request (see
> Step-by-Step Plan): A — payload fields, pool and serve constants, server-side mix selection and
> scoring over the served set (4 h); B — hints in the quiz engine, the coin rule, the editor (3–4 h).
> **Depends on:** 43 Phase B (quiz length 5–8, `ReadAloudButton`). **Phase A is a prerequisite of
> file 46** (the generator writes the fields and pool sizes Phase A defines), so Phase A lands before
> 46 even though this file is numbered after it. Phase B depends on Phase A only.
> **Requirement IDs:** FR-QUIZ-09, FR-QUIZ-10, FR-LSN-04, FR-QUIZ-06, FR-QUIZ-07, FR-QUIZ-08,
> FR-GAM-02, FR-AI-16, NFR-SCALE-02.
> **Source:** the v2.0 replan of 2026-12-16; `ai-integration-guide.md §5.6` ("a generated quiz is a
> pool … larger than the 5–8 questions a child is served; the pool size is spec 48's to fix").
> **Status tracking:** update [`00-progress-tracker.md`](./00-progress-tracker.md) when starting/finishing

## Goal

- Every quiz question carries a **difficulty** (`easy`/`medium`/`hard`) and up to two **hints**, in
  its payload, approved with the quiz. Nothing is generated while a child plays (FR-AI-16).
- A lesson's quiz is a **pool** larger than what one child sees. When a child opens a lesson the
  **server** picks 5–8 questions from the pool by fixed rules over the child's recent accuracy in
  that subject — more easy after low accuracy, more hard after high (FR-QUIZ-10). No model runs.
- The score is out of the questions **served**, and only served questions can be answered.
- After a wrong attempt the child can open a hint; using one lowers that question's coins but never
  blocks progress (FR-QUIZ-09), by an exact rule defined here.

## Context & Current State

### Serving and scoring today — checked

| Step | File | Behaviour |
| --- | --- | --- |
| Lesson detail | `apps/server/src/modules/content/content.service.ts:389,470–502` | serves **every** question of the published quiz, ordered by `sortOrder`; a corrupt one is omitted and logged |
| Submission | `modules/progress/lesson-progress.service.ts:228–288` `recordQuizResponses` | rejects a `questionId` not in the quiz; `score = round(100 × correct / quiz.questions.length)` |
| Grading | `:324–345` `gradeResponse` | `isCorrect` = right **first time** (`attempts === 1`); "a quiz has no fail state", reports and badges read this |
| Rate limit | `:294` `QUIZ_RESPONSES_PER_MINUTE = 30` | "a quiz holds at most ten" |
| Submit shape | `packages/types/src/domain/progress.ts:94–125` `QuizResponseRecordSchema` (`attempts` 1–50, the one self-report), `QuizResponsesSubmitSchema` (1–10 responses) | |
| Coins | `modules/rewards/reward.service.ts:19–28,84–89` | `coinsPerCorrectAnswer: 2` × `correctCount`, once per lesson (`sourceType: "quiz_correct_answers"`, `sourceId: lessonId`) |
| Quiz outcome for rewards | `reward.service.ts:334–375` `readQuizOutcome` | latest response per question across the whole quiz |
| Web session | `apps/web/features/quiz/use-quiz-session.ts` | counts `attempts`, `isFirstAttemptCorrect` |
| Editor | `apps/web/features/admin/editors/QuizQuestionEditor.tsx`, `quiz-draft.ts` | no difficulty, no hints |
| Payload | `packages/types/src/quiz/schemas.ts` | strict objects at `SCHEMA_VERSION` 1 |

So today a hint would be shown only after a wrong attempt — and a question answered after a wrong
attempt already pays **0** coins. "Using a hint lowers the coins" therefore needs a coin for an
unaided second attempt to exist first (D5).

## Decisions

| # | Decision | Why | Rejected alternative |
| --- | --- | --- | --- |
| D1 | `difficulty` and `hints` are **payload** fields, optional within `SCHEMA_VERSION` 1; a missing `difficulty` reads as `medium`, missing `hints` as none. **No column** | Selection reads one quiz's ≤ 12 rows, already loaded for serving; an index buys nothing. The `primitives.ts` rule allows an optional field within a version, so no `SCHEMA_VERSION` bump (which would move every activity and quiz literal) | An indexed `QuizQuestion.difficulty` column — a second source of truth for a field the reviewer approves inside the payload; a v2 payload with a migration default — `database-design.md` currently says this; change it to D1 in this PR |
| D2 | Pool and serve sizes per class (table below); authored bounds 5–12, at least 2 per tier for a pool larger than its serve size | Guide §5.6's starting point (≈ 8/9/10–12); ≥ 3 spare questions per serve gives the mix room to move | One size for all classes — Class 1 attention spans are shorter |
| D3 | The served set is **persisted** per child and quiz (`QuizServing`), chosen when the lesson is opened, reused on reload, replaced after a submission | The submit must know what was served to score it and to reject unserved ids; recomputing later would see newer accuracy | Recompute deterministically at submit — accuracy moves between open and submit; trust the client's list — a client could serve itself the easy ones |
| D4 | Mix rules are fixed bands over first-attempt accuracy on the child's last 20 responses in the lesson's subject (min 6, else the default band) | FR-QUIZ-10 "fixed rules"; first-attempt accuracy is the existing `isCorrect`, so reports, badges and the mix read the same fact | Per-question IRT or a model — FR-AI-16 and the replan rule out anything a reviewer cannot read |
| D5 | Coins per question: **2** right first time (unchanged); **1** right on the second attempt **without** opening a hint; **0** otherwise (a hint opened, or three or more attempts). `isCorrect` keeps meaning "right first time" | FR-QUIZ-09 "lowers the coins" needs a non-zero unaided retry to lower from; giving 0 to a third blind guess means a hint is never worse than guessing | Keep today's rule — hints would be "free" and the FR unmet; pay coins per hint level — more rules than the screen can explain to a 6-year-old |
| D6 | `hintsUsed` (0–2) is a client self-report beside `attempts` | Only the client sees the tap; under-reporting gains at most one coin per question, the same trust `attempts` already has | Server-side hint endpoint — a network call per hint tap on a child's tablet |

### Sizes (D2) — `packages/types/src/quiz/pool.ts`

| Class | Pool generated (file 46) | Served (FR-LSN-04) | Per-tier minimum in the pool |
| --- | --- | --- | --- |
| CLASS_1 | 8 | 5 | 2 |
| CLASS_2 | 9 | 6 | 2 |
| CLASS_3 | 10 | 6 | 2 |
| CLASS_4 | 12 | 7 | 3 |
| CLASS_5 | 12 | 8 | 3 |

A lesson tagged to several classes uses the **lowest** class's sizes. A hand-authored quiz may hold
5–12 questions; if it holds no more than the serve size, the child gets all of it.

### Mix bands (D4) — share of the served questions

| Recent first-attempt accuracy | easy | medium | hard |
| --- | --- | --- | --- |
| fewer than 6 responses (default) | 30 % | 50 % | 20 % |
| below 60 % | 50 % | 40 % | 10 % |
| 60–85 % | 30 % | 50 % | 20 % |
| above 85 % | 10 % | 40 % | 50 % |

Counts are rounded with the largest-remainder method; a tier short of questions borrows from the
neighbouring tier (medium first). Within a tier, selection is a seeded shuffle
(`seed = hash(childId, quizId, serving createdAt)`) so tests are deterministic. Served order is
easy → medium → hard, then by `sortOrder`.

## Detailed Requirements

### Requirement 1 — Payload and constants (Phase A)

- `quiz/schemas.ts`: every format gains `difficulty: QuizDifficultySchema.optional()` and
  `hints: z.array(LocalizedTextSchema).min(1).max(2).optional()`; hint text ≤ 140 characters per
  locale. A refinement on each format: a hint must not contain the correct option's text in either
  locale (the same check file 46 runs on generation; export it from `refinements.ts`).
- `quiz/pool.ts`: `QUIZ_DIFFICULTIES`, `QUIZ_POOL_BY_CLASS`, `QUIZ_SERVED_BY_CLASS`,
  `QUIZ_TIER_MINIMUM_BY_CLASS`, `QUIZ_POOL_BOUNDS = { min: 5, max: 12 }`, `MIX_BANDS`, and a pure
  `planServedMix({ pool, accuracy, responses, grade, seed })` returning question ids.
- `QUIZ_QUESTION_BOUNDS` / `QUIZ_COUNT_BOUNDS` (server `schemas/lesson.ts`, `schemas/quiz.ts`,
  file 43 set them to 5–8) become the pool bounds 5–12; `packages/types/src/api/admin-ai.ts`'s
  `count` likewise; MCP descriptions interpolate.
- `QuizResponsesSubmitSchema.responses.max(10)` and `QUIZ_RESPONSES_PER_MINUTE` stay — a served quiz
  is at most 8.
- `schemas.test.ts`: old payloads without the fields parse; `difficulty` outside the enum, three
  hints, or a hint containing the answer fail; `planServedMix` table-driven over every band, short
  tiers, small pools and the lowest-class rule.

### Requirement 2 — `QuizServing` and serving (Phase A)

```prisma
model QuizServing {
  id          String       @id @default(uuid())
  childId     String
  child       ChildProfile @relation(fields: [childId], references: [id], onDelete: Cascade)
  quizId      String
  quiz        Quiz         @relation(fields: [quizId], references: [id], onDelete: Cascade)
  questionIds String[]
  band        String       // "default" | "low" | "mid" | "high" — recorded for analysis, not shown
  createdAt   DateTime     @default(now())

  @@unique([childId, quizId])
}
```

- RLS line in the migration. Cascade on child delete (FR-PROF-06).
- `content.service.ts` lesson detail, for a **child** request: find or create the serving (one
  Serializable upsert on `(childId, quizId)`), computing accuracy from the child's last 20
  `QuizResponse`s whose question's lesson is in the same subject (`isCorrect`), then return only the
  served questions in served order. A serving whose ids no longer all exist or are no longer
  published is replaced.
- The admin lesson preview (`admin-lesson-preview.middleware.ts`) serves the **whole pool** with no
  serving row, so reviewers see every question.
- `LessonQuizSchema` (`packages/types/src/api/content.ts`) is unchanged in shape; its doc comment
  says the list is the served set. The question payloads now include `difficulty` and `hints`; the
  child sees hint text only after a wrong attempt (Req. 4) — sending it with the question is fine,
  it is approved content.
- OpenAPI `paths/content.ts`: describe the served set and that a reload returns the same questions
  until the quiz is submitted. Lesson-detail tests through `assertContract`.

### Requirement 3 — Scoring over the served set (Phase A)

- `recordQuizResponses`: load the child's serving; a `questionId` outside it → `400
  VALIDATION_FAILED` (as a foreign id is today); `totalQuestions = serving.questionIds.length`;
  after the transaction that records the responses, delete the serving so a replay gets a fresh mix.
  No serving (an old client, or a quiz opened before this deploy) → fall back to today's whole-quiz
  scoring and log it.
- `readQuizOutcome` (rewards) is unchanged: it reads the latest response per answered question, and
  only served questions can be answered. Coins stay once per lesson (`sourceId: lessonId`).
- `*.db.test.ts` (`content.service.db.test.ts`, `lesson-progress` route db test): a Class 1 child
  with 30 % recent accuracy gets an easy-heavy set of 5 from a pool of 8; a reload returns the same
  ids; an unserved id is refused; the score is out of 5; after submission the next open creates a
  new serving; deleting the child removes servings. The serving upsert and the subject-scoped
  accuracy query are exactly what a stub cannot prove.

### Requirement 4 — Hints in the quiz engine (Phase B)

- `features/quiz/QuizEngine.tsx` and the per-format components: after a wrong attempt on a question
  with hints, show a **Hint** control (lightbulb, 48px floor from file 43). Tapping reveals hint 1;
  a second tap (when present) reveals hint 2. Each hint has a `ReadAloudButton` when the question
  has hint audio (none yet — the control hides itself). The child can keep answering at any time;
  nothing is gated on the hint.
- `use-quiz-session.ts` tracks `hintsUsed` per question (0–2) and sends it with `attempts`.
- i18n `lesson.json` (en + bn): `quiz.hint`, `quiz.hintMore`, `quiz.hintLabel`.
- RTL: no hint control before a wrong attempt; reveal order; `hintsUsed` in the submitted body.

### Requirement 5 — The coin rule (Phase B)

- `QuizResponseRecordSchema` gains `hintsUsed: z.number().int().min(0).max(2).default(0)` (D6);
  `QuizResponse.hintsUsed Int @default(0)` migration; the server clamps it to the number of hints
  the question has.
- `REWARD_RULES` gains `coinsForUnaidedSecondAttempt: 1`. The coin grant for a lesson becomes the
  sum over the latest response per served question of: 2 if `isCorrect`; 1 if `attempts === 2`,
  `hintsUsed === 0` and the stored answer evaluates correct (`evaluateAnswer`); else 0 (D5).
  `readQuizOutcome` returns `coins` alongside `correctCount`; the `sourceType`/idempotency key is
  unchanged. `isCorrect`, reports and badges are untouched.
- `QuizScoreSchema` (the submit response) adds nothing the screen needs; check the score screen's
  coin total comes from the reward response, not from `correctCount × 2` on the client — if it is
  computed client-side, move it to the server value.
- `reward.service.test.ts` for the arithmetic; a `reward.service.db.test.ts` case for a lesson with
  one first-try, one unaided second-try and one hinted question → 3 coins, paid once.
- OpenAPI `paths/progress.ts`: `hintsUsed` documented; `assertContract` on the submit route.

### Requirement 6 — Editor and review (Phase B)

- `QuizQuestionEditor.tsx` / `quiz-draft.ts`: a difficulty select (default `medium`) and up to two
  hint fields per locale (via `LocaleTabs`), with the hint-contains-answer issue mapped from Zod.
- The quiz screen in the CMS shows the pool's tier counts against `QUIZ_TIER_MINIMUM_BY_CLASS` and
  the serve size; below the minimum is a warning, not a publish blocker (hand-authored quizzes).
- `AiJobDetailScreen.tsx` shows each question's tier and hints (file 47's reviewer checks "hints
  help without giving the answer away, difficulty tags are honest").

## Step-by-Step Plan

### Phase A — Pool and mix (4 h, PR 1 — before file 46)

1. Branch from `dev`. Payload fields and `pool.ts`, TDD (Req. 1).
2. `QuizServing` migration; serving in lesson detail; scoring over the served set; db tests
   (Req. 2–3). OpenAPI in the same commit.
3. Manual: seed a pool of 8 with tiers on a dev lesson; open as a Class 1 child with no history
   (default band), answer badly across two lessons, open again and see an easy-heavy set.

### Phase B — Hints and coins (3–4 h, PR 2)

4. `hintsUsed` in the submit schema, column, coin rule with db test (Req. 5).
5. Hint UI and session tracking (Req. 4). Editor and review display (Req. 6).
6. Manual: one first-try, one second-try, one hinted answer → 3 coins on the reward screen.

## Acceptance Criteria

- [ ] `pnpm verify` green and `gates` green on both PRs; both target `dev`.
- [ ] Existing quiz payloads parse unchanged; new ones carry `difficulty` and up to two hints; a hint
      containing the answer is rejected on write.
- [ ] A child is served the class's serve size from a larger pool, by the band their recent subject
      accuracy puts them in; a reload serves the same set; the score is out of the served count.
- [ ] Answers to unserved questions are refused; a replay after submission gets a fresh mix.
- [ ] The admin preview shows the whole pool.
- [ ] After a wrong attempt the child can reveal up to two hints; progress is never blocked.
- [ ] Coins: 2 first try, 1 unaided second try, 0 otherwise; `isCorrect` and every report unchanged.
- [ ] The editor edits difficulty and hints; the CMS shows tier counts.
- [ ] `database-design.md` says "payload, optional within v1, no column" for difficulty and hints, and
      lists `QuizServing` and `QuizResponse.hintsUsed`.

## Testing

- **Unit:** schemas; `planServedMix` bands, rounding, borrowing, seed determinism; coin arithmetic.
- **`*.db.test.ts`:** serving upsert and reuse; subject-scoped accuracy; unserved-id refusal; score
  denominator; serving deleted after submit and on child delete; coins paid once.
- **Route + contract:** lesson detail, quiz submit with `hintsUsed`.
- **Web:** hint reveal flow, `hintsUsed` in the body, editor fields.

## Out of Scope

- Generating difficulty tags and hints (file 46).
- Any model at play time (FR-AI-16), and any per-question adaptive model.
- Showing the band to parents (a future dashboard item).
- Mobile (M19–M20 track hints and difficulty separately).

## Open Questions for Review

1. Coin rule D5 (2 / 1 / 0) — accept, or prefer 3 / 2 / 1 so a hinted answer still earns something?
2. Should the band be shown to parents as "practising easier questions this week"?
