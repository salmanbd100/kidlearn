# 46 — AI Generation v2: Class 1–5 Prompts, Explainer Cards, Quiz Pools with Hints, MCP Tools

> **Estimated effort:** 8–10 hours, in two phases that each ship as their own pull request (see
> Step-by-Step Plan): A — prompts, versions, explainer and quiz-pool generation in Door 1 (5–6 h);
> B — explainer illustrations and narration, MCP tools and authoring guide (3–4 h).
> **Depends on:** 44 Phase A (`ExplainerSchema`, `Lesson.explainer`), 45 Phases A–B (router, task
> names, `promptVersion` on `AIProviderCall`), **48 Phase A** (the quiz payload's `difficulty` and
> `hints`, and the pool constants — the generator writes what that phase defines). 42 Phase A for
> the class labels.
> **Requirement IDs:** FR-AI-01, FR-AI-02, FR-AI-03, FR-AI-04, FR-AI-05, FR-AI-09, FR-AI-10,
> FR-AI-13 (prompt versions), FR-AI-16, FR-CURR-01, FR-LSN-02, FR-QUIZ-09, FR-QUIZ-10 (tags only),
> FR-I18N-01, NFR-SAFE-08.
> **Source:** the v2.0 replan of 2026-12-16; `ai-integration-guide.md` §5.4–§5.8, §6, §7.5 describe
> the target this file builds.
> **Status tracking:** update [`00-progress-tracker.md`](./00-progress-tracker.md) when starting/finishing

## Goal

Teach both AI doors to write the v2 lesson:

- **Prompts for Class 1–5 on the NCTB curriculum**, one rule book shared by every provider and by
  the MCP authoring guide, with a **version id** recorded on every job and call.
