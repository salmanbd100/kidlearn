# 49 — AI Weekly Parent Note, Key Terms in the Report, and the AI Usage Card

> **Estimated effort:** 6–7 hours, in two phases that each ship as their own pull request (see
> Step-by-Step Plan): A — key terms and the AI parent note with its fallback (4 h); B — the admin AI
> usage and cost card (2–3 h).
> **Depends on:** 44 (explainer `keyTerm` — the report's key terms come from it), 45 (router,
> `parentNote` task, `AIProviderCall`), 42 Phase C (the `2026-12-v2` consent text that tells parents
> the weekly note may be AI-drafted from totals). Phase B needs only 45.
> **Requirement IDs:** FR-AI-15, FR-DASH-05, FR-DASH-06, FR-AI-14, FR-AI-11, FR-AI-16 (parent-only),
> NFR-SAFE-08, FR-I18N-01.
> **Source:** the v2.0 replan of 2026-12-16; `ai-integration-guide.md` §4 "Parents", §5.11, §10
> (the parent note's privacy rules), §11 (an AI output without per-note human review), §15
> (`children/weekly-note.test.ts`).
> **Status tracking:** update [`00-progress-tracker.md`](./00-progress-tracker.md) when starting/finishing

## Goal

1. **Key terms.** The weekly report shows the key terms the child met that week — the `keyTerm`s of
   the explainer cards in the lessons they completed — in place of "new letters, words and numbers",
   which only made sense for pre-readers (FR-DASH-05).
2. **AI parent note.** The weekly job asks a model, through the router (task `parentNote`), for a
   short encouraging note written from that week's **aggregate figures only**. The model writes a
   placeholder where the child's name goes; the server checks the output and only then puts the
   first name in. Any failure — no provider, cap spent, refusal, invalid output — falls back to
   today's rule-based note, so a parent always gets one. Parents only; never a child (FR-AI-16).
3. **AI usage card.** Admins see calls, tokens, estimated cost, failure and fallback rates per
   provider and task for 7 and 30 days, and today's per-provider cap use (FR-AI-14), from
   `AIProviderCall`.

## Context & Current State

### The weekly report today — checked

| Piece | File | State |
| --- | --- | --- |
| Metrics | `apps/server/src/modules/children/weekly-report.service.ts` `computeWeeklyMetrics` | `newLetters`, `newWords`, `newNumbers` from `Lesson.conceptsIntroduced` tokens (`letter:`, `word:`, `number:` — `packages/types/src/domain/concepts.ts`) |
| Note selection | `:186–239` `selectNote` | fixed rules → `noteKey` + `noteParams` ("not an LLM"); `REPORT_NOTE_KEYS` in `packages/types/src/api/reports.ts:7` |
| Stored note | `:422–430` `renderEnglishNote(metrics)` into `WeeklyReport.note` | "fallback and debugging aid"; the client renders from `noteKey` in the parent's language |
| Job | `modules/jobs/weekly-reports-job.service.ts` `startWeeklyReportsJob` | fire-and-forget run, `alreadyRunning` guard; `deploy/` weekly-reports script calls it |
| Schema | `WeeklyReportMetricsSchema` (strict) in `reports.ts:37–58`; `WeeklyReportSchema.note: string \| null` | stored JSON for past weeks has the old fields |
| Parent UI | `apps/web/features/reports/ReportCard.tsx:157–171` (mascot bubble, `t("reports.notes.${noteKey}")`), `ReportHistoryList.tsx`; `parent.json` `reports.newEmpty` ("No new letters, words or numbers…") | |
| Admin analytics | `modules/admin/analytics.service.ts` `getPlatformOverview`, `GET /api/admin/analytics/overview` (`admin.routes.ts:42`), `PlatformOverviewSchema` (`packages/types/src/api/admin.ts`), `app/(admin)/admin/analytics/AnalyticsScreen.tsx` | parents, children, lessons this week, DAU |

## Decisions

| # | Decision | Why | Rejected alternative |
| --- | --- | --- | --- |
| D1 | The note input is a typed `ParentNoteInput` built by one function from `WeeklyReportMetrics` + subject names: active days, minutes, lessons and stories completed, accuracy per subject **name**, badge names, streak length, key-term count. No name, age, class, ids, dates, free text | Guide §10; NFR-SAFE-08. One builder is one place to test | Pass the metrics object through — it grows fields nobody re-reviews |
| D2 | The model writes both locales in one structured call (`{ en, bn }`, each ≤ 280 characters, 1–3 sentences) with the literal placeholder `{{name}}` exactly once per locale; the server validates, then substitutes the first name | The parent may switch language; the name never leaves our server | Generate in the parent's language only — the UI language is per browser, not per parent |
| D3 | Validation beyond the schema: placeholder count, length, no URL, no digits that are not in the input, no words from a small deny list (medical, diagnostic, comparative-to-other-children language) | An unreviewed AI output reaches a parent (guide §11); the checks are cheap and mechanical | Run the judge on every note — a second call per child per week for a 280-character note |
| D4 | Store as `WeeklyReport.aiNote Json?` (`{ en, bn, provider, model, promptVersion }`); `metrics.noteKey`/`noteParams` keep being computed and are the fallback the UI renders when `aiNote` is null | Old reports and every failure path keep working with no special case | Overwrite `note` — loses the rule-based fallback and the language switch |
| D5 | Parent-note calls are capped by their own `AI_PARENT_NOTES_PER_DAY` (default 200) and excluded from the text bucket's per-provider count | A weekly run for every child must not starve lesson generation's small free-tier caps, nor be starved by it | Share the text cap — the weekly run would fail every Monday after a busy authoring day |
| D6 | Key terms are read from the **explainer** of each lesson completed in the week (`cards[].keyTerm`, both locales), de-duplicated by `en` text; old reports are read through a metrics reader that maps `newLetters/newWords/newNumbers` into `keyTerms` | One source (the approved cards); past reports keep rendering | A new `Lesson.keyTerms` column — duplicates the payload |

## Detailed Requirements

### Requirement 1 — Key terms (Phase A)

- `WeeklyReportMetricsSchema`: replace `newLetters`, `newWords`, `newNumbers` with
  `keyTerms: z.array(LocalizedTextSchema).max(30)`. `readWeeklyMetrics(json)` (in `reports.ts` or the
  service) upgrades a stored old-shape object: each `letter:`/`word:`/`number:` token becomes a key
  term with the same text in both locales. The strict schema is for writes; reads go through the
  reader (the `versioning.ts` stance).
- `computeWeeklyMetrics`: `completedLessons` carries each lesson's `explainer` (read with
  `readExplainer`, file 44) instead of `conceptsIntroduced`; collect `keyTerm`s. A lesson with no
  explainer contributes none.
