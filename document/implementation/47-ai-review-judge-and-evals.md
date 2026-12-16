# 47 — AI Review Judge, Moderation Pre-Check and the Eval Harness

> **Estimated effort:** 9–11 hours, in two phases that each ship as their own pull request (see
> Step-by-Step Plan): A — moderation, cross-provider judge, `reviewReport`, AI Queue panel (5–6 h);
> B — eval harness, golden set, calibration set, first committed report, engineering guide (4–5 h).
> **Depends on:** 45 (router with `exclude`, `router.moderation`, `AIProviderCall`), 46 (the v2
> draft shapes and prompt versions the judge reads and the evals measure).
> **Requirement IDs:** FR-AI-12, FR-AI-13, FR-AI-07 (unchanged — the report never decides),
> FR-AI-08, FR-AI-14, FR-CMS-05, FR-SITE-03, NFR-SAFE-08.
> **Source:** the v2.0 replan of 2026-12-16; `ai-integration-guide.md` §5.9 (judge), §5.10 (evals),
> §8 (the report in front of the gate), §11 (why the judge advises and never blocks).
> **Status tracking:** update [`00-progress-tracker.md`](./00-progress-tracker.md) when starting/finishing

## Goal

1. **Before a draft reaches the queue**, a model from a **different provider than the author's**
   reads it against a rubric — class fit, NCTB alignment, factual accuracy, language quality per
   locale, safety — after a free moderation pre-check, and writes a structured **review report** onto
   the job. The human reviewer reads it first. It never approves, rejects or blocks (FR-AI-07).
2. An **eval harness** (`pnpm --filter server ai:eval`) runs a versioned golden set of briefs
   through each configured provider and prompt version and writes a committed markdown report —
   schema-pass rate, deterministic content checks, judge scores, judge–human agreement, cost and
   latency. CI runs only the deterministic parts against recorded fixtures.

## Context & Current State

| Piece | File | State |
| --- | --- | --- |
| Door 1 runner | `apps/server/src/modules/admin/ai/run-generation-job.ts` | parse → `persist` in `prisma.$transaction` → `awaiting_review` with the audit record |
| Door 2 write | `record-submitted-draft.ts` | one Serializable transaction: cap re-check, job created `awaiting_review`, `persist`, `rawOutput` |
| Review screens | `apps/web/app/(admin)/admin/ai-queue/AiQueueScreen.tsx`, `[id]/AiJobDetailScreen.tsx` | provenance label (file 41 Req. 7); file 44 adds explainer previews |
| Approval blockers | `review/blockers.ts` `readBlockers` | moved rows, placeholder assets |
| Job DTOs | `packages/types/src/api/admin-ai.ts` `AiJobSummarySchema` (139), `AiJobDetailSchema` (197) | |
| Router | `providers/router.ts` (file 45) | `exclude`, `router.moderation`, per-provider caps, call ledger |
| Schema column | `AIGenerationJob.reviewReport Json?` | listed in `database-design.md`, not in `schema.prisma` |
| Engineering guide | `apps/web/app/(site)/guide/engineering/EngineeringGuideScreen.tsx`, `site.json` `engineering.*` (en + bn) | describes the Gemini-only pipeline (`site.json:396–418`) |

## Decisions