- **Explainer cards** (file 44's payload): 3–6 cards with text, diagram specs or illustration
  prompts, written in one pass, both languages together.
- **Quiz pools**, not quizzes: questions spread across `easy`/`medium`/`hard` with 1–2 hints each,
  sized by class (file 48), so the server can serve each child a mix.
- **Card illustrations and narration** through the existing image and TTS batches.
- **MCP tools** that accept and explain the same shapes, so Door 2 stays in lockstep with Door 1.

Nothing here reaches a child without the human gate (FR-AI-07); nothing is generated at play time
(FR-AI-16).

## Context & Current State

### Generation today — checked

| Piece | File | State |
| --- | --- | --- |
| System prompt | `prompts/lesson.ts:6–19` `KIDLEARN_SYSTEM_PROMPT` | "aged 3 to 6 … READ ALOUD to a child who cannot yet read"; file 42 changes only the audience wording |
| Lesson body | `prompts/lesson.ts` `buildLessonUserPrompt`; `schemas/lesson.ts` `bodyShape` | `title`, `learningObjectives`, `introScript`, `narrationScript` ("source text for the lesson video's narration") |
| Lesson questions | `generators/lesson.ts:103` `planQuestionFormats(LESSON_QUESTION_COUNT)`; `prompts/lesson.ts` `buildLessonQuestionUserPrompt` | one call per question (Gemini workaround, `generate-questions.ts`) |
| Quiz for a lesson | `generators/quiz.ts`, `schemas/quiz.ts` (`QUIZ_COUNT_BOUNDS`, `MIN_DISTINCT_FORMATS = 3`) | |
| Story | `prompts/story.ts`, `schemas/story.ts` | |
| Prepare/persist split | `generators/*.ts` `prepare*` / `persist*` / `generate*` (file 41 Req. 2) | shared by Door 1 and MCP |
| Narration | `generators/narration.ts` `NARRATION_TABLES = ["LessonTranslation", "StoryPageTranslation", "QuizQuestionTranslation"]`; `NARRATION_ENTITIES = ["lesson","story","quiz"]` (`packages/types/src/api/admin-ai.ts:20`) | targets are table rows; no JSON-path target |
| Illustration | `generators/illustration.ts` `GenerateIllustrationsInput { storyId }` | stories only |
| Placeholder blocker | `review/blockers.ts` `readPlaceholderQuestions` | quiz questions only |
| MCP | `modules/mcp/tools/curriculum.ts` (`get_authoring_guide`, `list_curriculum`, `get_lesson`, `list_characters`, `get_quiz_format_schema`), `tools/drafts.ts` (`submit_*`, `get_draft_status`, `list_my_drafts`), `tools/media.ts` (`request_narration`, `request_illustrations`); `prompts/mcp.ts` builds the guide and descriptions from the same constants | |
| Prompt versions | none | the resolved prompts are saved on `input` (`systemPrompt`, `userPrompt`, `questionPrompts`) |

## Decisions

| # | Decision | Why | Rejected alternative |
| --- | --- | --- | --- |
| D1 | A lesson job makes three routed steps: **body** (task `lesson`), **explainer** (task `explainer`), **questions** (task `quiz`, hints and difficulty in the same output) — one job, one `runGenerationJob`, one persist transaction | Matches the routing table (guide §5.3) and keeps one draft per lesson; each step's retry stays on its own provider | One giant call — the quiz union breaks Gemini (`generate-questions.ts`); separate jobs — a reviewer would approve half a lesson |
| D2 | Hints are written **with** their question, not in a second pass | A hint must fit its own question; one call is cheaper. The `hints` task stays in the router for a future backfill tool | A hints-only pass per question — doubles the calls |
| D3 | Per-class rules (sentence length, vocabulary, number range, card count, words per card) live in one shared constant, `prompts/class-rules.ts`, read by the system prompt, the user prompts, the MCP guide and the eval checks (file 47) | One rule book (guide §7.5); a rule changed in one place changes everywhere | Rules inline in each prompt — they drift |
| D4 | Every prompt module exports `*_PROMPT_VERSION` (`"lesson.v1"` …); `prompts/versions.test.ts` hashes each rendered prompt for a fixed input against a committed snapshot and fails when the text changed but the version did not | Guide §5.5 — forgetting to bump is the likeliest mistake | Hash the source file — reformatting would bump versions |
| D5 | The explainer step's output carries `illustrationPrompt` per image card; it is **not** part of `ExplainerSchema` — it is kept in the job's `rawOutput.parsed` (as story pages keep theirs in a column) and the card's `image` starts on a placeholder URL | The child payload must not carry prompt text; the illustration batch reads the parsed output as `readParsedLesson` already does | Add `illustrationPrompt` to the payload — leaks authoring data to the child API |
| D6 | Card narration is generated as one narration target per card per locale, keyed `{ lessonId, cardId, locale }` in a new narration target kind `LessonExplainerCard` that writes into the payload on approval | Narration targets are rows today; cards are JSON | A `LessonExplainerCardTranslation` table — undoes file 44's single-payload decision |
| D7 | `narrationScript` leaves the lesson body schema | Its only consumer was the video's narration | Keep it as "explainer source" — the cards are the source now |

## Detailed Requirements

### Requirement 1 — The rule book and prompt versions (Phase A)

- `prompts/class-rules.ts`: `CLASS_RULES: Record<GradeLevel, { readingLevel: string;
  maxSentenceWords: number; numberRange: string; cardCount: [number, number]; cardMaxWords: number;
  examples: string }>` — Class 1 ≈ 8-word sentences, numbers to 20 (NCTB Class 1 maths); Class 2 to
  100; Class 3 to 1,000 … Fill the values from the NCTB textbooks' scope and record the edition in a
  comment. `cardMaxWords` never exceeds `EXPLAINER_BODY_MAX_WORDS` (60).
- `KIDLEARN_SYSTEM_PROMPT` rewritten to the guide's §5.4 rule list: audience (Class 1–5, NCTB, read
  first and heard on demand), class fit (from `CLASS_RULES`), NCTB alignment (the textbook's terms
  and method), accuracy ("when unsure, leave it out"), safety, local-not-foreign, bilingual
  (চলিত Bangla; a Bangla subject lesson teaches in Bangla, an English one teaches English —
  FR-I18N-01), and "output only through the schema", phrased per door (§7.5).
- Version ids: `SYSTEM_PROMPT_VERSION`, `LESSON_PROMPT_VERSION`, `EXPLAINER_PROMPT_VERSION`,
  `QUIZ_PROMPT_VERSION`, `STORY_PROMPT_VERSION`, all starting at `v1`. The job's `promptVersion` is
  the composite (e.g. `system.v1+lesson.v1+explainer.v1+quiz.v1`); each `AIProviderCall` records its
  own step's version. Migration: `AIGenerationJob.promptVersion String?` (`database-design.md`
  already lists it).
- `prompts/versions.test.ts` (D4).

### Requirement 2 — Lesson body and explainer (Phase A)

- `schemas/lesson.ts`: `bodyShape` drops `narrationScript` (D7); `title`, `learningObjectives`,
  `introScript` stay. `buildLessonGenerationOutputSchema` becomes `{ ...body, explainer, quizQuestions }`.
- New `schemas/explainer.ts`: `buildExplainerGenerationSchema(languages, grade)` — file 44's card
  shape with `illustrationPrompt` (English, required for image layouts) added to each card, card
  count bounded by `CLASS_RULES[grade].cardCount`, every image URL a placeholder; the persist step
  strips `illustrationPrompt` and parses the result with `ExplainerSchema` (defence in depth, as
  `safeParseQuizQuestion` does for questions). The explainer is generated for **both** locales
  (`LocalizedTextSchema` requires `en` and `bn`); a lesson request whose `languages` omits one is
  refused with 400 — check `GenerateLessonSchema` and say so in its OpenAPI description.