- Check the remaining readers of `conceptsIntroduced` (`admin-content.schema.ts`, admin
  `content.service.ts`, `openapi/paths/{children,admin-content}.ts`): if the report was its only
  consumer, mark the column deprecated in `database-design.md` and leave its removal to a later
  migration; do not drop it here.
- `ReportCard.tsx`: a "Key terms this week" list in the parent's language; `parent.json` (en + bn):
  `reports.keyTerms`, `reports.keyTermsEmpty` replacing `reports.newEmpty` and the letters/words/
  numbers labels.
- `weekly-report.service.test.ts` (pure) for key-term collection and the old-shape reader; the
  reports route test through `assertContract`; OpenAPI `paths/children.ts` example and description.

### Requirement 2 — The AI parent note (Phase A)

New `apps/server/src/modules/children/weekly-note.ts`:

```ts
export function buildParentNoteInput(metrics: WeeklyReportMetrics, subjects: SubjectAccuracy[]): ParentNoteInput;
export async function writeParentNote(input: ParentNoteInput): Promise<AiParentNote | null>;  // null → fallback
export function fillName(note: AiParentNote, firstName: string): { en: string; bn: string };
```

- `prompts/parent-note.ts` (`PARENT_NOTE_PROMPT_VERSION = "parentNote.v1"`, in file 46's
  `versions.test.ts`): warm, specific to the figures, never compares with other children, never
  diagnoses, never promises outcomes; a quiet week gets a gentle nudge, never a scolding (the
  `quietWeek` rule's spirit); `{{name}}` exactly once per locale; Bangla in plain চলিত ভাষা.
- `router.text("parentNote", …)` with no `jobId` (the ledger's `jobId` is nullable for this case).
  Outcomes: any `ProviderError`, refusal, `max_tokens`, schema or D3 failure → `null` and a
  `logger.info` with the reason (no note text). No retry with feedback: the fallback is cheaper.
- `weekly-report.service.ts` `upsertWeeklyReport`: after metrics, if under `AI_PARENT_NOTES_PER_DAY`
  (D5, counted on `AIProviderCall` task `parentNote` today), call `writeParentNote`; store
  `aiNote` (D4) **without** the name — the name is filled at read time by `fillName` from the child
  row, so a renamed child's old notes follow the new name and no name is stored in AI output.
- Migration: `WeeklyReport.aiNote Json?`. `WeeklyReportSchema` gains
  `aiNote: z.object({ en: z.string(), bn: z.string() }).nullable()` (name already filled by the
  service). OpenAPI `paths/children.ts` reports example with and without; `assertContract` in
  `reports.routes.test.ts`.
- `ReportCard.tsx`: render `aiNote[locale]` when present, else today's `noteKey` text; no "AI" label
  is needed for parents beyond the consent text (42 D4) — confirm with the owner (Open Question 1).
  Nothing in `(student)` reads `aiNote` — `app/(student)/` boundary test or a grep test.
- `env.ts` + the server env template: `AI_PARENT_NOTES_PER_DAY` (default 200). Runbook: the weekly
  run now calls a provider; how to turn the AI note off (`AI_PARENT_NOTES_PER_DAY=0`).

**Privacy test** — `children/weekly-note.test.ts` (the guide's §15 row): build the input from a
fixture child and week whose name, id, age and class are distinctive strings, and assert none of
them appears anywhere in `JSON.stringify(input)` or in the user prompt; assert the prompt's keys are
exactly the D1 allow-list; assert `fillName` is the only place the name enters and that it runs
after validation (a note without `{{name}}` is rejected before any name is available).

Other tests: D3 checks table-driven; fallback on each failure kind; a `*.db.test.ts` for the weekly
run with the router faked — one child gets `aiNote`, one whose call fails gets `null` and a
rule-based note, and the cap stops calls at its limit.

### Requirement 3 — AI usage and cost card (Phase B)

- `GET /api/admin/analytics/ai-usage?days=7|30` (behind `requireAdmin`):
  `{ window: { from, to }, byProvider: [{ provider, calls, inputTokens, outputTokens,
  estimatedCostUsd, failureRate, fallbackRate }], byTask: [{ task, provider, calls,
  estimatedCostUsd, p50LatencyMs, p95LatencyMs }], capsToday: [{ provider, bucket, used, cap }],
  unpricedModels: string[] }` — Zod in `packages/types/src/api/admin.ts`, registered in
  `openapi/paths/admin.ts` with an example, asserted with `assertContract`.
- `analytics.service.ts` `getAiUsage(days)`: `groupBy` on `AIProviderCall` over `(provider, task,
  outcome)` in the window (`APP_TIMEZONE` days, as `learningTimeWindow`); percentiles with one SQL
  query (`percentile_cont`) via `$queryRaw` with typed parameters; `failureRate` = non-`ok` share,
  `fallbackRate` = share with `fallbackFrom` set; cap use from file 45's `readProviderBudget`.
  `estimatedCostUsd` null rows are counted in `unpricedModels`, never as 0.
- `AnalyticsScreen.tsx`: an "AI usage" card — 7/30-day toggle, a per-provider table, a per-task
  table, today's caps as meters, "estimated, list price — not a bill" in the caption, and unpriced
  models named. Uses the `dataviz` conventions already in the admin; hard-coded English under the
  `(admin)` exception.
- `*.db.test.ts` for the aggregation (seed calls across providers, tasks, outcomes and two windows);
  RTL for the card's empty, populated and unpriced states.
- `document/case-study.md` §6: the production-telemetry rows point at this card.

## Step-by-Step Plan

### Phase A — Key terms and AI note (4 h, PR 1)

1. Branch from `dev`. Key-term metrics and the old-shape reader, TDD (Req. 1).
2. Input builder and privacy test first; then prompt, `writeParentNote`, D3 checks, `fillName`.
3. Migration, service wiring, cap, DTO, OpenAPI, `ReportCard`.
4. Manual: run the weekly job locally with one provider configured and with none; compare both
   cards; switch the parent UI to bn.

### Phase B — Usage card (2–3 h, PR 2)

5. Endpoint, service, db test; card.
6. Manual: generate a lesson with a forced fallback and see it in the fallback rate.

## Acceptance Criteria

- [ ] `pnpm verify` green and `gates` green on both PRs; both target `dev`.
- [ ] Reports list key terms from completed lessons' explainer cards; old reports still render.
- [ ] With a provider configured, new weekly reports carry an AI note in en and bn with the child's
      first name; with none, or on any failure, the rule-based note shows; no report is ever
      without a note.
- [ ] `weekly-note.test.ts` proves the input carries no identifying field and the name is inserted
      only after validation; `aiNote` is stored without the name.
- [ ] Every parent-note call is an `AIProviderCall` row with task `parentNote` and no `jobId`; the
      daily cap holds; lesson-generation caps are unaffected.
- [ ] No Student Portal code reads `aiNote`.
- [ ] `GET /api/admin/analytics/ai-usage` passes `assertContract`; the card shows per-provider and
      per-task figures, cap meters, and unpriced models.

## Testing

- **Unit:** key-term collection; old-shape reader; input builder allow-list; D3 checks; `fillName`.
- **`*.db.test.ts`:** weekly run with AI note, fallback and cap; usage aggregation and percentiles.
- **Route + contract:** reports with `aiNote`; ai-usage.
- **Web:** `ReportCard` AI note vs fallback, both locales; usage card states.

## Out of Scope

- Human review of individual notes (guide §11 explains why there is none).
- Any AI text on the Student Portal (FR-AI-16).
- Billing integrations; the cost is an estimate (file 45 D7).
- Removing `Lesson.conceptsIntroduced`.

## Open Questions for Review

1. Should the parent report mark the note as "written with AI help", beyond the consent text?
2. Is 200 notes a day the right default before the provider free-tier numbers from file 45's
   Requirement 0 are known?

## Decisions taken during implementation

Recorded so the next engineer can tell a choice from an accident. Where the code and the text above
disagree, this list is the newer word.

| # | Where the spec said | What was built, and why |
| --- | --- | --- |
| I1 | D5, Req. 2: `AI_PARENT_NOTES_PER_DAY` default 200 | Default `0` (off). The consent text that names the AI-drafted note (42 Phase C) has not shipped; raise it only after that |
| I2 | Nothing about which parents are covered | Only children whose parent passes `hasCurrentConsent` get an AI note. Shipping new text does not mean every parent has accepted it |
| I3 | Req. 2: `upsertWeeklyReport` calls the model after metrics | A re-run keeps a stored note, with no call, while the week's metrics are unchanged. If they changed, a new note replaces it, or `NULL` does when none can be written |
| I4 | D1: accuracy per subject **name** | Both locales of the name, so the Bangla note uses the app's own word for the subject |
| I5 | Req. 3: percentiles with `percentile_cont` via `$queryRaw` | Computed in TypeScript with the same interpolation: `backend.md §3` forbids raw SQL |
| I6 | Two pull requests, one per phase | One pull request for both phases |