| # | Decision | Why | Rejected alternative |
| --- | --- | --- | --- |
| D1 | The review runs on the **parsed draft before persisting**, and the report is written in the same transaction as the rows (guide §5.7) | The queue never shows a draft without its report state; no second write path | Attach after persist — a window where the reviewer sees a draft "with no review" |
| D2 | Door 2 runs the same review **before** `recordSubmittedDraft`'s transaction, under a time budget (`AI_REVIEW_TIMEOUT_MS`, default 45 000); over budget → report `skipped`, reason "timed out" | MCP clients wait on the tool call; a skipped review is honest and the human gate is unchanged | Always attach-after-submit — the fallback design if measured p95 for MCP submissions exceeds ~30 s: record it as a decision taken during implementation, add an "AI review pending" status on the report, and fill it after commit |
| D3 | A failed or skipped review never fails the job; the envelope says `complete`, `skipped` or `failed` with a reason, and the UI says so in words | Guide §5.7: "a missing review must never look like a clean one"; the human is the gate | Fail the job — a provider outage would stop all content |
| D4 | Author ≠ judge: the router's review route with `exclude: [job.provider]`; for Door 2 the author is unknown (the client name is self-reported, never trusted), so the route is used as configured | Two companies' models rarely share a blind spot | Trust the MCP `clientInfo` to exclude Claude — self-reported |
| D5 | With only one text provider configured the judge records `skipped` ("no second provider"); without an OpenAI key moderation records `skipped` | Guide §5.3's key table; FR-AI-11 "any single key" | Let the author judge itself — the failure mode the judge exists to avoid |
| D6 | The report is **advisory**: nothing in `review/blockers.ts`, `decide.ts` or the publish guard reads it | FR-AI-07; guide §11 "judge advises, never blocks" | Block approval below a score — gives a model a veto |
| D7 | Judge and moderation calls count against their provider's per-provider cap like any call (file 45 D5); a spent cap → `skipped` | Guide §9 — the review must not quietly double spend | A separate review cap — one more number to tune with no new information |
| D8 | Evals call each generator's **generate** step directly (no job rows, no database), refuse to continue past `--max-cost-usd`, and never run in CI | Real keys and real money; a golden run must not create publishable drafts | Run evals through the HTTP routes — writes drafts and spends the shared daily budget |

## Detailed Requirements

### Requirement 1 — Report schema and column (Phase A)

- `packages/types/src/api/admin-ai.ts`: `buildReviewReportSchema(languages)` and the server-written
  envelope `ReviewReportEnvelopeSchema` exactly as guide §5.9 sketches them — `Scored` (1–5 with an
  anchored rationale ≤ 500 chars), `classFit`, `nctbAlignment`, `factualAccuracy`, `languageQuality`
  per requested locale (built per request, not an open record), `safety` with `concerns`, `issues[]`
  with `severity`, `path`, `locale?`, `message`, `suggestion?`; envelope `{ status, reason?,
  judge: { provider, model, promptVersion } | null, moderation: { status, flagged, categories },
  report? }`.
- Migration: `AIGenerationJob.reviewReport Json?`. `AiJobDetailSchema` gains
  `reviewReport: ReviewReportEnvelopeSchema.nullable()`; `AiJobSummarySchema` gains
  `review: { status, minScore: number | null, flagged: boolean } | null` for the queue list.
  Old jobs read `null`. Route tests via `assertContract`; OpenAPI `paths/admin-ai.ts` and
  `examples.ts` (one complete, one skipped).

### Requirement 2 — The reviewer (Phase A)

New `apps/server/src/modules/admin/ai/review/judge.ts` (the path guide §13 names):

```ts
export async function reviewDraft(input: {
  type: AIJobType;                 // lesson | story | quiz
  brief: ReviewBrief;              // class, subject, NCTB topic, focus, languages — from the job input
  draft: unknown;                  // the parsed output, after placeholder rewriting
  authorProvider: ProviderId | null;
  jobId?: string;                  // Door 1 has one; Door 2 passes buffered call records (Req. 3)
}): Promise<ReviewReportEnvelope>
```

1. **Moderation:** flatten every child-facing string (titles, intro, card title/body/keyTerm,
   question prompts, options, hints, story pages) per locale; `router.moderation` (task
   `moderation`). Flagged categories → envelope. No key → `skipped`.
2. **Judge:** `router.text("review", …, { exclude: [authorProvider] })` with
   `prompts/review.ts` (`REVIEW_PROMPT_VERSION = "review.v1"`, included in file 46's
   `versions.test.ts`), the brief, `CLASS_RULES[grade]` (file 46) and the draft as data — wrapped
   and labelled as content to assess, never instructions. The schema is
   `buildReviewReportSchema(languages)`; one retry on `schema_invalid` as for generation.
3. Errors become envelope states (D3): no second provider → `skipped`; cap spent → `skipped`;
   timeout (D2) → `skipped`; refusal or exhausted route → `failed` with the reason. Every call is an
   `AIProviderCall` row with task `review` or `moderation`.
