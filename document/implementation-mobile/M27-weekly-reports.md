# M27 — Weekly Reports

> **Estimated effort:** 3–4 hours
> **Depends on:** M26, web 49 (AI-written parent note with rule-based fallback)
> **Requirement IDs:** FR-DASH-05, FR-DASH-06, FR-AI-15
> **Status tracking:** update `M00-progress-tracker.md` when starting/finishing

## Goal

Show the parent a week at a time: the newest weekly report as a report card (active days, minutes, lessons, stories, first-attempt quiz accuracy, new letters/words/numbers, badges earned, and the encouraging note) plus a list of past weeks. This is a read-only surface over a report the server generates.

## Context & Current State

The contract is shipped (`packages/types/src/api/reports.ts`, live in `/docs`):

- **Reports are produced by the weekly job**: `deploy/weekly-reports.sh`, cron on the production box at 02:00 Monday `Asia/Dhaka`, calling the bearer-secret `POST /api/admin/jobs/weekly-reports`, which answers as soon as the run is accepted (`WeeklyReportJobAcceptedSchema`), not when it finishes (production only; dev runs no scheduled jobs — trigger by hand). The crontab is installed by `document/deployment/` Step 27, and production provisioning is still in progress (`document/implementation/00-progress-tracker.md`, 38 · provisioning), so until it lands every report comes from the backstop below. The app never triggers generation.
- `GET /api/children/:id/reports` — parent session + ownership; not consent-gated. Returns `{ reports: WeeklyReport[] }` (`WeeklyReportListResponseSchema`), newest first (`reports[0]` is the card, the rest history), at most `WEEKLY_REPORT_HISTORY_LIMIT` (52, a server constant, not exported from `@kidlearn/types`). As a backstop it also generates the most recent completed week **if the job has not** (`getWeeklyReports` in `apps/server/src/modules/children/weekly-report.service.ts`; one week only, never a week that ended before the child existed — a child created mid-week has no report until a full week completes). Normally the job has run and the read is cheap; only a missed job makes the first Monday load slower. Rows whose stored `metrics` fail the schema are dropped server-side, not sent.
- A `WeeklyReport` is `{ weekStart, weekEnd (the Sunday, inclusive), metrics, note | null, createdAt }`, with dates as ISO strings. `metrics` carries: `activeDays` (0–7), `learningMinutes`, `newLetters` / `newWords` / `newNumbers` (distinct prefixed tokens — `"letter:A"`, `"word:apple"`, `"number:7"`), `lessonsCompleted`, `storiesCompleted`, `quizAccuracy` (whole percent, **`null` when there were no responses — never `NaN` or a defaulted 0**), `quizFirstAttempts` / `quizFirstAttemptsCorrect` (the counts behind it), and `badgesEarned` as `[{ slug, name }]`.
- **Every schema is `.strict()` and `noteKey` is a `z.enum`.** A binary parsing the whole list with `WeeklyReportListResponseSchema` fails the entire screen the day the server adds a note key or a metric — and a store binary lags the server by weeks. Parse the envelope loosely and each report with `WeeklyReportSchema.safeParse`, dropping (not erroring on) the ones that fail, as the server's `toWeeklyReport` does.
- The encouraging note is a **deterministic template**, stored as `{ noteKey, noteParams }` inside `metrics`, with the rendered English in the `note` column. The client renders `t('reports.notes.' + noteKey, noteParams)` so the note localises to EN/BN. The keys (`REPORT_NOTE_KEYS`) are `quietWeek`, `perfectWeek`, `quizStar`, `strongWeek`, `bookworm`, `steadyProgress`, `storyTime`, `gentleNudge`, and the templates live in `packages/i18n/locales/{en,bn}/parent.json` under `reports.notes.*` (some are plural-keyed, so pass `count` from `noteParams`), shared with this app through `@kidlearn/i18n`; `noteParams` is a string/number record.
- **The note becomes AI-written (2026-12-16, spec 49, FR-AI-15).** The weekly job asks a model for the encouraging note from the week's **aggregate figures only** — counts, accuracy, subject names; no name, no free text, no identifiers (NFR-SAFE-08) — validates it against a schema, caps its length, and falls back to the rule-based `noteKey` template above when generation fails or no provider is configured. The note is parent-facing only, never shown to a child. Spec 49 settles the stored shape (for example, generated text per locale beside the existing `noteKey` / `noteParams`, and a marker of which path produced it); read the merged `WeeklyReportSchema`. The client's job does not change in kind: render the note it is given, prefer the AI text in the parent's locale when present, fall back to the `noteKey` template, then to the stored English `note`. The app never calls a model and never generates or edits a note.
- **Metrics for Class 1–5.** FR-DASH-05 now lists "key terms met" — the explainer cards' `keyTerm`s (spec 44) — beside lessons, stories, minutes, per-subject accuracy and badges. If spec 49 adds or renames metrics (key terms, per-subject accuracy), the per-report `safeParse` above already protects an older binary; render the new fields when the schema has them, and keep the letters/words/numbers tokens only while the server still sends them.
- A week is **Monday 00:00 in `APP_TIMEZONE`**. The server validates that; the client only displays week ranges and must format them in the parent's locale without re-deriving the boundary.
- Unknown token prefixes are ignored by the aggregator, "never fatal" — the client must be equally tolerant: an unrecognised prefix renders as a plain token or is skipped, not as an error.
- Reports are generated server-side only; there is no client-triggered generation and no cron call from the app (that endpoint is bearer-secret protected for an external scheduler).