- New `prompts/explainer.ts` `buildExplainerUserPrompt`: brief + the generated body's objectives +
  `CLASS_RULES`; asks for a diagram where the concept is numeric or structural (number line for
  counting on, ten-frame for numbers to 20, fraction bar, labelled image for parts of a thing, bar
  chart for simple data), an image otherwise, a worked `example` card for maths, and a key term per
  card where the chapter has one.
- `generators/lesson.ts`: three routed steps (D1). The explainer step receives the body's
  objectives; the questions step receives the explainer's card text so questions test what the
  cards taught. `persistLesson` writes `Lesson.explainer` (placeholders intact) and the quiz pool.
- `withPlaceholderAssets` already rewrites any invented URL onto the placeholder host; extend its
  walk to the explainer payload (it is key-based on `url`, so check, do not assume).
- `review/blockers.ts`: add `readPlaceholderExplainer` — a lesson whose explainer still holds a
  placeholder image or narration URL blocks approval, like `readPlaceholderQuestions`.

### Requirement 3 — Quiz pools with difficulty and hints (Phase A)

- The question schema is `QUIZ_QUESTION_SCHEMAS[format]` as extended by file 48 Phase A
  (`difficulty` required in the generation schema even though optional in storage; `hints` 1–2).
- `planQuestionFormats(count)` becomes `planQuestionPool(grade)`: the pool size and per-tier counts
  come from file 48's constants (`QUIZ_POOL_BY_CLASS`, ≥ 2 per tier), formats rotate as today and
  are spread across tiers so no tier is a single format.
- `prompts/quiz.ts` / `buildLessonQuestionUserPrompt`: states the question's target tier with the
  class's meaning of easy/medium/hard (from `CLASS_RULES`), and the hint rules: nudges toward the
  method, never contains the answer text, never names the correct option id, ≤ 20 words, both
  locales.
- A deterministic post-parse check in the generator (not the model): a hint whose text contains the
  correct option's text in either locale fails validation and is retried with that issue — the same
  feedback loop (`buildRetryFeedback`). Share the check with file 47's eval `score.ts`.
