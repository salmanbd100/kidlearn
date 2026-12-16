# 42 — Class 1–5 Grade Model, NCTB Curriculum Seed and Age 6–10

> **Estimated effort:** 8–10 hours, in three phases that each ship as their own pull request (see
> Step-by-Step Plan). Phase A is the migration and the test-fixture sweep; Phase B the NCTB seed and
> badges; Phase C the web, i18n and copy.
> **Depends on:** 39 (CI), 41 Phases A–B (merged — the MCP tools and prompts this file relabels).
> Nothing in 43–49 can start before Phase A: every one of them writes `CLASS_*` fixtures.
> **Requirement IDs:** FR-PROF-02, FR-PROF-03, FR-CURR-01, FR-CURR-02, FR-CURR-03, FR-WORLD-02,
> FR-WORLD-03, FR-WORLD-04, FR-GAM-04, FR-STORY-02 (class wording only), FR-SITE-01, NFR-A11Y-01
> (copy only). Decision of record: requirements §12 resolution 9.
> **Source:** the v2.0 replan of 2026-12-16 — the audience moves from Nursery/KG (ages 3–6) to
> Bangladesh NCTB Class 1–5 (ages 6–10), MVP Class 1–3.
> **Status tracking:** update [`00-progress-tracker.md`](./00-progress-tracker.md) when starting/finishing

## Goal

Make the code agree with the audience the requirements now name. `GradeLevel` becomes
`CLASS_1 … CLASS_5`, a child is 6 to 10, the curriculum the seed builds is the NCTB primary one
(Bangla, English, Mathematics for Class 1–5; Primary Science and Bangladesh & Global Studies from
Class 3), Space World is seeded and live, the badges are the FR-GAM-04 set, and every label, prompt,
OpenAPI description and piece of public copy that says "Nursery", "KG-1", "KG-2" or "3–6" says the
new thing.

This file changes **who** the product is for. It does not change **how** a child reads (sizes,
read-aloud — file 43), **what** a lesson's second step is (explainer cards — file 44) or **who writes
content** (provider routing — file 45). Keep those out of these pull requests.

## Context & Current State

### `GradeLevel` is one root, read everywhere unchanged

`enum GradeLevel { NURSERY KG1 KG2 }` (`packages/db/prisma/schema.prisma:11`) and its mirror
`GRADE_LEVELS = ["NURSERY", "KG1", "KG2"]` (`packages/types/src/api/children.ts:6`) are the only
definitions. Everything that filters by grade reads them without naming a value:

| Reader | File | What it does |
| --- | --- | --- |
| Child visibility | `apps/server/src/shared/utils/published-for-child.ts:12` | `gradeLevels: { has: child.gradeLevel }` |
| Active-child guard | `apps/server/src/shared/middleware/require-active-child.ts` | loads the child row, grade included |
| GIN indexes | `schema.prisma` Subject, Topic, Lesson, Story `@@index([gradeLevels], type: Gin)` | `has` lookups |
| Badge facts | `apps/server/src/modules/rewards/achievement.service.ts` | visible lessons per topic for the child |

So the runtime logic needs **no** change. What changes is the enum, the age bounds, every literal
value in fixtures, seed, examples and labels, and the copy.

### Age bounds

`MIN_CHILD_AGE = 3`, `MAX_CHILD_AGE = 6` (`packages/types/src/api/children.ts:66–67`), read by
`ChildProfileCreateSchema` and by the parent form's stepper. They become **6** and **10**.

### Where the literal values live — checked

`rg -l "NURSERY|KG1|KG2"` over `apps/` and `packages/` finds **60 files, 46 of them tests**. The
non-test files:

| Area | File | What it holds |
| --- | --- | --- |
| Types | `packages/types/src/api/children.ts` | `GRADE_LEVELS`, age bounds |
| Seed | `packages/db/prisma/seed.ts`, `journey.ts`, `stories.ts` | subjects, topics, lessons, stories, the dev child (`gradeLevel: "NURSERY"`, `seed.ts:310`) |
| Server prompts | `apps/server/src/modules/admin/ai/prompts/labels.ts` | `GRADE_LABELS` ("Nursery (ages 3–4)" …) |
| | `prompts/lesson.ts:6–8`, `prompts/story.ts:40`, `schemas/story.ts:65` | "aged 3 to 6", "a 3–6 year old", "READ ALOUD to a child who cannot yet read" |
| | `gemini.ts:7` | illustration `STYLE_PREFIX` "suitable for ages 3-6" |
| | `google-genai-client.ts:9` | comment "the audience is 3-6" |
| OpenAPI | `apps/server/src/openapi/examples.ts:13,23,278,292`, `paths/admin-ai.ts:65,152`, `paths/content.ts:27`, `document.ts` | example values and prose |
| Web | `features/children/profile/ChildProfileForm.tsx:28–32,50` | `GRADE_OPTIONS` (Nursery, KG-1 — "KG-2 is omitted at MVP"), default `NURSERY` |
| | `features/children/profile/ChildCard.tsx:20–23` | `GRADE_LABEL_KEYS` |
| | `features/admin/ui/admin-labels.ts:3–6` | admin `GRADE_LABELS` |
| | `app/(admin)/admin/curriculum/_components/GradeLevelPicker.tsx:9–11` | a **second** copy of the admin labels |
| | `_components/GenerateLessonDialog.tsx:61`, `app/(admin)/admin/stories/GenerateStoryDialog.tsx:46` | default `"KG1"` |
| Admin guide | `features/admin/guide/{ContentTreeDiagram,FormatGallery,LessonStepper,WritingTips,OwnAssistant,WithoutGemini}.tsx`, `guide-sections.ts` | age and grade prose |
| Nursery-only behaviour | `features/activities/use-puzzle-state.ts:39–41`, `features/admin/editors/ActivityEditor.tsx:243–250` | puzzle `prePlaced` ("how a 3×3 is made gentle enough for Nursery") |
| App metadata | `apps/web/app/layout.tsx:51` | `description: "Playful, gamified early-learning for ages 3–5."` |

The test fixtures concentrate in `apps/server/src/shared/testing/factories.ts` and
`mcp-fixtures.ts`; the other suites mostly pass a literal grade to a factory or assert a filter
value (`published-for-child.test.ts:28,33`, `require-active-child.test.ts:57,141`).

### i18n

