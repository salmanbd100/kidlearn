# 44 — Explainer Cards Replace Lesson Video

> **Estimated effort:** 11–13 hours, in three phases that each ship as their own pull request (see
> Step-by-Step Plan): A — payload, migration, server and API (4 h); B — the student `ExplainStep` and
> diagram renderers (4 h); C — admin card editor, video removal, seed, copy, and the `MediaKind`
> cleanup migration (3–5 h).
> **Depends on:** 42 Phase A (`CLASS_*` fixtures), 43 Phase B (`ReadAloudButton`, `useReadAloud`,
> optional payload audio). Independent of 45.
> **Requirement IDs:** FR-LSN-02, FR-LSN-06, FR-LSN-07, FR-I18N-01, FR-CMS-02, FR-CMS-05 (diagram
> preview), FR-AI-07 (publish provenance), NFR-PERF-02, NFR-A11Y-01, NFR-SCALE-02. FR-AI-06 is
> retired by this file. Decision of record: requirements §12 resolution 10.
> **Source:** the v2.0 replan of 2026-12-16 — video is the most expensive and least maintainable
> part of the content pipeline; a lesson's second step becomes 3–6 illustrated explainer cards.
> **Status tracking:** update [`00-progress-tracker.md`](./00-progress-tracker.md) when starting/finishing

## Goal

Replace lesson step 2, a narrated 1–3 minute video, with **Explain**: 3–6 cards, each a short text
(≤ 60 words) with an illustration or a data-driven diagram, optional narration with the story
reader's word highlighting, and an optional key term. Cards are a **versioned JSON payload on
`Lesson`**, validated by a shared Zod schema and drawn by a generic engine — the same
"content-as-data" pattern as activities and quizzes, so new lessons are data, not code.

Remove video as a product concept everywhere — types, API, player, admin, seed, copy — while keeping
Cloudinary's `video` **resource type**, which is how Cloudinary stores audio.

The step stays the second of five and keeps its index, so progress, resume and the server's
step-order rules do not change.

## Context & Current State

### The video, end to end — every file checked

| Layer | File | What it holds |
| --- | --- | --- |
| Schema | `packages/db/prisma/schema.prisma` `LessonTranslation.videoAssetId`, `videoPosterAssetId` (relations `"LessonVideo"`, `"LessonVideoPoster"`) and their back-relations on `MediaAsset`; `enum MediaKind { video audio image }`; `enum LessonStep { intro video activity quiz reward }` | |
| Domain | `packages/types/src/domain/progress.ts:4–10` `LESSON_STEPS` | `"video"` second of five |
| Primitives | `packages/types/src/primitives.ts:19` `ASSET_KINDS = ["image", "audio", "video"]` | |
| Child API | `packages/types/src/api/content.ts:108–131` `LessonAssetFallbacksSchema.{videoUrl,videoPosterUrl}`, `LessonDetailSchema.{videoUrl,videoPosterUrl}` | |
| Admin API | `packages/types/src/api/admin-content.ts:131` `AdminLessonTranslationSchema.videoAssetId`; `admin-ai.ts:184` `AiJobAssetSchema.kind` enum incl. `"video"` | |
| Server, child | `apps/server/src/modules/content/content.service.ts:91–92,383–384,417–422,515–520` | resolves per-locale video and poster with English fallback |
| Server, admin | `modules/admin/content/content.service.ts:68,416,426,436,512,554` (edit), `:647–672` (publish guard collects `videoAsset`/`videoPosterAsset` `aiJobId`s); `modules/admin/admin-content.schema.ts:33` | |
| Server, media | `modules/admin/media/media.service.ts:20` `ALLOWED_UPLOAD_FORMATS.video = "mp4,webm,mov"`; `:111–114` `resourceTypeFor(kind)` → `"video"` for audio **and** video | |
| Progress | `modules/progress/lesson-progress.service.ts:31,55,175,203` — index-based order (`STEP_OUT_OF_ORDER`), `STEP_BEFORE_COMPLETION = "activity"` | never required video evidence |
| OpenAPI | `openapi/components.ts`, `examples.ts`, `paths/{content,progress,admin-content,admin-media}.ts` | |
| Web, player | `features/lesson/LessonPlayer.tsx:37,48` (`video: VideoStep`), `steps/VideoStep.tsx`, `steps/VideoControls.tsx` (+ tests), `asset-fallback.ts:10–11`, `use-preload-next-step.ts:8,17,51` (excludes video from preload) | |
| Web, admin | `app/(admin)/admin/media/VideoWorkflowCallout.tsx`, `AttachDialog.tsx:29–39,132,212` (`"lesson-video"` target), `UploadDialog.tsx`, `MediaScreen.tsx`, `page.tsx`; `features/admin/media/MediaPicker.tsx`; `curriculum/_components/LessonForm.tsx:238–243` (per-locale video field); `ai-queue/[id]/AiJobDetailScreen.tsx` | |
| Admin guide | `features/admin/guide/{ContentTreeDiagram,LessonStepper,WithoutGemini}.tsx` | |
| i18n | `packages/i18n/locales/{en,bn}/lesson.json` `steps.video` ("Watch"), `video.*`; `site.json:171–172,275,279` | |
| Seed | `packages/db/prisma/seed.ts:491–531,621–685` (`/dev/letter-a.{en,bn}.mp4`, `kind: "video"`); `journey.ts:5,42,599–679,760–817`; `apps/web/public/dev/letter-a.{en,bn}.mp4`, `public/dev/README.md`; `apps/web/scripts/generate-dev-media.sh` | |

