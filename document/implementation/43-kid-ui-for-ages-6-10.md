# 43 — Kid UI for Ages 6–10: Sizes, Read-Aloud Preference and Optional Audio

> **Estimated effort:** 6–7 hours, in two phases (see Step-by-Step Plan): Phase A tokens and sizes
> (2–3 h), Phase B read-aloud preference, optional payload audio and quiz length (4 h).
> **Depends on:** 42 Phase A (the `CLASS_*` enum — the read-aloud default is derived from the class).
> **Requirement IDs:** FR-PROF-08, FR-PROF-05, FR-LSN-01, FR-LSN-04, FR-QUIZ-05, FR-STORY-02,
> FR-ACT-06 (payload rules), NFR-A11Y-01. Design source: `design.md` §0 (kid aesthetic), §3.2
> (type floor), §7 (touch targets, read-aloud control) — each already carries a "Target (spec 43)"
> note that this file makes true and then removes.
> **Source:** the v2.0 replan of 2026-12-16 — "read first, hear on demand" for readers aged 6–10.
> **Status tracking:** update [`00-progress-tracker.md`](./00-progress-tracker.md) when starting/finishing

## Goal

The Student Portal was sized and voiced for pre-readers: 20px minimum text, 64px touch targets,
every instruction and question played automatically, every payload required to carry audio in both
languages, and the story reader turning its own pages. A Class 1–5 child reads. This file:

1. Moves the kid type floor to **18px** body and the touch-target floor to **48px**, keeping a
   child's primary actions larger — in the tokens, the primitives, **their tests** and `design.md`'s
   tables, in the same pull request, because the tests are what enforce the floor.
2. Adds a per-child **read-aloud** preference (FR-PROF-08): on by default for Class 1–2, off for
   Class 3–5, editable by the parent. When it is on, the portal behaves as today (audio plays as a
   screen, intro, question or page appears). When it is off, nothing plays by itself; every text
   still has a speaker control the child can tap.
3. Makes payload audio **optional** (`promptAudio`, `instructionAudio`) so Class 3–5 content can
   ship without narration (FR-QUIZ-05), and hides the speaker control when there is nothing to play.
4. Raises a lesson quiz from 3–5 to **5–8** questions wherever the count is bounded (FR-LSN-04).

## Context & Current State

### Sizes are enforced by tests, not by convention

| Rule | Source | Test that pins it |
| --- | --- | --- |
| `text-lg` is 20px, not Tailwind's 18px | `packages/tokens/src/index.ts:40` `typeScale.lg = { sizeRem: 1.25 }` → generated into `packages/ui/src/styles/tokens.css` | `packages/ui/src/styles/tokens.test.ts:91` ("sets text-lg to the 20px design.md §3.2 requires"); `packages/tokens/src/design.test.ts` parses `design.md`'s tables against the TypeScript |
| `size="kid"` is 64px | `packages/ui/src/primitives/button.tsx:31` `kid: "h-16 min-w-16 rounded-pill px-8 text-lg shadow-pop"` | `button.test.tsx:13` "is 64px and pill-shaped at size=kid" |
| Kid controls ≥ 64px | `apps/web/shared/components/kid/BigButton.tsx`, `IconControl.tsx` | `BigButton.test.tsx:36` (`min-h-16`, `min-w-16`), `IconControl.test.tsx:18` |
| Hand-rolled 64px | 10 non-test `h-16`/`min-h-16`/`size-16` uses under `apps/web/features` and `shared` | none — found by `rg` |

`tokens.css`'s generated regions come from `@kidlearn/tokens`; change the TypeScript, run
`pnpm --filter @kidlearn/ui tokens:generate`, never edit a region by hand (`tokens.generated.test.ts`
fails otherwise). `design.test.ts` fails if `design.md`'s tables and the TypeScript disagree, so the
table rows change in the same commit.

### Audio plays by itself everywhere

| Surface | File | Behaviour today |
| --- | --- | --- |
| Screen narration | `shared/hooks/use-screen-narration.ts`, used by `HomeScreen`, `WorldScreen`, `StoriesScreen`, `SelectProfileScreen` | plays on mount |
| Lesson intro | `features/lesson/steps/IntroStep.tsx:37–48` | plays `introAudioUrl` on mount; replay `IconControl` |
| Activity | `features/activities/ActivityEngine.tsx:86` | reads `definition.instructionAudio[locale].url` — **required** |
| Quiz | `features/quiz/QuizEngine.tsx:97` | plays `promptAudio[locale].url` per question — **required** |
| Story reader | `features/stories/reader/reader-machine.ts:4,25` | `autoAdvance: true` "the child this is for cannot read the toggle" |

