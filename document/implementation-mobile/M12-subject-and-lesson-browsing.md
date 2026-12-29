# M12 — Subject & Lesson Browsing

> **Estimated effort:** 2–3 hours
> **Depends on:** M11, web 54 (subjects replace worlds)
> **Requirement IDs:** FR-CURR-01, FR-CURR-02, FR-CURR-05, FR-PROF-03
> **Status tracking:** update `M00-progress-tracker.md` when starting/finishing

## Goal

Let a child open a subject and pick a lesson: the subject screen showing its topics and their lessons as tiles, and the tap that starts a lesson.

## Context & Current State

- The read API is complete and already filters for the child. All of these sit behind `requireParent` + `requireActiveChild` (mounted in `apps/server/src/modules/index.ts`) and none is consent-gated; without an active child they answer `403 FORBIDDEN` "No active child profile":
  - `GET /api/content/home` — the subjects (M11 consumes it).
  - `GET /api/content/subjects/:id/lessons` — `SubjectLessonsResponseSchema`: `{ subject: SubjectSummarySchema, topics: SubjectTopicLessonsSchema[] }`, each topic (`id`, `slug`, `name`, …) carrying its `lessons: SubjectLesson[]` (a `LessonListItem` plus `completed`). This is the subject screen's single call. A subject outside the child's class is a `404`.
  - `GET /api/content/subjects`, `…/subjects/:id/topics` and `…/topics/:id/lessons` return one level at a time; **web has no screen on them** — they are not used here.
  - `GET /api/content/lessons/:id` — `LessonDetailResponseSchema`: `{ lesson: LessonDetail }`.
  - `GET /api/content/stories` and `/stories/:id` — M22.
- **Curriculum after the retarget (2026-12-16, spec 42):** subjects follow the Bangladesh NCTB primary syllabus — Bangla, English, Mathematics (Class 1–5), Primary Science and Bangladesh & Global Studies (Class 3–5) — with topics named after the NCTB textbook chapters (FR-CURR-01). Social Skills is retired. General Knowledge (Class 1–5) is KidLearn's own. A Class 1–2 child sees no Science or BGS topics at all, because the server filters by class. Topic names can be longer than the old Nursery/KG ones; a tile title wraps to two lines rather than truncating.
- Filtering is the server's job: `content.service` returns only `status = "published"` rows, with names and titles already resolved to the child's `preferredLanguage`. The client must not re-filter, and must not assume a lesson is missing because of a bug — an empty topic is a legitimate content state.
- `LessonListItem.progress` is a reserved `null` and so are `thumbnailUrl`, `durationEstimateSec` and `nameAudioUrl`, but the subject endpoint adds `completed` and `thumbnail` (an image, a diagram or `null`) to each lesson. Web's `LessonTile` shows that picture, marks finished lessons "Done!" and points at the next one; nothing is locked (web 52). Per-lesson progress is `GET /api/progress/lessons/:id` and is the player's resume point (M13), not a list concern. Do not fire one progress call per lesson.
- `packages/types` gives `SubjectTopicLessonsResponse`, `LessonListItemResponse` (`id`, `slug`, `title`, `sortOrder` + the reserved nulls), `TopicSummaryResponse`, and `LessonDetailResponse`.
- Web counterparts: `apps/web/app/(student)/subject/[subjectId]/SubjectScreen.tsx`, and `apps/web/features/content/content-api.ts` and `LessonTile.tsx` (the web player fetches the lesson itself; mobile fetches on tap and hands the payload on).
- M11 gives `lib/content-api.ts`, `lib/subject-theme.ts` (over the shared `subjectGradientColours`) and the waypoint visual language. M04 gives `useApi` and the network states. M10 gives the `ParentCorner` lock on this screen.
- design.md §6: no horizontal scroll except intentional carousels; both orientations; thumb-zone placement. §7 (spec 43): ≥48px targets, ≥18px text.

## Detailed Requirements

1. **Extend `lib/content-api.ts`** with `getSubjectLessons(subjectId)` and `getLesson(id)`. `getLesson`'s `ApiResult` failure must preserve `code` (M04 already does) for the caller to branch on. `getLesson` opts into M04's `parseWith` with the `{ lesson: LessonDetailSchema }` payload — the lesson carries versioned activity/quiz JSONB, the boundary M04 parses at.
2. **Subject screen** (`app/(student)/subject/[subjectId].tsx`) — one `getSubjectLessons` call. Renders the subject's colours from `palette` (M11's `subjectGradientColours`), then each topic as a labelled section with its lessons as large `IconTile`s in a vertical flow. A tile carries the lesson's `thumbnail` (the subject's `mascot` when it is `null`) and the title; the title is always visible.
3. **No invented state.** The list carries no completion or lock data, so tiles have neither. Sequential gating and completion markers are product/server decisions; if wanted, add the requirement to `document/project-requirement-details.md` and a list-level field to the API first.
4. **Starting a lesson.** Tapping a tile calls `getLesson(id)`:
   - `ok` → stash the detail in `lib/lesson-cache.ts` and navigate to `/(student)/lesson/[id]` (M13), so the player does not re-request it.
   - `404 NOT_FOUND` → refresh the subject data; the content was unpublished while the child looked at it.
   - `403 FORBIDDEN` → nothing local; M04's `onForbidden` re-reads the session and the guard returns the child to the picker.
   - `429 RATE_LIMITED` → no retry; the M04 listener's toast, and the tile stays tappable.
   - network/cold start → `KidRetry` / `ColdStartNotice`.