### What already exists to reuse

- **Publish provenance over payload URLs.** `content-status.service.ts` `readPayloadAssets()`
  walks every `url` key in a JSON payload, looks each up in `MediaAsset` (`@@index([url])`), returns
  the `aiJobId`s for the FR-AI-07 check and the URLs not in the library for `UNREGISTERED_ASSET`.
  `readQuizGuard` and `readActivityGuard` use it. The explainer payload needs exactly this — no
  foreign keys from cards to assets.
- **Reading old payloads.** `packages/types/src/versioning.ts` `migratePayload` + `lenient()` — writes
  strict, reads lenient — as `definition`/`schemaVersion` on activities and quiz questions.
- **Follow-along narration.** `NarrationTimingsSchema` (`packages/types/src/api/stories.ts:31–45`) and
  `features/stories/reader/NarratedText.tsx` (word highlight from `elapsedMs`), `StoryPageView.tsx`
  for page layout.
- **Read-aloud.** `ReadAloudButton` and `useReadAloud` from file 43.

### Decision received during planning

The plan of record put the payload on `LessonTranslation`. **It goes on `Lesson`** (coordinator
decision, 2026-12-16, recorded in `database-design.md`): card text is `LocalizedTextSchema`, as in
quiz and activity payloads, so structure, images and diagrams are shared across languages and the
schema itself enforces language parity. `LessonTranslation` only loses its two video columns.

## Decisions

| # | Decision | Why | Rejected alternative |
| --- | --- | --- | --- |
| D1 | `Lesson.explainer Json?` + `Lesson.explainerSchemaVersion Int @default(1)` | One language-neutral payload; parity by schema; same pattern as `Activity.definition` | Per-translation column — two card decks drift apart (above) |
| D2 | `LessonStep.video` → `explain` by `ALTER TYPE … RENAME VALUE` | Stored progress rows keep meaning; `LESSON_STEPS` keeps length 5 and every index; no progress logic changes | New value + data migration — rewrites rows for nothing |
| D3 | The step completes when the child **reaches the last card** and taps Next; no per-card evidence is sent | The server never required video evidence; FR-LSN-02 says reaching the last card | Per-card `step_complete` events — chatter with no reader |
| D4 | Diagrams are a closed set of five declarative kinds rendered as SVG in the engine | Graphics without hand-drawn assets; JSON is safe for AI to emit and for a reviewer to read; mobile renders the same spec with `react-native-svg` (M15) | Free SVG in the payload — an XSS surface and unreviewable |
| D5 | Every card has an `image` **or** a `diagram`, except `layout: "example"` which may have neither | FR-LSN-02 "with an illustration or a data-driven diagram"; worked examples are text-first | Both optional — a deck of text walls |
| D6 | Drop `MediaKind.video` in a **second** migration, after a script has removed unreferenced video assets; the migration refuses to run while any remain | Postgres cannot drop an enum value with rows using it; deleting asset rows is a data decision an operator should see | Delete in the migration silently — the Cloudinary files would be orphaned with no list |
| D7 | Keep `resourceTypeFor` returning `"video"` for audio; only `ALLOWED_UPLOAD_FORMATS.video` goes | Cloudinary stores audio under its `video` resource type | Rename the resource type — breaks every stored audio URL |
| D8 | For one release, the progress schema accepts the step name `"video"` and maps it to `"explain"` | A web bundle from before the deploy, still open on a tablet, would otherwise 400 on its next step report | Hard switch — a child mid-lesson during a deploy loses progress |