- `generators/quiz.ts` (quiz for an existing lesson) uses the same pool plan; `GenerateQuizSchema`
  `count` (file 43's 5–8) is replaced by the pool from the lesson's class, or kept as an override
  bounded by file 48's pool bounds. OpenAPI request schema and description updated; route tests via
  `assertContract`.
- `generate-questions.ts` stays one call per question on Gemini (guide §5.6). Whether the OpenAI
  fallback takes the whole pool in one call is decided from an eval run (file 47) and recorded here
  under "Decisions taken during implementation".

### Requirement 4 — Story prompts (Phase A)

`prompts/story.ts`, `schemas/story.ts`: class-fit text from `CLASS_RULES`; `STORY_PROMPT_VERSION`.
Page count bounds unchanged unless the owner asks.

### Requirement 5 — Explainer illustrations and narration (Phase B)

- `generators/illustration.ts`: `GenerateIllustrationsInput` becomes a union
  `{ storyId } | { lessonId }`. For a lesson, read `illustrationPrompt` per image card from the
  lesson job's `rawOutput.parsed` (D5), build the prompt with `illustration-prompt.ts` (file 45) and
  the **instructional** style from `design.md` §9 (one clear subject, plain background, labels
  never drawn into the image — `labelled-image` diagrams carry their labels as data), and write
  one image job per card through the router (task `image`). Approval (`review/attach.ts`) writes the
  asset URL into `Lesson.explainer.cards[i].image.url` by card id; a new `targetTable`
  `"LessonExplainerCard"` with `targetId = lessonId` and the card id in the job input.
- `generators/narration.ts`: `NARRATION_TABLES` gains `"LessonExplainerCard"` (D6); a lesson
  narration batch voices the intro **and** every card's `body` per locale. Approval writes
  `cards[i].narration[locale].audio`. Word timings: check whether the Cloud TTS adapter can return
  timepoints (SSML marks) at implementation time; if so, store `timings` built from them, otherwise
  omit them and the card shows narration without highlighting (file 44 handles both).
- `packages/types/src/api/admin-ai.ts`: illustration request body accepts `lessonId`;
  `AiJobAssetSchema.targetTable` documents the new value. OpenAPI paths and examples updated; route
  tests via `assertContract`.
- `*.db.test.ts`: approving an image and a narration job writes into the right card of the payload
  and nothing else (JSON write by card id — a stub cannot prove the payload update).

### Requirement 6 — MCP tools and authoring guide (Phase B)

- `prompts/mcp.ts`: the authoring guide is rebuilt from `KIDLEARN_SYSTEM_PROMPT`, `CLASS_RULES`, the
  explainer rules and the pool rules; descriptions interpolate the constants (no literal counts).
  `prompts/mcp.test.ts` snapshots update. The guide states the pool shape: how many questions per
  tier for each class, 1–2 hints each, hint rules.
- `tools/drafts.ts` `submit_lesson_draft`: input gains `explainer` (the generation shape with
  `illustrationPrompt`, so the server can illustrate it later) and the question pool with
  `difficulty`/`hints`; parsed by the same schemas as Door 1. `submit_quiz_questions` accepts a pool
  within file 48's bounds and checks the per-tier minimum. Error text from `buildRetryFeedback`.
- `tools/curriculum.ts`: `get_quiz_format_schema` returns the extended question shape and an
  example with `difficulty` and `hints`; new read tool **`get_explainer_schema`** returns the card
  and diagram JSON Schema with one valid example per diagram kind; `get_lesson` returns the
  explainer's card titles. `list_curriculum` shows NCTB subjects and class ranges (file 42).
- `tools/media.ts` `request_illustrations` accepts `lessonId` for a lesson draft the caller's own MCP
  job created and that is still `awaiting_review` (file 41 I5's rule, extended); `request_narration`
  covers explainer cards (I14's rule unchanged).
- `mcp.routes.test.ts` / `mcp.routes.db.test.ts`: `tools/list` contains `get_explainer_schema`; a
  valid lesson submission with explainer and pool creates the job and rows; a hint containing the
  answer is refused with path-level issues; `data-boundary.db.test.ts` still passes.
- The admin guide's "Use your own AI assistant" copy (`site.json`, `OwnAssistant.tsx`) mentions
  explainer cards and the pool; en + bn.

## Step-by-Step Plan

### Phase A — Door 1 (5–6 h, PR 1)

1. Branch from `dev`. `CLASS_RULES`, system prompt, versions + `versions.test.ts` (Req. 1).
2. Explainer schema + prompt + generator step; lesson body without `narrationScript` (Req. 2).
3. Pool plan, hint rules, hint-contains-answer check (Req. 3). Story prompts (Req. 4).
4. Manual: generate a Class 1 Bangla, a Class 2 maths and a Class 3 science lesson against each
   configured provider; read the drafts in the AI Queue; record the job ids on the PR.

### Phase B — Media and MCP (3–4 h, PR 2)

5. Lesson illustration and narration targets with the db test (Req. 5).
6. MCP tools and guide (Req. 6). Manual: from Claude Code, `get_explainer_schema`, submit a lesson
   with a broken diagram and watch the client fix it, request illustrations, approve.

## Acceptance Criteria

- [ ] `pnpm verify` green and `gates` green on both PRs; both target `dev`.
- [ ] Every prompt module exports a version; `versions.test.ts` fails on a text change without a
      bump; jobs record `promptVersion`, and each `AIProviderCall` its step's version.
- [ ] A generated lesson draft has a valid `Lesson.explainer` (3–6 cards within the class's range,
      both locales) and a quiz pool meeting file 48's per-class size and per-tier minimum, every
      question with `difficulty` and 1–2 hints.
- [ ] A hint containing the answer text never persists (retried, then failed).
- [ ] Approval is blocked while an explainer placeholder remains; approving image and narration jobs
      fills the right cards.
- [ ] MCP: `get_explainer_schema` exists; `submit_lesson_draft` and `submit_quiz_questions` accept
      the new shapes and reject invalid ones with path-level issues; no tool can publish.
- [ ] No prompt carries child or parent data (`data-boundary.db.test.ts`; NFR-SAFE-08).
- [ ] OpenAPI covers every changed request body; contract tests pass.

## Testing

- **Unit:** `CLASS_RULES` completeness; prompt builders per class; versions snapshot; pool planner
  (sizes, tier spread, format rotation); hint-answer check; explainer generation schema →
  `ExplainerSchema` after stripping.
- **Generator suites:** existing `generators/*.test.ts` updated for three steps, with the router
  faked (file 45's seam).
- **`*.db.test.ts`:** payload writes on approval (Req. 5); MCP submissions (Req. 6).
- **Contract:** generate routes, illustration request with `lessonId`.
- **Evals:** none here — file 47 builds the harness; this file's manual runs are the baseline.

## Out of Scope

- The review judge, moderation and evals (file 47).
- Serving a mix from the pool, hint UI, coins (file 48).
- A hints-only backfill tool for existing quizzes (D2).
- Live generation of anything a child sees (FR-AI-16).

## Open Questions for Review

1. `CLASS_RULES` values — the owner (or a Class 1–3 teacher) should review the table before Phase A
   merges.