4. The judge prompt includes the hint rule (no answer in hints), difficulty honesty, and "every
   diagram or picture shows what its card's text says" (guide §8).

### Requirement 3 — Wiring into both doors (Phase A)

- `run-generation-job.ts`: after a successful parse and before the persist transaction, call
  `reviewDraft` (Door 1 knows `authorProvider` from the accepted attempt); pass the envelope into
  the transaction that writes the rows and the job's `awaiting_review` update, so the report lands
  with them (D1). `rawOutput` is unchanged.
- `record-submitted-draft.ts`: call `reviewDraft` before the transaction with `authorProvider: null`;
  the router's call records are **buffered** and written after the job row exists (the ledger's
  `jobId` FK cannot point at a row not yet created). Write the envelope with the job.
- `stale-jobs.ts`: the reaper's 15-minute window still covers a job whose review hangs; check the
  review's own timeouts keep a Door 1 job well inside it.
- Narration and image jobs are not reviewed by the judge (moderation of prompts is out of scope);
  their parent lesson/story job's report covers the text.
- Tests: `run-generation-job.test.ts` — review called once after parse, envelope persisted,
  `failed`/`skipped` never fail the job; a db test that the report and the rows commit or roll back
  together; `record-submitted-draft.db.test.ts` — envelope stored, buffered calls written with the
  new job id, timeout → `skipped`.

### Requirement 4 — Advisory only (Phase A)