## Detailed Requirements

### Requirement 1 — The payload (Phase A)

New `packages/types/src/lesson/explainer.ts` (and `lesson/diagram.ts`), exported from `index.ts`:

```ts
export const EXPLAINER_CARD_BOUNDS = { min: 3, max: 6 } as const;
export const EXPLAINER_BODY_MAX_WORDS = 60;
export const EXPLAINER_LAYOUTS = ["image-left", "image-top", "diagram", "example"] as const;

const NarrationRefSchema = z.object({
  audio: AudioAssetRefSchema,
  timings: NarrationTimingsSchema.optional(),   // same shape the story reader highlights from
}).strict();

export const ExplainerCardSchema = z.object({
  id: z.string().min(1),
  layout: z.enum(EXPLAINER_LAYOUTS),
  title: LocalizedTextSchema,
  body: LocalizedTextSchema,                      // ≤ 60 words per locale (refinement)
  image: ImageAssetRefSchema.optional(),          // alt required for cards (refinement)
  diagram: DiagramSpecSchema.optional(),
  narration: z.object({ en: NarrationRefSchema.optional(), bn: NarrationRefSchema.optional() })
    .strict().optional(),
  keyTerm: LocalizedTextSchema.optional(),
}).strict().superRefine(/* D5, word count, alt text, layout ↔ content */);

export const ExplainerSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  cards: z.array(ExplainerCardSchema).min(3).max(6),
}).strict().superRefine(/* unique card ids */);

export const EXPLAINER_MIGRATIONS: PayloadMigrations = {};
export function readExplainer(json: unknown) { /* migratePayload + lenient(ExplainerSchema).safeParse */ }
```

- Word count: split on Unicode whitespace after trimming, per locale; Bangla counts the same way.
- `layout: "diagram"` requires `diagram`; `image-left`/`image-top` require `image`; `example` allows
  neither (D5). An image needs `alt` in both locales (screen readers and the illustrator).
- Move `NarrationTimingsSchema` and `NarrationSpanSchema` from `api/stories.ts` to a shared module
  (`primitives.ts` or `domain/narration.ts`) and re-export from `stories.ts` so nothing breaks; the
  span offsets index into the card's `body` for that locale.

`DiagramSpecSchema` — a discriminated union on `kind`, every array bounded:

| `kind` | Fields | Bounds |
| --- | --- | --- |
| `number-line` | `min`, `max`, `step`, `marks?: number[]`, `jumps?: { from, to }[]`, `highlight?: number[]` | `max - min ≤ 100`, ≤ 21 ticks, ≤ 6 jumps |
| `ten-frame` | `frames: 1 \| 2`, `filled: number`, `colourSplit?: number` | `0 ≤ filled ≤ 10 × frames` |
| `fraction-bar` | `parts`, `shaded`, `compareWith?: { parts, shaded }` | `2 ≤ parts ≤ 12`, `0 ≤ shaded ≤ parts` |
| `labelled-image` | `image: ImageAssetRef`, `labels: { x, y, text: LocalizedText }[]` | `x, y ∈ [0, 1]`, 1–6 labels |
| `bar-chart` | `bars: { label: LocalizedText, value }[]`, `max?`, `unit?: LocalizedText` | 2–6 bars, `0 ≤ value ≤ max ≤ 1000` |

Every diagram carries an optional `caption: LocalizedText` used as its accessible name; without it
the renderer builds one from the data ("Number line from 0 to 10, jumps from 3 to 7").

Tests (`lesson/explainer.test.ts`, `diagram.test.ts`): each kind's valid and boundary-invalid case;
61 words fails; a missing `bn` fails (parity); `diagram` layout without a diagram fails; duplicate
card ids fail; `readExplainer` drops an unknown key from a newer version. A fixture in
`__fixtures__/explainer.ts` is reused by server and web tests.

### Requirement 2 — Migration 1 (Phase A)

`<ts>_explainer_cards`:

```sql
ALTER TYPE "LessonStep" RENAME VALUE 'video' TO 'explain';
ALTER TABLE "Lesson" ADD COLUMN "explainer" JSONB,
                     ADD COLUMN "explainerSchemaVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "LessonTranslation" DROP COLUMN "videoAssetId", DROP COLUMN "videoPosterAssetId";
```