- `packages/i18n/locales/{en,bn}/parent.json` — `form.gradeNursery`, `form.gradeKg1`,
  `form.gradeKg2`, `form.grade` ("Grade"), and `consent.intro` ("KidLearn is made for children aged
  3 to 6 …").
- `packages/i18n/locales/{en,bn}/site.json` — `home.hero.eyebrow` ("For ages 3 to 6"),
  `…facts.ages.value` ("3–6"), the lead ("children aged three to six"), and guide prose. The parity
  test in `@kidlearn/i18n` fails if a key moves in one locale only.

### The consent text is versioned

`CONSENT_VERSION = "2026-06-v1"` (`packages/types/src/api/parent.ts:7`); `hasCurrentConsent` sends
every parent back through consent when it moves, and child-data writes answer `403 CONSENT_REQUIRED`
until they accept (`apps/server/src/modules/index.ts:36`). Changing `consent.intro`'s age range is a
change to what the parent agreed to, so it bumps the version (D4).

### Seed today

`seed.ts` builds two worlds (`jungle`, `ocean` — no Space), four subjects (`language`, `mathematics`,
`science`, `social-skills`, all `["NURSERY", "KG1"]`), one topic (`alphabet`), and six badges
including `alphabet-hero` (`lessons_completed_in_topic`, topic `alphabet`) and `animal-expert`
(`quiz_correct_in_topic`, topic `animals`). `journey.ts` and `stories.ts` add walkable dev lessons
and stories, all Nursery/KG.

### Badge rules

`BADGE_RULE_TYPES` (`packages/types/src/domain/badges.ts:4`) are topic-scoped
(`lessons_completed_in_topic`, `quiz_correct_in_topic`), stories and streaks. FR-GAM-04 now names
**subject**-scoped badges "in the child's class" (Bangla Reader, English Explorer, Math Champion,
Science Star). No rule type expresses that.

## Decisions

| # | Decision | Why | Rejected alternative |
| --- | --- | --- | --- |
| D1 | New enum values `CLASS_1 … CLASS_5`; migrate by **create new type → map → drop old** | Postgres cannot drop an enum value, and three values have no one-to-one successor. Prod holds no real children yet (file 38 provisioning is in progress), so the mapping is a safety net, not a data plan | `ALTER TYPE … RENAME VALUE` three times and `ADD VALUE` twice — leaves `CLASS_1..3` meaning "former Nursery/KG", which is wrong for every row it touches |
| D2 | Every old value maps to `CLASS_1` | The youngest new class is the nearest successor of all three; a mapped dev child stays usable | Map KG2 → CLASS_1, KG1/NURSERY → delete — destroys dev data for no gain |
| D3 | Ages 6–10, stored as now; no cross-check between age and class | NCTB children repeat or skip classes; FR-PROF-02 captures both and nothing reads them together | A server rule "Class N ⇒ age N+5 ± 1" — rejects real families |
| D4 | Bump `CONSENT_VERSION` to `2026-12-v2` with the new consent copy, and include in the same text that the weekly summary note may be drafted by an AI service from totals only (FR-AI-15, file 49) | One re-consent for the whole v2 change, not two; NFR-SAFE-03 already makes the bump cheap and safe | Bump again in 49 — sends every parent through consent twice in a month |
| D5 | New badge rule type `lessons_completed_in_subject` `{ subjectSlug, count: "all" \| n }`, counted over lessons **visible to the child** (their class, published) | FR-GAM-04 is subject- and class-scoped. Reusing `publishedForChild` makes "in the child's class" automatic | One topic-scoped badge per NCTB chapter — dozens of rows per subject and wrong by definition |
| D6 | `"all"` over **zero** visible lessons is **not** earned | A Class 1 child has no Science lessons; without the guard Science Star is awarded on first activity | Hide the badge per class — a data rule, not a fact |
| D7 | Puzzle `prePlaced` leaves the editor and the renderer; the schema field stays optional and documented as deprecated | Removing a key from a strict write schema is a narrowing (NFR-SCALE-02) and needs a `SCHEMA_VERSION` bump across every payload; keeping it costs nothing and stored rows still write back | Bump `SCHEMA_VERSION` for one deprecated key |
| D8 | Subject slugs: `bangla`, `english`, `mathematics`, `science`, `bangladesh-global-studies`; `language` and `social-skills` are archived, not deleted | Lessons and badge rows may reference them in a dev or preview database; `archived` keeps referential integrity and hides them | Rename `language` → `bangla` in place — English lessons would silently become Bangla ones |

## Detailed Requirements

### Requirement 1 — Migration (Phase A)

`packages/db/prisma/migrations/<ts>_class_1_5_grade_levels/migration.sql`, hand-reviewed:

```sql
CREATE TYPE "GradeLevel_new" AS ENUM ('CLASS_1','CLASS_2','CLASS_3','CLASS_4','CLASS_5');

-- ChildProfile.gradeLevel (scalar)
ALTER TABLE "ChildProfile" ALTER COLUMN "gradeLevel" TYPE "GradeLevel_new"
  USING ('CLASS_1')::"GradeLevel_new";

-- Subject, Topic, Lesson, Story .gradeLevels (arrays): every old value becomes CLASS_1, deduplicated
ALTER TABLE "Subject" ALTER COLUMN "gradeLevels" TYPE "GradeLevel_new"[]
  USING (CASE WHEN cardinality("gradeLevels") = 0 THEN '{}' ELSE '{CLASS_1}' END)::"GradeLevel_new"[];
-- …same for Topic, Lesson, Story…

DROP TYPE "GradeLevel";
ALTER TYPE "GradeLevel_new" RENAME TO "GradeLevel";
```

- The four GIN indexes depend on the column type; drop and recreate them around the `ALTER`s if
  Postgres refuses the type change with them in place (check on a scratch database first).
- `schema.prisma` gets the new enum; `pnpm db:generate` and the server typecheck must be clean.
- Run it against a copy of the dev database with the old seed loaded and assert: no row lost, every
  array is `{}` or `{CLASS_1}`, the dev child is `CLASS_1`.
- `database-design.md` already describes the target; flip its "(spec 42)" marks to shipped.

### Requirement 2 — Types and labels (Phase A)

- `packages/types/src/api/children.ts`: `GRADE_LEVELS = ["CLASS_1", …, "CLASS_5"]`,
  `MIN_CHILD_AGE = 6`, `MAX_CHILD_AGE = 10`; the doc comment cites FR-PROF-02 and resolution 9.
- One label source per side, each `Record<GradeLevelValue, string>` so a missing class is a compile
  error:
  - server `prompts/labels.ts`: `CLASS_1: "Class 1 (age 6)"` … `CLASS_5: "Class 5 (age 10)"`;
  - web `features/admin/ui/admin-labels.ts`: `"Class 1"` …; **delete** the duplicate map in
    `GradeLevelPicker.tsx` and import this one.
- `ChildProfileForm.tsx`: `GRADE_OPTIONS` lists **Class 1–3** (MVP, FR-CURR-02) with a comment
  that Class 4–5 are data-only until Phase 2; default `CLASS_1`; age stepper bounded by the shared
  constants. The server accepts all five (FR-CURR-03 — grade-agnostic data), so an admin-created
  or future Class 4 profile still renders.
- `ChildCard.tsx` `GRADE_LABEL_KEYS` → `form.gradeClass1 … form.gradeClass5`.
- Generate dialogs default to `CLASS_1` (lesson) and `["CLASS_1"]` (story).
- `ai-queue/job-labels.ts` and any other admin reader of grade values compile against the new type;
  grep after the change for a string switch the compiler cannot see.

### Requirement 3 — Test fixtures (Phase A)

- `shared/testing/factories.ts` and `mcp-fixtures.ts` default to `CLASS_1`; a second class where a
  test needs two (`CLASS_2`, not `CLASS_3`, unless the test is about Class 3+ subjects).
- Sweep the 46 test files. This is mechanical: **no assertion changes meaning**. Tests that assert a
  *label* ("KG-1") change the expected label; tests that exercise "a grade the child is not in" keep
  doing so with a different pair.
- `published-for-child.test.ts` and `require-active-child.test.ts` keep their cases one-for-one.
- `children.schema.test.ts` (or the route test) gains the boundary cases 5 (400), 6 (201),
  10 (201), 11 (400).

### Requirement 4 — Prompts and illustration style (Phase A)

Only the audience wording — the content structure is file 46's.

- `KIDLEARN_SYSTEM_PROMPT` (`prompts/lesson.ts`): "children in Class 1 to Class 5 (ages 6 to 10) in
  Bangladesh, following the NCTB primary curriculum. Write short, clear sentences a child of the
  given class can read; the text may also be read aloud." Drop "who cannot yet read".
- Replace "Culturally neutral: no country-specific idioms" with "Culturally grounded in Bangladesh
  (names, foods, places, festivals are welcome); no religious instruction, no political content,
  no brand names." Flag this line for the owner's review in the PR — it reverses a safety-adjacent
  rule on purpose (NCTB content is Bangladeshi by definition).
- `prompts/story.ts:40`, `schemas/story.ts:65`: "sentences a child of the given class reads
  comfortably".
- `gemini.ts` `STYLE_PREFIX`: "suitable for children aged 6–10"; `google-genai-client.ts:9` comment
  likewise. Safety thresholds unchanged.
- `prompts/mcp.ts`'s authoring guide inherits the system prompt; its grade list comes from
  `GRADE_LABELS`. `prompts/mcp.test.ts` snapshots update.

### Requirement 5 — OpenAPI (Phase A)

- `openapi/examples.ts` values → `CLASS_1`/`CLASS_2`; prose in `paths/admin-ai.ts:65,152`
  ("asking for Class 1 and Class 3 at once is a request for two lessons"), `paths/content.ts:27`
  (`?gradeLevel=CLASS_3`), and `document.ts`'s description.
- `examples.ts` is parsed against its schemas by the existing test, so a stale value fails.
- No route is added or removed; `coverage.test.ts` and `assertContract` suites run unchanged. Any
  response example that carries an age is inside 6–10.

### Requirement 6 — NCTB seed, worlds and badges (Phase B)

`packages/db/prisma/seed.ts` (production structure) becomes:

| Kind | Rows |
| --- | --- |
| Worlds | `jungle` (Jungle World — Bangla, English, BGS), `ocean` (Ocean World — Mathematics), **`space` (Space World — Science; FR-WORLD-04, MVP)** with its mascot placeholder and `en`/`bn` names |
| Subjects | `bangla` (বাংলা), `english` (English / ইংরেজি), `mathematics` (গণিত) — `CLASS_1..CLASS_5`; `science` (প্রাথমিক বিজ্ঞান), `bangladesh-global-studies` (বাংলাদেশ ও বিশ্বপরিচয়) — `CLASS_3..CLASS_5` |
| Retired | `language`, `social-skills` set to `archived` by the upsert's `update`, never deleted (D8) |
| Topics | NCTB chapter headings for **Class 1–3** per subject, `gradeLevels` set to the class the chapter belongs to. Take the headings from the current NCTB primary textbooks (Bangla and English names); record the edition year in a comment above the table. Class 4–5 topics are Phase 2 data (FR-CURR-03) |
| Badges | the FR-GAM-04 set (below) |

Badges (`MVP_BADGES`), `ruleType`/`rule` owned on update as today:

| Slug | Name | Rule |
| --- | --- | --- |
| `bangla-reader` | Bangla Reader | `lessons_completed_in_subject` `{ subjectSlug: "bangla", count: "all" }` |
| `english-explorer` | English Explorer | `… { subjectSlug: "english", count: "all" }` |
| `math-champion` | Math Champion | `… { subjectSlug: "mathematics", count: "all" }` (was topic `numbers`) |
| `science-star` | Science Star | `… { subjectSlug: "science", count: "all" }` |
| `reading-star` | Reading Star | `stories_completed { count: 10 }` (unchanged) |
| `streak-starter`, `week-warrior` | unchanged | `streak_days` 3 / 7 |

`alphabet-hero` and `animal-expert` are set to `archived` (not deleted — `RewardLedger.badgeId`
references them in any database where they were earned).

Rule type (D5, D6):

- `packages/types/src/domain/badges.ts`: add `lessons_completed_in_subject` to `BADGE_RULE_TYPES`,
  `LessonsCompletedInSubjectRuleSchema`, `BADGE_RULE_SCHEMAS`, `BadgeRuleSchema`,
  `BADGE_RULE_PARAMETERS` (`["subjectSlug", "count"]`). The parameter-name union gains
  `"subjectSlug"`.
- `achievement.service.ts` `loadBadgeFacts` collects subject slugs the way it collects topic slugs
  and counts visible lessons per subject through `publishedForChild(child)`; `evaluateBadgeRule`
  returns `false` when the visible total is 0.
- The admin badge form (`app/(admin)/admin/badges/`) renders the new parameter from
  `BADGE_RULE_PARAMETERS`; check it offers a subject picker, not a free-text slug, if the topic
  parameter already uses a picker.
- `*.db.test.ts` (`reward.service.db.test.ts` or a new `achievement.service.db.test.ts`): a Class 1
  child earns Bangla Reader after the last visible Bangla lesson, a Class 3 lesson does not count
  toward it, and Science Star is not earned with zero visible Science lessons. A stub cannot prove
  the `gradeLevels has` filter — this is the include-filter class of bug `general.md §5` sends to a
  real database.

`journey.ts` and `stories.ts` (dev data): re-tag every lesson and story to `CLASS_1` or `CLASS_2`,
move the Ocean World lessons under `mathematics` and the letter lessons under `bangla`/`english`,
add one walkable Space World Science lesson tagged `CLASS_3` so a Class 3 dev child sees all three
worlds, and change the dev child to `CLASS_1`, age 6. **Leave lesson video references alone** —
file 44 replaces them. The seed stays idempotent (`pnpm --filter @kidlearn/db db:seed` twice, no
diff).

### Requirement 7 — Nursery-only puzzle behaviour (Phase B)

- `use-puzzle-state.ts:39–41`: start with an empty board; drop the comment.
- `ActivityEditor.tsx:243–250`: remove the "Pre-placed pieces" field; `activity-draft.ts` stops
  writing `prePlaced` (an existing value is dropped on save, which the strict schema accepts).
- `packages/types/src/activity/schemas.ts:191–195`: comment becomes "Deprecated 2026-12 (file 42):
  no editor writes it and the renderer ignores it; kept optional so stored payloads still validate
  on write-back." The `superRefine` checks stay so a stored value is still well-formed.
- `PuzzleActivity.test.tsx` cases that assert pre-placed tiles are deleted, not inverted.

The story reader's `autoAdvance` default is **not** this file's — it follows the read-aloud
preference in file 43.

### Requirement 8 — Web copy, i18n and metadata (Phase C)

- `parent.json` (en + bn): `form.grade` → "Class" / "শ্রেণি"; `form.gradeNursery/Kg1/Kg2` →
  `form.gradeClass1 … form.gradeClass5` ("Class 1" / "প্রথম শ্রেণি" …); `consent.intro` → "KidLearn
  is made for children in Class 1 to Class 5 (ages 6 to 10) …"; a new `consent.collectAi` line under
  "What we keep" per D4, wording reviewed by the owner. `subjectsEmpty` says "class" not "grade".
- `CONSENT_VERSION = "2026-12-v2"`; `parent-consent.service` tests that pin the string update.
- `site.json` (en + bn): eyebrow "For Class 1 to Class 5 · English and বাংলা", facts `ages.value`
  "6–10", the lead, and the guide prose that names ages or grades. **Do not** touch the lesson-step
  or video prose here — file 44 owns `site.json`'s lesson paragraphs.
- `apps/web/app/layout.tsx:51` description → "Playful, gamified learning for Class 1–5 (ages 6–10),
  in English and Bangla."; check `(site)/page.tsx` and its `generateMetadata`, if any, for the same.
- Admin guide components listed above: age and grade wording only (hard-coded English under the
  `(admin)` exception in `standards/frontend.md §3`; the public admin guide strings live in
  `site.json`).
- `rg -n "Nursery|KG-?[12]|3[–-]6|3[–-]5|aged three" apps packages --glob '!**/node_modules/**'`
  returns nothing but this file's deliberate history comments.

## Step-by-Step Plan

### Phase A — Enum, types, fixtures (3–4 h, PR 1)

1. Branch from `dev` (`feat/42a-class-grade-enum`).
2. Write the failing age-boundary tests and the published-for-child cases with `CLASS_*` values.
3. Migration (Req. 1), checked on a scratch copy of the dev database.
4. Types, labels, prompts audience wording, OpenAPI examples (Req. 2, 4, 5).
5. Fixture sweep (Req. 3). `pnpm verify`.

### Phase B — Seed, badges, puzzle (3 h, PR 2)

6. Badge rule type with its db test, TDD (Req. 6, D5/D6).
7. Seed rewrite with NCTB Class 1–3 topics, Space World, archived subjects and badges.
8. Puzzle `prePlaced` removal (Req. 7).
9. `pnpm --filter @kidlearn/db db:seed` twice on a fresh local database; walk Class 1 and Class 3
   dev children through home → each world.

### Phase C — Copy, i18n, consent (2–3 h, PR 3)

10. `parent.json`, `site.json` (en + bn together), consent bump, metadata, admin guide (Req. 8).
11. Manual check: a parent with the old consent is routed back through consent; creating a child of
    age 5 is refused in the form and by the API.

## Acceptance Criteria

- [ ] `pnpm verify` green locally and `gates` green on each PR; each PR targets `dev`.
- [ ] `schema.prisma` and `GRADE_LEVELS` hold exactly `CLASS_1..CLASS_5`; the migration runs on a
      database seeded with the old values and leaves every grade array `{}` or `{CLASS_1}`.
- [ ] `POST /api/children` refuses ages 5 and 11 and accepts 6 and 10; the parent form offers
      Class 1–3 and ages 6–10.
- [ ] The existing grade-filter suites pass with their cases unchanged in meaning.
- [ ] Seeding twice produces no diff; Jungle, Ocean and Space worlds exist; the five NCTB subjects
      exist with the class ranges above; `language`, `social-skills`, `alphabet-hero` and
      `animal-expert` are `archived`.
- [ ] The badge db test proves subject-scoped, class-scoped counting and the zero-lessons guard.
- [ ] The puzzle editor has no pre-placed field and a stored `prePlaced` still parses.
- [ ] `CONSENT_VERSION` is `2026-12-v2`; a parent who accepted `2026-06-v1` sees consent again.
- [ ] `@kidlearn/i18n`'s parity test passes; the `rg` in Req. 8 is clean.
- [ ] OpenAPI examples parse; `/docs` shows Class values.

## Testing

- **Unit:** age bounds; `GRADE_LABELS` exhaustiveness is compile-time; badge rule schema parse;
  `evaluateBadgeRule` for the new type (pure function, no stub).
- **`*.db.test.ts`:** subject badge counting across classes and the zero-lessons guard; the
  migration's mapping, if the harness can load a pre-migration snapshot — otherwise record the
  scratch-database check on the PR.
- **Web:** `ChildProfileForm` offers three classes and refuses age 5; `ChildCard` renders "Class 2";
  `GradeLevelPicker` uses the shared labels.
- **Contract:** unchanged routes keep passing `assertContract` with the new values.

## Out of Scope

- Kid UI sizes, read-aloud preference, story auto-advance (file 43).
- Lesson video and the `site.json` lesson-step copy (file 44).
- Lesson and quiz *structure* in prompts — explainer cards, question counts, hints (files 43, 46).
- Class 4–5 topics and content (Phase 2 data, FR-CURR-03).
- Mobile (`implementation-mobile/M09`, M11–M12 track this separately).

## Open Questions for Review

1. **Cultural-grounding prompt line (Req. 4)** — accept "culturally grounded in Bangladesh" in
   place of "culturally neutral", with religious instruction and politics still excluded?
2. **Consent wording for the AI note (D4)** — exact sentence for `consent.collectAi`, in both
   languages.