- A test asserts `review/blockers.ts`, `review/decide.ts` and `content-status.service.ts` do not
  read `reviewReport` (import / grep test, like file 41's data-boundary test), and that a job with
  a `1/5` safety score can still be approved by a human.

### Requirement 5 — AI Queue panel (Phase A)

- `AiJobDetailScreen.tsx`: a **review panel above the draft** — moderation result; the five scores
  with rationales; the issue list, each issue linked to the field at its `path` (scroll and
  highlight); judge provider, model and prompt version. `skipped` and `failed` render as sentences
  ("No AI review: only one AI provider is configured"), never as an empty panel.
- `AiQueueScreen.tsx`: a compact badge per row (lowest score, moderation flag, or "not reviewed").
- Hard-coded English under the `(admin)` exception (`standards/frontend.md §3`). RTL tests for
  complete, skipped, failed and a flagged moderation result.

### Requirement 6 — Eval harness (Phase B)

The layout in guide §5.10:

```
apps/server/src/modules/admin/ai/evals/
  golden/v1/*.json      one brief per file: the generate form's input + expectations
  calibration/*.json    drafts with human scores per rubric dimension
  fixtures/             recorded provider responses (no keys) for CI
  run-evals.ts          the CLI behind `ai:eval`
  score.ts              deterministic metrics
  render-report.ts      markdown report
  reports/              committed results: <date>-<task>.md
```

- `apps/server/package.json`: `"ai:eval": "tsx src/modules/admin/ai/evals/run-evals.ts"`. Flags:
  `--task lesson|quiz|story|explainer`, `--providers anthropic,gemini`, `--golden v1`,
  `--max-cost-usd <n>` (required; refuses to start without it and stops when the running estimate
  from `pricing.ts` would pass it), `--judge` (default on when a second provider exists).
- `golden/v1`: at least one lesson brief per **MVP class × subject** — Class 1–3 × Bangla, English,
  Mathematics, plus Class 3 × Science and Bangladesh & Global Studies (11) — each with expectations
  a script can check: maths answer keys, terms that must appear, terms that must not. A
  `golden/v1/README.md` says how a brief is added (a bad draft that reached the queue becomes one).
  Validated by a Zod `GoldenBriefSchema` test.
- `score.ts` (pure): schema pass on attempt 1 and after retry; card count and ≤ 60 words; question
  pool size and tier spread against file 48's constants; hint-contains-answer (shared with file 46);
  Bangla fields that are mostly Latin script; maths answer keys recomputed where the brief declares
  them; refusals and moderation flags; cost and latency p50/p95 from the run's call records.
- Judge agreement: run the judge over `calibration/` and report per-dimension agreement with the
  human scores (exact and within ±1). Start with ≥ 10 human-scored drafts across classes.
- Runs call `prepare*` against **fixture lookups**, not the database, and the generate step through
  the router with an in-memory call recorder (no `AIProviderCall` rows, no jobs — D8).
- Report: golden-set version, prompt versions, models, a metrics table per provider, the judge
  agreement table, total estimated cost. Reports are committed.

### Requirement 7 — CI and the first report (Phase B)

- Vitest suites under `pnpm test`: `score.test.ts` and `render-report.test.ts` run against
  `fixtures/` (recorded responses from each adapter); a fixture parse test proves each adapter's
  response handling. No network.
- Run the harness once per configured provider for `lesson` and `quiz` (with a modest
  `--max-cost-usd`) and commit the reports in the Phase B PR. If a routing default in file 45 is
  contradicted by the numbers, change it with `AI_ROUTE_*` defaults in the same PR and say so.

### Requirement 8 — Public engineering guide and case study (Phase B)

- `/guide/engineering` (`EngineeringGuideScreen.tsx`, `site.json` `engineering.*`, en + bn): replace
  the Gemini-only "two doors" decision copy (`site.json:396–418`) with routing, the cross-provider
  judge (advises, never blocks), evals with a link to the latest committed report, and observability.
  `@kidlearn/i18n` parity test passes.
- `document/case-study.md` §6: fill the eval rows (schema-pass rate, review scores, cost, latency)
  from the committed reports; leave the production-telemetry rows to file 49.

## Step-by-Step Plan

### Phase A — Judge (5–6 h, PR 1)

1. Branch from `dev`. Schemas and migration (Req. 1).
2. `judge.ts` with a fake router, TDD: moderation, judge, every envelope state (Req. 2).
3. Wire both doors; db tests (Req. 3). Advisory test (Req. 4). Panel and badge (Req. 5).
4. Manual: generate with two providers configured and read the report; unset the second and see
   `skipped`; submit over MCP and record the submission latency with the review on the PR (D2).

### Phase B — Evals (4–5 h, PR 2)

5. Golden and calibration sets, `score.ts`, report renderer, fixtures and their tests.
6. `run-evals.ts` with the cost guard; first runs; commit reports (Req. 7).
7. Engineering guide and case study (Req. 8).

## Acceptance Criteria

- [ ] `pnpm verify` green and `gates` green on both PRs; both target `dev`.
- [ ] Every Door 1 and Door 2 draft created after Phase A has a `reviewReport` envelope:
      `complete`, `skipped` or `failed`, with a reason when not complete.
- [ ] The judge's provider is never the author's; with one text provider the judge is `skipped`.
- [ ] Moderation and judge calls appear in `AIProviderCall` with tasks `moderation` / `review` and
      count against their provider's cap.
- [ ] Nothing in the approval or publish path reads `reviewReport` (test).
- [ ] The job detail shows the panel above the draft; `skipped`/`failed` read as sentences.
- [ ] `pnpm --filter server ai:eval --task lesson --providers <p> --max-cost-usd 1` runs locally,
      stops at the cost limit, writes `evals/reports/<date>-lesson.md`; at least one report per
      configured provider is committed.
- [ ] CI runs `score.ts`/renderer/fixture tests and makes no network call.
- [ ] `/guide/engineering` describes routing, judge and evals in en and bn.

## Testing

- **Unit:** envelope states; moderation flattening covers every child-facing field of each draft
  type; judge prompt version in `versions.test.ts`; `score.ts` metrics; report renderer; golden and
  calibration schemas.
- **`*.db.test.ts`:** report and rows commit together (Door 1); envelope and buffered calls (Door 2).
- **Contract:** job list and detail with `review`/`reviewReport` through `assertContract`.
- **Web:** review panel states; queue badge.

## Out of Scope

- The report blocking or pre-filling a decision (D6).
- Reviewing narration audio or images with a model.
- Running evals in CI with real keys (D8).
- The admin usage and cost card (file 49).

## Open Questions for Review

1. Who scores the calibration drafts — the owner alone, or the owner and one Bangla-fluent reviewer?
2. If MCP submissions with review exceed ~30 s p95, switch to attach-after-submit (D2's fallback) in
   this file or a follow-up?