- Prisma generates the FK drops with the columns; review them. `MediaAsset` loses `lessonVideos`
  and `lessonVideoPosters`.
- `MediaKind.video` **stays** in this migration (D6).
- Existing lessons get `explainer = NULL`. A published lesson with no explainer still plays: the
  Explain step is skipped by the player as an empty step completes (Req. 5) — so the deploy never
  breaks a live lesson. Publishing a lesson **from now on** requires a valid explainer (Req. 4).

### Requirement 3 — Child API (Phase A)

- `domain/progress.ts`: `LESSON_STEPS = ["intro", "explain", "activity", "quiz", "reward"]`.
  `progress.schema.ts` (server) accepts `"video"` and maps it to `"explain"` (D8), with a dated
  comment and a tracker follow-up to remove it after one release.
- `api/content.ts`: remove `videoUrl`, `videoPosterUrl` and the two fallback flags; add
  `explainer: ExplainerSchema.nullable()` to `LessonDetailSchema`. `assetFallbacks` keeps
  `introAudioUrl`.
- `content/content.service.ts`: drop the video/poster selects and `pickLocale` calls; select
  `explainer`, return `readExplainer(row.explainer)` — on a parse failure, log and return `null` as
  the service already does for a corrupt activity (`activity: null` comment at `content.ts:131`).
- `content.service.db.test.ts`: a published lesson returns its explainer; a corrupt one returns
  `null` and logs; a lesson without one returns `null`.
- `lesson-progress.service.ts`: **no logic change** (D2); its tests rename `"video"` → `"explain"` in
  step literals only. Add one route test for the D8 alias.
- OpenAPI: `paths/content.ts` and `paths/progress.ts` descriptions, `components.ts` registrations,
  `examples.ts` lesson example with a three-card explainer (parsed against `LessonDetailSchema` by
  the examples test). Lesson-detail route tests pass `assertContract` with the new shape.

### Requirement 4 — Admin API and publish guard (Phase A)

- `api/admin-content.ts`: `AdminLessonTranslationSchema` loses `videoAssetId`; `AdminLessonSchema`
  gains `explainer: ExplainerSchema.nullable()`.
- `admin/admin-content.schema.ts:33`: remove `videoAssetId`; the lesson create/update body accepts
  `explainer: ExplainerSchema.nullable().optional()` (strict write, as for activity definitions).
- `admin/content/content.service.ts`: write `explainer` and `explainerSchemaVersion`; remove every
  `videoAssetId` line listed above. In the lesson branch of the guard (`:647–672`) replace the
  video/poster asset selects with `readPayloadAssets([row.explainer])` and fold its `aiJobIds` and
  `unregisteredUrls` into the lesson guard, so `AI_REVIEW_REQUIRED` and `UNREGISTERED_ASSET` cover
  card images and narration.
- Publishing a lesson whose `explainer` is `null` or fails `readExplainer` answers
  `409 EXPLAINER_REQUIRED`. Draft saves accept `null`.
- `api/admin-ai.ts:184` `AiJobAssetSchema.kind` → `AssetKindSchema` (image, audio).
- OpenAPI `paths/admin-content.ts` and examples updated; new error code listed in the publish
  operation's description.
- `content.routes.test.ts` (admin): publish without explainer → 409; with an explainer whose image is
  a library asset from an unapproved job → `AI_REVIEW_REQUIRED`; with a non-library URL →
  `UNREGISTERED_ASSET`. The guard's URL lookup is a real query — cover the three cases in a
  `*.db.test.ts` (the stubbed admin content suite cannot prove the `url in` lookup).

### Requirement 5 — Student `ExplainStep` and diagrams (Phase B)

New files:

```
features/lesson/steps/ExplainStep.tsx       the step: card pager, Next/Back, completion on last card
features/lesson/explainer/ExplainerCard.tsx layouts image-left | image-top | diagram | example
features/lesson/explainer/diagrams/{NumberLine,TenFrame,FractionBar,LabelledImage,BarChart}.tsx
features/lesson/explainer/diagrams/registry.ts   kind → component, `satisfies Record<DiagramKind, …>`
features/lesson/explainer/describe-diagram.ts    accessible name when no caption
```

- `LessonPlayer.tsx`: `explain: ExplainStep` replaces `video: VideoStep`. An empty or `null`
  explainer completes the step immediately (Req. 2).