### Audio is required in the payloads

- `packages/types/src/quiz/schemas.ts`: every format's `promptAudio: LocalizedAudioSchema` (lines 48, 63, 108, 126).
- `packages/types/src/activity/schemas.ts`: every type's `instructionAudio: LocalizedAudioSchema`
  (lines 59, 113, 149, 182).
- `primitives.ts` `LocalizedAudioSchema` requires both `en` and `bn`.
- `refinements.ts:91` `addAnswerOptionIssues` already accepts text **or** image; only its doc
  comment ("perceivable by a pre-reader") is stale.
- `activity/schemas.ts:31–39` `DropTargetSchema` makes `image` **required** ("a pre-reader cannot rely
  on the label alone").

Making a required field optional is allowed within `SCHEMA_VERSION` 1 (`primitives.ts` header,
NFR-SCALE-02): every stored payload stays valid, and older web bundles reading a payload without
audio is the only risk — handled by deploying server and web together (Vercel and the API ship from
the same merge).

### Quiz count bounds — every place

| Bound | File |
| --- | --- |
| `QUIZ_QUESTION_BOUNDS = { min: 3, max: 5 }` (lesson generation, MCP lesson submit) | `apps/server/src/modules/admin/ai/schemas/lesson.ts:6` |
| `LESSON_QUESTION_COUNT = 4` (questions a generated lesson asks for) | `schemas/lesson.ts:8` |
| `QUIZ_COUNT_BOUNDS = { min: 3, max: 5 }`, `MIN_DISTINCT_FORMATS = 3` | `schemas/quiz.ts:4,7` |
| `count: z.number().int().min(3).max(5).optional()` (generate-quiz request) | `packages/types/src/api/admin-ai.ts:70` |
| MCP `submit_quiz_questions` count check | `apps/server/src/modules/mcp/tools/drafts.ts:224–230` |
| MCP authoring guide / tool descriptions | `prompts/mcp.ts:66,68,74,78` (interpolate the constants) |
| Route test "400s on a count outside the 3–5 range" | `ai.routes.test.ts:497` |
| `QUIZ_RESPONSES_PER_MINUTE = 30` ("a quiz holds at most ten") | `progress/lesson-progress.service.ts:294` — still true at 8 |

File 48 later separates the **pool** a quiz holds from the **5–8** it serves; this file only moves
the authored bounds to 5–8.

## Decisions

| # | Decision | Why | Rejected alternative |
| --- | --- | --- | --- |
| D1 | Body floor 18px (`text-lg` back to Tailwind's 1.125rem); touch-target floor 48px (`min-h-12 min-w-12`) for every kid control; `BigButton` (the one primary action per screen) and quiz answer options stay ≥ 64px | WCAG 2.5.5 / Apple HIG minimum is 44–48px; children aged 6–10 have adult-like pointing accuracy for 48px but a primary action still benefits from size | Drop everything to 48 — the "Next" and answer targets are where mis-taps cost a child most |
| D2 | `readAloud Boolean` on `ChildProfile`, **non-null**, set at creation from the class (`CLASS_1`/`CLASS_2` → `true`) when the request omits it; a later class change does **not** flip it | Matches `database-design.md`; a parent who chose a value must not have it silently overwritten | Nullable "follow the class" — an invisible rule a parent cannot see in the form |
| D3 | The speaker control renders only when there is audio for the child's locale; with read-aloud **on** it also auto-plays | FR-QUIZ-05: "a question without audio still renders, with the read-aloud control hidden" | Browser speech synthesis as a fallback — Bangla voice quality varies by device and it is live machine output on the child's surface |
| D4 | Story `autoAdvance` initial value = the child's `readAloud`; the toggle stays | FR-STORY-02 — narration plays automatically only when read-aloud is on; turning pages under a child who is reading is worse than not turning them | Always off — loses the hands-free story mode Class 1 still uses |
| D5 | Drop-target `image` becomes optional, with a refinement "a target needs a label or an image" kept implicit by the required `label` | Text-only sorting (e.g. nouns vs verbs) is a Class 3 exercise | Keep the image required — blocks text-first activities |
| D6 | The migration keeps `DEFAULT true` on `readAloud`; Req. 2's "then drops the default" is overridden | `runbook.md` §3 "Safe for the previous release": the release before this one inserts `ChildProfile` without the column during a deploy and after a rollback, and a `NOT NULL` column with no default fails every "Add child". The server still always sets the value; a later contract migration drops the default | Drop it in this release — breaks the previous release |
| D7 | `useReadAloud` lives beside `ActiveChildProvider` in `features/children/active-child.tsx`, not `shared/hooks/`; `useScreenNarration` takes the value as an argument | `shared/` never imports a feature | A shared hook reaching into the feature |
| D8 | `useReadAloud` is `true` in admin previews: outside the provider (the editors) and under `ReadAloudPreview` (the lesson preview, which renders inside the `(student)` layout). Before a child is picked it is on if any profile has it on; the profile picker uses that rule directly, since a family switching back still has the previous child active | An admin checks narration in the preview; the picker speaks for whichever child is about to choose | Previews silent — an admin cannot check Step 8 there |
| D9 | `ReadAloudButton` has no "stop" label: `aria-pressed` and a stop icon show its clip is playing, and a second tap stops it and counts as the clip being over for the caller | One control, one accessible name; the intro's "Let's go" still cues after a stop | A separate `readAloud.stop` key and a second button |
| D10 | The story reader keeps its own page speaker rather than `ReadAloudButton`; the story's moral and the "activity unavailable" message use `ReadAloudButton`. Reward and score sounds (`/audio/feedback/*`) are feedback, not text read aloud, and play whatever the setting | Word highlighting and the page-turn timer depend on the reader's own speaker | Gating feedback sounds — the reward screen falls silent for Class 3–5 |
| D11 | An activity may carry `instruction` (text, both locales); a payload needs `instruction`, `instructionAudio` or both | NFR-A11Y-01 — an activity has no prompt text to fall back on, so optional audio alone would leave a Class 3+ child a bare board | Keep `instructionAudio` required — blocks text-first activities |
| D12 | A generated or submitted question with no `promptAudio`, in a quiz whose lesson includes Class 1–2, is an approval blocker in the AI queue | FR-QUIZ-05 "Question audio is expected for Class 1–2 content"; the placeholder-asset blocker no longer catches a question with no audio at all | Schema-level rule — a payload does not know its lesson's class |

## Detailed Requirements

### Requirement 1 — Tokens and sizes (Phase A)

1. `packages/tokens/src/index.ts`: `typeScale.lg.sizeRem` 1.25 → **1.125**, line-height kept or
   tuned per `design.md` §3.2; comment "kid surfaces never go below 18px (design.md §3.2)". Add a
   `touchTarget = { kidMinPx: 48, kidPrimaryPx: 64, parentMinPx: 44 } as const` export only if a test
   or the mobile tokens (M02) read it — otherwise keep the numbers in the class names.
2. `pnpm --filter @kidlearn/ui tokens:generate`; commit the regenerated `tokens.css`.
3. `design.md`: change the §3.2 type table row and the §7 touch-target lines to the new values in the
   same commit, and **delete** the "Target (spec 43)" notes (lines ~185, ~287, ~321, ~515–516) and
   the 20px/64px checklist items. `design.test.ts` must pass against the edited tables.
4. `packages/ui/src/primitives/button.tsx:31`: `kid: "min-h-12 min-w-12 rounded-pill px-6 text-lg
   shadow-pop"`; add `kidPrimary: "h-16 min-w-16 rounded-pill px-8 text-lg shadow-pop"` (or keep the
   name `kid` for the large one and add `kidCompact` — pick whichever keeps `BigButton` unchanged and
   say so in the PR).
5. Tests: `button.test.tsx` asserts the 48px floor for `kid` and 64px for the primary size;
   `tokens.test.ts:91` asserts `--text-lg: 1.125rem` with the description "18px kid floor";
   `BigButton.test.tsx` keeps 64px; `IconControl.test.tsx` asserts `min-h-12 min-w-12`.
6. Sweep the 10 hand-rolled `h-16`/`min-h-16`/`size-16` uses: an answer option or primary action
   keeps 64px; an auxiliary icon (replay, toggle, back) moves to the 48px floor via the primitive.
   Run the `responsive-design` skill's checks at 360px and 768px on home, world, lesson (each step),
   story reader.
7. Story page text and lesson text containers get a readable measure (`max-w-prose` or the §3.3
   value) — length takes over from size as the readability lever.

### Requirement 2 — Read-aloud preference (Phase B)

**Database.** `ChildProfile.readAloud Boolean` with a migration that adds the column
`NOT NULL DEFAULT true`, then `UPDATE … SET "readAloud" = false WHERE "gradeLevel" IN
('CLASS_3','CLASS_4','CLASS_5')`, then drops the default (the server sets it).

**Types** (`packages/types/src/api/children.ts`):

- `ChildProfileSchema` gains `readAloud: z.boolean()`.
- `ChildProfileCreateSchema` gains `readAloud: z.boolean().optional()`; `ChildProfileUpdateSchema`
  inherits it as optional.
- `packages/types/src/domain/children.ts`: `defaultReadAloud(grade: GradeLevelValue): boolean` —
  the one place the Class 1–2 rule lives, used by the server and by the parent form's initial value.

**Server.** `children/child-profile.service.ts` create fills `readAloud ?? defaultReadAloud(grade)`;
update writes it only when present (D2). `children.routes.test.ts` asserts the default for
`CLASS_1` and `CLASS_3`, an explicit `false` for `CLASS_1`, and that a grade update alone leaves
`readAloud` unchanged. Responses go through `assertContract`; `openapi/examples.ts` child examples
gain the field; the `paths/children.ts` description of create says how the default is chosen.

**Parent UI.** `features/children/profile/ChildProfileForm.tsx` gets a switch "Read text aloud
automatically" with help text "Your child can still tap the speaker on any text", initial value from
`defaultReadAloud` while the class is untouched by the parent's own toggle. i18n keys in
`parent.json` en + bn (`form.readAloud`, `form.readAloudHelp`).

### Requirement 3 — The read-aloud control (Phase B)

New `apps/web/shared/components/kid/ReadAloudButton.tsx`:

```tsx
interface ReadAloudButtonProps {
  /** The clip for the child's locale; `null` hides the control (FR-QUIZ-05). */
  url: string | null;
  /** Accessible name, e.g. t("readAloud.question"). */
  label: string;
  /** Play once on mount — pass the child's `readAloud`. */
  autoPlay: boolean;
}
```

- Built on `IconControl` and `useAudio()` (`shared/components/AudioProvider`), `interrupt: true`.
- 48px floor via the primitive; speaker icon from the existing icon set; `aria-pressed` while
  playing.
- A `useReadAloud()` hook in `shared/hooks/` returns the active child's preference from the cached
  child profile the student shell already loads; no new request.
- Used by: `IntroStep` (replaces its bespoke replay control), `QuizEngine` (replaces the
  unconditional `play(...)` at line 97), `ActivityEngine` (instruction), the story reader's page
  narration, and — in file 44 — each explainer card.
- `useScreenNarration` plays only when `useReadAloud()` is true.
- i18n keys in `student.json`/`lesson.json` en + bn (`readAloud.play`, `readAloud.stop`).

### Requirement 4 — Story auto-advance follows read-aloud (Phase B)

`reader-machine.ts`: `initialReaderState(pageCount, autoAdvance: boolean)`; the comment at line 4
becomes "Starts from the child's read-aloud preference (FR-STORY-02); the toggle stays." `StoryReader`
passes `useReadAloud()`; page narration auto-plays only when `autoAdvance`'s source preference is on.
`reader-machine.test.ts` covers both starts; `StoryReader.test.tsx` asserts no audio on mount with
read-aloud off.

### Requirement 5 — Optional payload audio (Phase B)

- `quiz/schemas.ts`: `promptAudio: LocalizedAudioSchema.optional()` on all four formats.
- `activity/schemas.ts`: `instructionAudio: LocalizedAudioSchema.optional()` on all four types;
  `DropTargetSchema.image` → `.optional()` with the comment changed (D5).
- `refinements.ts:91` doc comment: "every option is perceivable: text or image".
- Readers: `QuizEngine`, `ActivityEngine` and `content.service.ts`'s activity/quiz serialisation
  handle `undefined` (control hidden). `quiz-draft.ts`/`activity-draft.ts` stop requiring audio
  (`quiz-draft.ts:208–211` issue mapping) and the editors label the field "Narration (optional for
  Class 3–5)".
- Server narration batches (`generators/narration.ts`) already voice a target with no audio; confirm
  a question with no `promptAudio` is still offered for narration.
- `schemas.test.ts` in both folders: a payload without audio parses; one with audio still parses;
  a drop target without image parses. `__fixtures__` gain one audio-less variant each.
- `get_quiz_format_schema` (MCP) re-derives from the schemas and needs no code change; its example
  may drop the audio field.

### Requirement 6 — Quiz length 5–8 (Phase B)

Change every bound in the table above to **5–8**: `QUIZ_QUESTION_BOUNDS`, `QUIZ_COUNT_BOUNDS`,
`admin-ai.ts:70` (`min(5).max(8)`), `LESSON_QUESTION_COUNT = 6`. `MIN_DISTINCT_FORMATS` stays 3. The
route test becomes "400s on a count outside 5–8" (4 and 9). `prompts/mcp.ts` interpolates, and `mcp.test.ts` asserts the 5–8 wording. `openapi/paths/admin-ai.ts` and the request schema's description say 5–8. `GenerateQuizButton.tsx:37` sends a hard-coded `QUESTION_COUNT`; set it inside 5–8 (6) and import
it from a shared constant rather than repeating the number.

## Step-by-Step Plan

### Phase A — Sizes (2–3 h, PR 1)

1. Branch from `dev`. Change the tests first (18px, 48px floor, 64px primary) and watch them fail.
2. Tokens, regenerate, `design.md` tables and notes (Req. 1). Primitive sizes, then the sweep.
3. `pnpm verify`; screenshots at 360/768/1280px on the PR.

### Phase B — Read-aloud, optional audio, quiz length (4 h, PR 2)

4. Migration + types + service + route tests (Req. 2), OpenAPI and examples in the same commit.
5. `ReadAloudButton`, `useReadAloud`, wire intro/quiz/activity/story/screen narration (Req. 3–4).
6. Optional audio in the payload schemas and the editors (Req. 5).
7. Quiz bounds (Req. 6).
8. Manual: a Class 1 child hears intro and questions on arrival; a Class 3 child hears nothing until
   tapping the speaker; a question with no audio shows no speaker; a parent toggles the setting and
   the change holds after a reload.

## Acceptance Criteria

- [ ] `pnpm verify` green and `gates` green on both PRs; both target `dev`.
- [ ] `--text-lg` is 1.125rem; `size="kid"` floor 48px; `BigButton` 64px; `design.md` §3.2 and §7
      state the new values and carry no "Target (spec 43)" note; `design.test.ts` passes.
- [ ] `ChildProfile.readAloud` exists, defaults per class at creation, survives a class change, and
      is editable from the parent form; `GET /api/children` returns it under `assertContract`.
- [ ] With read-aloud off, no audio plays without a tap on home, world, stories, profile picker,
      intro, activity, quiz and story reader; with it on, behaviour matches today.
- [ ] A quiz question, activity and story page with no audio for the locale render without a
      speaker control.
- [ ] Existing payloads (all with audio) still parse; audio-less payloads parse.
- [ ] Every quiz-count bound is 5–8; the MCP authoring guide says 5–8.

## Testing

- **Unit:** `defaultReadAloud`; reader machine initial state; schema cases; quiz-draft/activity-draft
  without audio.
- **Route + contract:** children create/update cases (Req. 2) through `assertContract`; admin-ai
  count bounds.
- **`*.db.test.ts`:** `child-profile.service.db.test.ts` — the migration's backfill (Class 3 →
  `false`) and that an update without `readAloud` leaves it.
- **Web (RTL):** `ReadAloudButton` hidden with `url: null`, autoplays only with `autoPlay`;
  `QuizEngine`, `IntroStep`, `StoryReader` with the preference on and off; size classes on
  `IconControl`, `BigButton`, `button`.

## Out of Scope

- Explainer cards and their read-aloud (file 44 uses this control).
- Hints and difficulty in the quiz (files 46, 48).
- Speech synthesis in the browser (D3) and any live TTS for a child (FR-AI-16).
- Mobile sizes (M02, M05, M28).

## Open Questions for Review

1. Should a parent's read-aloud choice reset when they move a child from Class 2 to Class 3 (D2
   says no)?