Also in place: M26's `ChildSwitcher` and the signed-in parent area, M03's `lib/format.ts` (locale-safe dates and minutes, Bengali-verified), M05's `Card` / `EmptyState`, M04's `useApi` and network states.

## Detailed Requirements

1. **Use the shared contract.** Types and per-report parsing from `@kidlearn/types` (`WeeklyReportSchema`, `WeeklyReportList`); do not declare a local type in `apps/mobile`. The web references are `apps/web/features/reports/` (`ReportCard`, `ReportHistoryList`, `reports-api.ts`, `week-range.ts`) and `apps/web/app/(parent)/parent/reports/ReportsScreen.tsx` (selection in `?child=` and `?week=`; web does not parse the response).
2. **`lib/reports-api.ts`** — `listReports(childId)` returning `ApiResult<WeeklyReportList>`, each report parsed per requirement 1 (a report that fails is dropped). Give this call a longer timeout than the M04 default: the backstop generation path does real aggregation work if the weekly job missed.
3. **Reports screen** (`app/(parent)/reports/index.tsx`) — the Reports section of M26's parent navigation, reusing M26's `ChildSwitcher` with the same router-param selection so switching children behaves identically on both screens, and accepting the child param M26's "Open report" passes.
4. **Report card** (`components/parent/ReportCard.tsx`) — for the newest report:
   - a week-range header formatted in the parent's locale ("12–18 Aug", not an ISO date);
   - a stat grid: active days (out of 7, as a shape row **and** a number), learning minutes via `formatMinutes`, lessons completed, stories completed, first-attempt quiz accuracy;
   - **`quizAccuracy === null` renders the shared `reports.accuracyNone` / `reports.accuracyNoneHint` copy ("No quizzes" / "Nothing answered this week"), never "0%"** — the server deliberately distinguishes them and the UI must too;
   - new letters / words / numbers as counts with the actual tokens listed beneath (a parent wants to know *which* letters), each token rendered from its prefix with an unknown prefix degrading gracefully;
   - badges earned as chips with their names;
   - the encouraging note in a highlighted mascot speech bubble: the AI-written note in the parent's locale when spec 49's field carries one, otherwise rendered through `t('reports.notes.' + noteKey, noteParams)` (namespace `parent`), with a final fallback to the stored English `note` if the key is missing from the bundle (a note added server-side before the app's copy catches up must not render a raw key). Render the AI text as plain text — never as markup — and do not label it to the parent as anything other than the week's note unless spec 49 asks for a disclosure line.
5. **Past weeks list** (`components/parent/PastWeeksList.tsx`) — one row per earlier report: week range, minutes, lessons completed. Tapping opens the same `ReportCard` for that week, either on a detail route (`app/(parent)/reports/[weekStart].tsx`) or by swapping the card in place. Prefer the detail route so the back gesture works as a parent expects.
6. **Empty states.** A child with no completed weeks → a warm explanation of when the first report will appear — web's shared `reports.empty` ("Rina's first weekly report arrives on Monday…"), which needs only the child's name; if a dated variant is added, compute the next Monday for display only. A brand-new child mid-first-week is the common case at launch, so this state matters more than the populated one on day one.
7. **Slow first load.** If the backstop generation runs, show a "putting this week together" state rather than a bare spinner (web shows the shared spinner with `reports.waking` made visible once the call is slow). Do not add a client-side timeout shorter than the generation takes.
8. **Accessibility.** Every stat has a text label as well as an icon; the active-days row is announced as "5 of 7 days"; the accuracy figure announces its null state in words. Parent surface, so ≥44px targets and Inter.
9. **Entry point.** The Reports section of M26's navigation and M26's "Open report" action on the dashboard (which carries the child). No separate settings entry — web has none.
10. **Tests** (`components/parent/ReportCard.test.tsx`, `PastWeeksList.test.tsx`, `app/(parent)/reports/index.test.tsx`): the card renders every metric from a fixture; `quizAccuracy: null` renders the `reports.accuracyNone` copy and never "0%"; an unknown token prefix does not break the token list; a report with an unknown `noteKey` or extra metric is dropped without failing the list; an AI-written note in the parent's locale is preferred over the template, and its absence falls back to the `noteKey` template; a note key missing from the bundle falls back to the stored English note; the past-weeks list orders newest first and navigates to the right week; the empty state renders for a child with no reports; switching children refetches.

## Technical Approach & Suggestions

```
apps/mobile/lib/reports-api.ts
apps/mobile/lib/reports-api.test.ts
apps/mobile/app/(parent)/reports/index.tsx
apps/mobile/app/(parent)/reports/index.test.tsx
apps/mobile/app/(parent)/reports/[weekStart].tsx
apps/mobile/components/parent/ReportCard.tsx
apps/mobile/components/parent/ReportCard.test.tsx
apps/mobile/components/parent/PastWeeksList.tsx
apps/mobile/components/parent/ConceptTokens.tsx        # "letter:A" -> "A", grouped
```

The null-accuracy distinction, which is the single easiest thing to get wrong here:

```tsx
// The server returns null when there were no first attempts, precisely so this
// is not shown as a zero. A parent reading "0%" would conclude their child
// answered everything wrong.
{metrics.quizAccuracy === null ? (
  <Text variant="body">{t("parent:reports.accuracyNone")}</Text>
) : (
  <Text variant="title">{formatNumber(metrics.quizAccuracy, locale)}%</Text>
)}
```

Token rendering, tolerant of prefixes the app does not know:

```tsx
const KNOWN = { letter: "letters", word: "words", number: "numbers" } as const;

export function conceptLabel(token: string): string | undefined {
  const [prefix, ...rest] = token.split(":");
  if (!(prefix in KNOWN) || rest.length === 0) return undefined;   // ignore, never throw
  return rest.join(":");
}
```

Note rendering with a safety net for copy drift:

```tsx
const key = `reports.notes.${report.metrics.noteKey}`;
const localised = i18n.exists(key, { ns: "parent" })
  ? t(key, { ns: "parent", ...report.metrics.noteParams })
  : report.note;                 // the server's rendered English fallback
```

Week ranges through `lib/format.ts`, never string-built:

```ts
export function formatWeekRange(weekStart: string, locale: Locale): string {
  const start = new Date(weekStart);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).formatRange(start, end);
}
```

(`formatRange` needs `Intl.DateTimeFormat` support that M03 already verified on Android; if the polyfill path was taken there, confirm `formatRange` exists in it and fall back to two formatted dates joined by an en dash if not.)

## Step-by-Step Plan

1. Read `packages/types/src/api/reports.ts` and the web `features/reports/` files. (~15 min)
2. Write `lib/reports-api.ts` with per-report parsing and a longer timeout; call it against the dev server for a child with and without reports. (~25 min)
3. Add `formatWeekRange` to `lib/format.ts` with its test, including the polyfill fallback if M03 took that path. (~25 min)
4. Build `ConceptTokens` with the unknown-prefix tolerance and its test. (~20 min)
5. Build `ReportCard` with the full stat grid, the null-accuracy branch, badge chips and the note bubble with its fallback; test each. (~50 min)
6. Build `PastWeeksList` and the `[weekStart]` detail route. (~30 min)
7. Assemble the reports screen with the child switcher, the "putting this week together" state, cold-start handling and the empty state. (~35 min)
8. Wire the entry points from M26's navigation and "Open report". (~10 min)
9. Device pass: a child with several weeks of seeded data and a brand-new child, EN and BN (check Bengali numerals and the week range), phone and tablet, TalkBack across the stat grid, and one load for a week the job has not yet generated (dev runs no scheduled job, so that is the default there) to see the generation state. (~35 min)
10. `pnpm lint && pnpm typecheck && pnpm --filter mobile test`; commit; update the tracker. (~15 min)

## Acceptance Criteria

- [ ] The screen reads `GET /api/children/:id/reports` using the schemas from `packages/types` — no locally declared report shape — and one unparseable report never blanks the screen.
- [ ] `quizAccuracy === null` renders explanatory copy, never "0%".
- [ ] New letters, words and numbers show counts **and** the actual tokens; an unrecognised prefix is skipped without breaking the list.
- [ ] The encouraging note renders localised from `noteKey`/`noteParams`, falling back to the server's English `note` when the key is missing from the bundle.
- [ ] Week ranges are locale-formatted, never ISO strings or string-concatenated dates.
- [ ] Active days render as a shape row **and** a number ("5 of 7"), announced correctly by a screen reader.
- [ ] Past weeks list newest first and each opens that week's card with a working back gesture.
- [ ] A child with no completed weeks sees a warm explanation of when their first report arrives.
- [ ] A load that triggers the server's backstop generation shows the generation state rather than appearing broken, and no client timeout cuts it short.
- [ ] Switching children reuses M26's switcher and refetches.
- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm --filter mobile test` pass.

## Out of Scope

- Generating reports, or calling `/api/admin/jobs/weekly-reports`. The weekly job's, bearer-secret protected, and an `/api/admin/*` path mobile never calls (D1).
- Writing the note. Until 2026-12-16 this read "LLM-written notes" — the server kept the note deterministic behind `selectNote`. Spec 49 swaps that producer for an AI note from aggregates with the template as fallback; the client only renders whichever it receives and never calls a model.
- PDF export, email or sharing a report. Sharing a child's data needs a privacy decision first.
- Charts. Same reasoning as M26 — the web plan defers them to Phase 2.
- Push notifications when a new report is ready — out of scope for the plan (§3.2).