- Text: `title` in `--font-display`, `body` at the 18px floor with a readable measure (file 43).
  `NarratedText` renders `body` with highlighting when the locale has narration with timings.
- `ReadAloudButton` per card with the locale's narration URL; auto-plays when `useReadAloud()` is on;
  hidden when the card has no narration for the locale (FR-QUIZ-05's rule, applied to cards).
- `keyTerm` shown as a highlighted chip under the body.
- Diagrams: pure SVG from props, `role="img"` with an accessible name, colours from semantic tokens
  only (`fill-primary`, `stroke-foreground`…), no raw hex (`design.md` "Diagrams (spec 44)"). Motion
  only on `transform`/`opacity` and off under `useIsMotionReduced`.
- Navigation: swipe and Next/Back buttons (`BigButton` for Next, 48px floor for Back); dots show
  position; the last card's Next completes the step via the existing step-complete path.
- `use-preload-next-step.ts`: preload the explainer's card images while the intro plays; remove the
  video branches and the video file-extension exclusion (keep audio excluded).
- `asset-fallback.ts`: remove the `video` case.
- Delete `VideoStep.tsx`, `VideoControls.tsx` and their tests.
- `lesson.json` (en + bn): `steps.video` → `steps.explain` ("Learn" / "শিখি"); remove `video.*`; add
  `explain.next`, `explain.back`, `explain.cardOf` ("Card {{current}} of {{total}}"), `explain.keyTerm`.
- Tests: each diagram renders its spec (snapshot of SVG structure, not pixels) and its accessible
  name; `ExplainStep` completes only from the last card; read-aloud on/off; a card without narration
  shows no speaker; `LessonPlayer.test.tsx` walks intro → explain → activity.

### Requirement 6 — Admin card editor and video removal (Phase C)

- `curriculum/_components/LessonForm.tsx`: remove the per-locale video field (`:238–243`); add an
  **Explainer** section (lesson-level, not per locale tab) with a card list editor in
  `features/admin/editors/ExplainerEditor.tsx` + `explainer-draft.ts`, following
  `QuizQuestionEditor`/`quiz-draft.ts`'s pattern: add/remove/reorder cards (3–6), layout select,
  `LocaleTabs` for title/body/keyTerm with a live word count, image via `MediaPicker` (image kind
  only), a diagram sub-form per kind, issues mapped from the Zod error paths. A live preview renders
  `ExplainerCard` — the same component the child sees (FR-CMS-05).
- `ai-queue/[id]/AiJobDetailScreen.tsx`: render a lesson job's explainer with `ExplainerCard`
  previews and diagrams; drop video asset rendering.
- Media: delete `VideoWorkflowCallout.tsx`; remove the `"lesson-video"` target from `AttachDialog`
  (`:29–39,132,212`) and its tests; `UploadDialog`/`MediaScreen`/`MediaPicker` stop offering a video
  kind (filter from `ASSET_KINDS`).
- Server media: `ALLOWED_UPLOAD_FORMATS` loses `video`; `resourceTypeFor` unchanged (D7) with its
  comment saying why. `media.routes.test.ts`: a `kind: "video"` upload-signature request is a 400.
- `primitives.ts:19`: `ASSET_KINDS = ["image", "audio"]` — lands **with migration 2** below, since
  the Prisma `MediaKind` type and this tuple must agree.
- Admin guide components (`ContentTreeDiagram`, `LessonStepper`, `WithoutGemini`) and `site.json`
  lesson-step prose (`:171–172`, `:275`, `:279`) describe explainer cards; en + bn together.

### Requirement 7 — Purge and migration 2 (Phase C)

1. `apps/server/src/scripts/purge-video-assets.ts` (`pnpm --filter server purge:video-assets`),
   dry-run by default: lists every `MediaAsset` with `kind = 'video'`, its URL and Cloudinary public
   id, and with `--apply` deletes the rows (not the Cloudinary files). After migration 1, nothing
   references them.
2. `<ts>_drop_media_kind_video`: a `DO` block that raises
   `'MediaAsset rows with kind=video remain — run purge:video-assets'` if any exist; then the
   create-new-type / alter / drop / rename sequence for `MediaKind` (as file 42 does for
   `GradeLevel`).
3. `runbook.md`: a dated entry — run the purge (dry run, then `--apply`) on dev and prod before
   deploying migration 2, and delete the listed files from Cloudinary by hand.

### Requirement 8 — Seed and dev media (Phase C)

- `seed.ts`, `journey.ts`: remove video and poster assets; give every walkable dev lesson a 3–4 card
  explainer using at least three diagram kinds across the set (number-line and ten-frame on the
  Ocean World maths lesson, labelled-image on a Space World science lesson, image cards elsewhere)
  and one card with `en` narration (silent `cdn.kidlearn.test` audio, as `journey.ts`'s header
  explains) so the fallback and the hidden-speaker paths are both walkable.
- Delete `public/dev/letter-a.{en,bn}.mp4`; update `public/dev/README.md` and
  `scripts/generate-dev-media.sh` to stop producing video.
- Seed twice, no diff.

## Step-by-Step Plan

### Phase A — Payload, migration 1, API (4 h, PR 1)

1. Branch from `dev`. Payload schemas TDD (Req. 1).
2. Migration 1 (Req. 2); `pnpm db:generate`.
3. Child API + progress alias + OpenAPI (Req. 3). Admin API + publish guard + db test (Req. 4).
4. Temporarily keep `VideoStep` rendering nothing for `explain` so the web builds — or land Phase B
   in the same PR if it stays reviewable. Do not merge Phase A with a broken player.

### Phase B — Player (4 h, PR 2)

5. Diagram components and registry, then `ExplainerCard`, then `ExplainStep`; delete video steps.
6. Manual: walk a seeded lesson at 360/768px in `en` and `bn`, read-aloud on and off, reduced motion.

### Phase C — Admin, cleanup, seed, copy (3–5 h, PR 3)

7. `ExplainerEditor` with preview; AI queue preview; media video removal.
8. Seed and dev media; `site.json`, `lesson.json`, admin guide copy.
9. Purge script, migration 2, `ASSET_KINDS`, runbook entry.
10. `rg -n -i "video" apps packages --glob '!**/node_modules/**'` returns only Cloudinary
    resource-type lines and their comments.

## Acceptance Criteria

- [ ] `pnpm verify` green and `gates` green on each PR; each targets `dev`.
- [ ] `ExplainerSchema` enforces 3–6 cards, ≤ 60 words per locale, both locales, image-or-diagram per
      layout, and the five diagram kinds with their bounds.
- [ ] `LessonStep` holds `explain` in place of `video`; existing progress rows read unchanged; a
      `"video"` step report from an old bundle is accepted as `explain`.
- [ ] `GET /api/content/lessons/:id` returns `explainer` and no video fields under `assertContract`.
- [ ] Publishing a lesson without a valid explainer → `409 EXPLAINER_REQUIRED`; an explainer image
      from an unapproved AI job → `AI_REVIEW_REQUIRED`; a non-library URL → `UNREGISTERED_ASSET`.
- [ ] A child completes Explain by reaching the last card; resume after a reload lands on Activity
      when Explain was completed.
- [ ] Each diagram has an accessible name and uses only semantic tokens.
- [ ] Admins can author, reorder and preview cards; the AI Queue previews them.
- [ ] No video upload, attach target, player or copy remains; audio still uploads under Cloudinary's
      `video` resource type.
- [ ] Migration 2 refuses to run while video assets remain, and runs clean after the purge.

## Testing

- **Unit:** payload and diagram schemas; `readExplainer`; `describe-diagram`; `explainer-draft`
  issue mapping.
- **Route + contract:** lesson detail, admin lesson CRUD, publish error codes, progress alias.
- **`*.db.test.ts`:** publish guard over explainer URLs (Req. 4); migration 2's guard (insert a video
  asset, expect the `DO` block to raise) if the harness supports running a migration, otherwise a
  recorded manual check.
- **Web (RTL):** each diagram; `ExplainerCard` layouts; `ExplainStep` navigation, completion and
  read-aloud; `ExplainerEditor` add/reorder/remove and word-count issue.

## Out of Scope

- AI generation of explainer cards, card illustrations and card narration (file 46).
- Word timings from TTS (file 46 decides whether the TTS adapter returns timepoints).
- Mobile `ExplainStep` (`implementation-mobile/M15-intro-and-explainer-steps.md`).
- Key terms in the weekly report (file 49 reads `keyTerm`).

## Open Questions for Review

1. Remove the D8 `"video"` alias after one release, or keep it until the mobile app ships?
2. Should a lesson already published without an explainer be unpublished by the migration, or stay
   live with an empty Explain step until an admin adds cards (Req. 2 chooses the latter)?