5. **Scroll and layout.** Vertical scroll only (design.md §6); landscape lays tiles in a wrapped row rather than shrinking them below target size.
6. **Empty content.** A subject with no published lessons → a warm `EmptyState` ("More adventures soon!") — the normal state of a fresh database.
7. **Prefetch politely.** Do **not** prefetch `getLesson` — its payload carries the lesson's activity and quiz JSONB, and the child opens one lesson of many.
8. **Read-aloud keys** for topic labels, ready for M14 (played on demand, or on arrival when the child's read-aloud is on).
9. **Tests** (`app/(student)/subject/[subjectId].test.tsx`, `lib/content-api.test.ts`): renders one tile per lesson grouped under its topic; tapping a tile with a 200 stashes the detail and navigates; a 404 refetches the subject; an empty subject renders the empty state.

## Technical Approach & Suggestions

```
apps/mobile/lib/content-api.ts                      # extended
apps/mobile/lib/content-api.test.ts
apps/mobile/lib/lesson-cache.ts                    # one-entry handoff to the player (M13)
apps/mobile/app/(student)/subject/[subjectId].tsx
apps/mobile/app/(student)/subject/[subjectId].test.tsx
apps/mobile/components/student/LessonTile.tsx
apps/mobile/components/student/TopicSection.tsx
```

Branch on the error code, never the message:

```tsx
async function openLesson(lessonId: string) {
  const result = await getLesson(lessonId);

  if (result.ok) {
    stashLesson(lessonId, result.data.lesson);
    router.push({ pathname: "/(student)/lesson/[id]", params: { id: lessonId } });
    return;
  }

  if (result.error.code === "NOT_FOUND") {
    void refetch();
    return;
  }
  setRetry(result.error);
}
```

Pass the fetched detail forward so the player does not double-fetch. `expo-router` params are strings, so hold the payload in a small module-level cache keyed by lesson id rather than serialising it into the URL:

```ts
// apps/mobile/lib/lesson-cache.ts — a handoff, not a cache layer.
// One entry, cleared when the player mounts. Do not grow this into a data store.
let pending: { id: string; detail: LessonDetailResponse } | undefined;
export function stashLesson(id: string, detail: LessonDetailResponse) { pending = { id, detail }; }
export function takeLesson(id: string): LessonDetailResponse | undefined {
  if (pending?.id !== id) return undefined;
  const { detail } = pending;
  pending = undefined;
  return detail;
}
```

Use `SectionList` (or a `FlatList` per topic) rather than `.map()`: it is the RN idiom for a list that can grow.

## Step-by-Step Plan

1. Extend `lib/content-api.ts` with the two calls and their tests (mocked `apiFetch`), checking that `getLesson`'s failure retains `status` and `code`. (~25 min)
2. Build `LessonTile` and `TopicSection`, with tests for target size and press. (~35 min)
3. Build the subject screen with a single `getSubjectLessons` call, the subject palette background, and all four network states. (~40 min)
4. Add `openLesson` with the 200 / 404 / network branches and the `lesson-cache` handoff; test each branch. (~35 min)
5. Device pass with seeded content: portrait and landscape, a subject with one lesson and a subject with none. (~30 min)
6. `pnpm lint && pnpm typecheck && pnpm --filter mobile test`; open the PR and confirm `gates` with `gh pr checks`; update the tracker. (~15 min)

## Acceptance Criteria

- [ ] The subject screen renders topics and lessons from **one** `GET /api/content/subjects/:id/lessons` call — no per-lesson progress requests.
- [ ] The client applies no publish, grade or language filtering of its own; whatever the server returns is what renders.
- [ ] Tapping a lesson navigates to the player and hands over the already-fetched detail without a second request.
- [ ] A `404` refetches the subject rather than showing an error.
- [ ] The screen scrolls vertically only; every tile is ≥48px with text ≥18px.
- [ ] A subject with no lessons renders a warm, intentional empty state in EN and BN.
- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm --filter mobile test` pass, and `gates` is green.

## Out of Scope

- The lesson player itself — M13.
- Story browsing — M22.
- Completion markers, locked lessons or a progress path. The API supplies no such data (see Context); inventing it client-side would diverge from web.
- A screen per topic. The API supports it; web has no screen for it.
- Search or filtering. Not in the spec, and reading is not a skill this audience has.
- Offline content caching — out of scope for the whole plan (`document/mobile-app-plan.md` §3.2).
