# KidLearn — Database Design

> **What this is:** the human-readable map of kidlearn's database — every model, how they relate, what cascades, and why. Read it before you add a model, a column, a relation or a delete path, and when a query result surprises you.
>
> **Source of truth:** [`packages/db/prisma/schema.prisma`](../packages/db/prisma/schema.prisma) and the migrations in [`packages/db/prisma/migrations/`](../packages/db/prisma/migrations/). If this document and the schema disagree, the schema wins — fix this document in the same change. Migration rules (one `CONCURRENTLY` per migration, `NOT VALID` then validate) are in [`standards/backend.md §3`](./standards/backend.md).
>
> **Engine:** PostgreSQL (Supabase in production, a Postgres container in dev) via **Prisma 6**. Auth tables (`User`/`Session`/`Account`/`Verification`) are managed by **better-auth**.

---

## Table of Contents

1. [How to use this document](#1-how-to-use-this-document)
2. [Design conventions & principles](#2-design-conventions--principles)
3. [High-level domain map](#3-high-level-domain-map)
4. [Enum catalog](#4-enum-catalog)
5. [Domain A — Identity & Auth](#5-domain-a--identity--auth)
6. [Domain B — Curriculum](#6-domain-b--curriculum)
7. [Domain C — Content engines (Activity / Quiz / Story)](#7-domain-c--content-engines-activity--quiz--story)
8. [Domain D — Progress & Gamification](#8-domain-d--progress--gamification)
9. [Domain E — Media](#9-domain-e--media)
10. [Cascade & deletion rules](#10-cascade--deletion-rules)
11. [Schema evolution timeline (migrations)](#11-schema-evolution-timeline-migrations)

---

## 1. How to use this document

- **ER diagrams are Mermaid `erDiagram`** blocks, grouped by domain so each stays readable. They render in GitHub/VS Code. Cross-domain foreign keys are noted in prose under each diagram.
- ERDs show **key attributes** (PK / FK / UK + a few defining columns). The **full field list** for every model is in the entity-reference table under each domain.
- **"File NN"** is the implementation spec that introduced a field (the *File* columns and *(file NN)* tags). Specs 01–37a have shipped and were deleted from `document/implementation/` — `git log -- document/implementation` has them — so treat the number as provenance, not a link. Untagged fields arrived with the core schema (files 03–06).
- **"(spec NN)"** marks a change made by the v2.0 retarget of 2026-12-16 (Class 1–5, explainer cards instead of video; requirements §12 resolutions 9–10) or by the removal of in-app AI (resolution 12): specs 42–50 in [`implementation/`](./implementation/). All of them are in `schema.prisma`.
- **`FR-*` / `NFR-*`** are requirement IDs from [`project-requirement-details.md`](./project-requirement-details.md); "spec §N" means a section of that document.
- **Terms used throughout:** a *content root* is a row an admin publishes (`Subject`, `Topic`, `Lesson`, `Activity`, `Quiz`, `Story`, `Badge`, `Character`); a *child-owned* row hangs off a `ChildProfile` and dies with it; a *translation row* (`*Translation`) holds one language's copy of a content row.

---

## 2. Design conventions & principles

| Convention | Rule |
|---|---|
| **Primary keys** | `id String @id @default(uuid())` everywhere (except better-auth tables, which use their own ids). |
| **Timestamps** | Content/identity models carry `createdAt @default(now())` and `updatedAt @updatedAt`. Event/ledger rows carry only the relevant event timestamp. |
| **Enums over free strings** | Closed sets are Postgres enums (`GradeLevel`, `ContentStatus`, …). Open/extensible rule keys (`Badge.ruleType`) stay `String`. |
| **Locale codes** | `Language` enum values are lowercase `en` / `bn` to match i18next codes end-to-end — no mapping layer. |
| **i18n = translation tables** | Per-language content lives in child `*Translation` tables keyed `(parentId, language)`, never as JSON blobs of all locales. Pattern: `SubjectTranslation`, `TopicTranslation`, `LessonTranslation`, `ActivityTranslation`, `QuizQuestionTranslation`, `StoryTranslation`, `StoryPageTranslation`. |
| **Display names are translated; the row's own `name`/`title` is the admin label** | `Subject.name`, `Topic.name` and `Lesson.title` are the **internal** label — what the CMS list, an audit log and a slug are built from. They are deliberately not the child-facing string: a tile a Bangla learner reads comes from the matching `*Translation` row, resolved server-side with an `en` fallback exactly as `LessonTranslation.introScript` is. Both exist because they answer different questions, and collapsing them means either an admin list that changes language or a child who cannot read their own curriculum. |
| **Content-as-data** | Activity/quiz payloads are opaque, **versioned `Json`** columns (`definition` + `schemaVersion Int`). The DB never interprets them; `packages/types` Zod schemas (file 07) own their shape. |
| **Media linkage is explicit, never polymorphic** | `MediaAsset` is referenced by **named optional FKs from the owning side** (`Subject.mascotAssetId`, `LessonTranslation.introAudioAssetId`, …) — full referential integrity + Prisma type safety, no `entityType`+`entityId`. |
| **Publishing workflow** | Every content root carries `status ContentStatus @default(draft)`. Student-facing queries **always** filter `status = published`. Transition legality is enforced in code (`ALLOWED_TRANSITIONS`, file 32), not a DB table. |
| **Server-authoritative** | Rewards, streaks, completion, and learning-time are **derived server-side** from append-only rows (`RewardLedger`, `SessionEvent`). Balances are `SUM(amount)` aggregates — never stored counters — so they can't be spoofed and have no purchase path (FR-GAM-08). |
| **Ownership** | Every child-owned table FKs to `ChildProfile` with `onDelete: Cascade`. Owner-only visibility (FR-PROF-07) is enforced at the API layer by always filtering on `parentId` / session. The one exception is the admin panel (NFR-SAFE-02), whose queries filter on the parent's current consent instead. |
| **Auth boundary** | better-auth owns **credentials & sessions** (`User`/`Session`/`Account`/`Verification`). Parents and admins sign in through separate better-auth instances, each with its own cookie, over these same tables. Our domain rows `Parent` and `AdminUser` own **domain data** and link to `User` via a unique FK (`Parent.userId`, `AdminUser.authUserId`). |

---

## 3. High-level domain map

```mermaid
flowchart TB
    subgraph A["A · Identity & Auth"]
        User[(better-auth User/Session<br/>Account/Verification)]
        Parent
        AdminUser
        ChildProfile
    end
    subgraph B["B · Curriculum"]
        Subject --> Topic --> Lesson
        LessonTranslation
    end
    subgraph C["C · Content engines"]
        Activity
        Quiz --> QuizQuestion
        Story --> StoryPage
    end
    subgraph D["D · Progress & Gamification"]
        LessonProgress
        QuizResponse
        QuizServing["QuizServing (spec 48)"]
        RewardLedger
        Badge
        Character
        Streak
        SessionEvent
        WeeklyReport
    end
    subgraph E["E · Media"]
        MediaAsset
    end

    User -.userId/authUserId.-> Parent & AdminUser
    Parent -->|owns ≤5| ChildProfile
    Lesson -->|activityId/quizId| Activity & Quiz
    Lesson --> LessonProgress
    ChildProfile --> D
    MediaAsset -.named FKs.-> B & C & Badge & Character
    ChildProfile -.avatar.-> Character
```

**Five domains, one spine:** the **content** side (B + C, written locally and pushed, or edited by admins in the CMS) is filtered by `status = published` and a child's grade/language, then consumed in the **student** side, which writes only into **progress/gamification** (D). **Identity** (A) gates who may read/write what.

---

## 4. Enum catalog

| Enum | Values | Introduced | Used by |
|---|---|---|---|
| `GradeLevel` | `CLASS_1`, `CLASS_2`, `CLASS_3`, `CLASS_4`, `CLASS_5` (spec 42; `NURSERY`, `KG1`, `KG2` before it) | 03, 42 | ChildProfile, Subject, Topic, Lesson, Story |
| `Language` | `en`, `bn` | 03 | ChildProfile, all `*Translation`, MediaAsset |
| `ContentStatus` | `draft`, `published` | 04 | Subject, Topic, Lesson, Activity, Quiz, Story, Badge, Character |
| `MediaKind` | `audio`, `image` — `video` dropped (spec 44) | 04, 44 | MediaAsset |
| `ActivityType` | `drag_drop`, `trace`, `match`, `puzzle` | 05 | Activity |
| `QuizQuestionFormat` | `mcq`, `match_pair`, `drag_answer`, `picture_select` | 05 | QuizQuestion |
| `LessonStep` | `intro`, `explain`, `activity`, `quiz`, `reward` — `video` renamed `explain` (spec 44) | 06, 44 | LessonProgress.currentStep |
| `RewardType` | `star`, `coin`, `badge` | 06 | RewardLedger |
| `SessionEventType` | `heartbeat`, `session_start`, `session_end`, `lesson_start`, `step_complete`, `lesson_complete`, `story_start`, `story_complete` | 06, `step_complete` in 16 | SessionEvent |

> Adding a grade (Class 6+) or language (Arabic/Hindi/Spanish) is a **one-line additive enum migration** + data — no code changes (FR-CURR-03, FR-I18N-04, NFR-SCALE-01).
>
> **Replacing** grades is not additive. Spec 42 created the new `GradeLevel` type (`20261216000000_grade_level_class_1_5`), mapped every existing `NURSERY`/`KG1`/`KG2` value — on `ChildProfile.gradeLevel` and inside the `gradeLevels[]` arrays — to `CLASS_1`, then dropped the old type (requirements §12 resolution 9; no production child data existed). Spec 44 renames `LessonStep.video` with `ALTER TYPE … RENAME VALUE`, so stored progress rows keep their position and the step count stays five; dropping `MediaKind.video` means recreating that type, after any `video` assets are deleted or reassigned.

---

## 5. Domain A — Identity & Auth

```mermaid
erDiagram
    User ||--o{ Session : "has"
    User ||--o{ Account : "has"
    User ||--o| Parent : "is (domain row)"
    User ||--o| AdminUser : "is (domain row)"
    Parent ||--o{ ChildProfile : "owns (max 5)"

    User {
        string id PK
        string email
        string signUpSource "FR-AUTH-08 · nullable"
        string signUpCampaign "FR-AUTH-08 · nullable"
    }
    Session {
        string id PK
        string userId FK
        datetime expiresAt
        string activeChildProfileId "file 09 · additionalField"
    }
    Account {
        string id PK
        string userId FK
        string providerId "google or credential"
    }
    Parent {
        string id PK
        string userId UK "file 09 → User.id"
        string googleId UK
        string email UK
        datetime consentGivenAt "COPPA · nullable"
        string consentVersion
        string deleteToken "file 10 · nullable"
        datetime deleteTokenExpiresAt "file 10 · nullable"
    }
    AdminUser {
        string id PK
        string authUserId UK "file 31 → User.id"
        string email UK
        string name
        string role "default admin"
    }
    ChildProfile {
        string id PK
        string parentId FK
        string firstName
        int age "6-10"
        GradeLevel gradeLevel
        Language preferredLanguage "default en"
        boolean readAloud "spec 43 · FR-PROF-08"
        string avatarCharacterId FK "→ Character (file 06)"
    }
```

**Cross-domain FKs:** `ChildProfile.avatarCharacterId` → `Character` (Domain D). Every child-owned table in Domain D FKs back to `ChildProfile`.

**Notes**
- **better-auth owns credentials & sessions.** `User`/`Session`/`Account`/`Verification` are generated by the better-auth CLI (file 09); only the fields KidLearn relies on are shown. `Verification` (email/token rows) is unused at MVP but created by the adapter.
- **Two principals, one auth system.** Parents authenticate with **Google only** (`Account.providerId = "google"`); admins with **email/password** (`providerId = "credential"`, sign-up disabled). `Parent` and `AdminUser` are mutually exclusive domain rows linked to distinct `User`s.
- **User additional fields** (`signUpSource`, `signUpCampaign`) hold the `utm_source` and `utm_campaign` a parent signed up from (FR-AUTH-08). Written once, when better-auth creates the row; `null` for admins and for a parent no tagged link brought.
- **Session additional field** (`activeChildProfileId`) lives on the better-auth `Session`, not on our models — the server stays the single source of truth (FR-AUTH-06). `pinVerifiedUntil` sat beside it until the parental PIN was removed on 2026-09-09.

### Entity reference — Domain A

| Model | Field | Type | Key / Default | File | Notes |
|---|---|---|---|---|---|
| **Parent** | id | String | PK uuid | 03 | |
| | userId | String | UK | 09 | → better-auth `User.id`; lazily created on first sign-in |
| | googleId | String | UK | 03 | Google profile id |
| | email | String | UK | 03 | |
| | name / avatarUrl | String? | | 03 | from Google profile |
| | consentGivenAt | DateTime? | | 03 | COPPA consent timestamp (FR-AUTH-03) |
| | consentVersion | String? | | 03 | accepted consent-text version |
| | deleteToken / deleteTokenExpiresAt | String? / DateTime? | | 10 | account-deletion confirm flow |
| | createdAt / updatedAt | DateTime | | 03 | |
| **AdminUser** | id | String | PK uuid | 03 | |
| | authUserId | String? | UK | 31 | → `User.id`; credential lives on User |
| | email | String | UK | 03 | |
| | name | String | | 03 | |
| | role | String | @default("admin") | 03 | |
| | createdAt / updatedAt | DateTime | | 03 | |
| **ChildProfile** | id | String | PK uuid | 03 | |
| | parentId | String | FK → Parent (cascade) | 03 | |
| | firstName | String | | 03 | |
| | age | Int | | 03, 42 | 6–10, validated at API (`MIN_CHILD_AGE`/`MAX_CHILD_AGE`; 3–6 before spec 42) |
| | gradeLevel | GradeLevel | | 03, 42 | content filter (FR-PROF-03); Class 1–5 (FR-PROF-02) |
| | preferredLanguage | Language | @default(en) | 03 | |
| | readAloud | Boolean | set at creation from the class — `true` for Class 1–2, `false` for Class 3–5; column default `true` kept for the previous release until a contract migration drops it | 43 | **(spec 43)** read-aloud preference (FR-PROF-08); parent-editable. Off still lets the child play any single text on demand |
| | avatarCharacterId | String? | FK → Character | 06 | was `avatarCharacterRef String?` in 03; upgraded to FK in 06 |
| | createdAt / updatedAt | DateTime | | 03 | |

---

## 6. Domain B — Curriculum

```mermaid
erDiagram
    Subject ||--o{ Topic : "contains"
    Topic ||--o{ Lesson : "contains"
    Lesson ||--o{ LessonTranslation : "per language"
    MediaAsset ||--o{ Subject : "lesson character"
    MediaAsset ||--o{ LessonTranslation : "intro audio"

    Subject {
        string id PK
        string slug UK
        string name
        json palette "card and banner colours"
        string icon "one of SUBJECT_ICONS"
        string mascotAssetId FK
        int sortOrder
        GradeLevel gradeLevels "array"
        ContentStatus status
    }
    Topic {
        string id PK
        string subjectId FK
        string slug "unique per subject"
        int sortOrder
        GradeLevel gradeLevels "array"
        ContentStatus status
    }
    Lesson {
        string id PK
        string topicId FK
        string slug "unique per topic"
        string title
        int sortOrder
        GradeLevel gradeLevels "array"
        ContentStatus status
        string activityId FK "→ Activity (file 05)"
        string quizId FK "→ Quiz (file 05)"
        string updatedBy "file 32"
        string conceptsIntroduced "string[] · file 30"
        json explainer "spec 44 · versioned cards, Localized text"
        int explainerSchemaVersion "spec 44"
    }
    LessonTranslation {
        string id PK
        string lessonId FK
        Language language
        string introScript "what the mascot says"
        string introAudioAssetId FK
        string uniq "(lessonId, language)"
    }
```

**Cross-domain FKs:** `Lesson.activityId` → `Activity`, `Lesson.quizId` → `Quiz` (Domain C, nullable — a lesson is authorable before its activity/quiz exists; publish-time completeness is an API rule, file 32). `Lesson.quizId` is **unique**: a quiz belongs to at most one lesson, because `POST /api/progress/quizzes/:quizId/responses` resolves the lesson from the quiz alone (migration `20260912000000_lesson_quiz_unique`). `Lesson.aiJobId` → `AIGenerationJob` (Domain E).

**Notes**
- **A subject carries its own look (spec 54, FR-CURR-05).** `palette` is opaque JSON and `icon` is free text to the database; the closed list is `SUBJECT_ICONS` in `packages/types`, and a key the API does not know is served as `book`. Worlds, which used to hold the colours and mascot, are gone.
- **Grade tags are native enum arrays** (`GradeLevel[]`) on Subject/Topic/Lesson/Story — query with `gradeLevels: { has: child.gradeLevel }`. Chosen over a join table for simpler queries and additive new grades.
- **A published lesson is only servable in a language if a matching `LessonTranslation` row exists.** The read API (file 12) joins by the child's `preferredLanguage` and falls back to `en`.
- **Curriculum display names are translated too** (`SubjectTranslation`, `TopicTranslation`, and `LessonTranslation.title`), so a `bn` learner reads Bangla on every tile, not only inside the lesson. The resolution order is `preferredLanguage → en → the row's own name/title`; the last step keeps content authored before a translation existed servable instead of nameless.
- **`Story.title` is translated too**, by `StoryTranslation` (file 25). Same split and same resolution order as the curriculum names: `Story.title`/`Story.theme` stay as the admin label and the authoring label for the moral, and the child reads `StoryTranslation.title`/`.moral`. `moral` is nullable and does **not** fall back to `theme` — an admin note is not a sentence to read to a child.
- **`sortOrder` has no composite-unique** — reordering would collide mid-transaction; the admin API renumbers (file 32). It is indexed for ordered reads.
- **`Lesson.conceptsIntroduced` is deprecated (spec 49).** The weekly report was its only consumer; it now reads key terms from the explainer cards of the lessons completed that week (`cards[].keyTerm`). The admin content API still reads and writes the column, but nothing a parent or child sees reads it. A later migration drops it together with the admin field — spec 49 does not.
- **Explainer cards replace lesson video (spec 44, FR-LSN-02, resolution 10).** `LessonTranslation.videoAssetId` and `videoPosterAssetId` (file 17) are dropped, and `Lesson` gains `explainer Json?` with a sibling `explainerSchemaVersion Int` — one language-neutral payload carrying `Localized` text, exactly like `Activity.definition` and `QuizQuestion.definition`, so a translation is an edit to the payload rather than a second row. It is a versioned payload of 3–6 cards (title, body ≤ 60 words, an image `MediaRef` or a declarative `DiagramSpec`, optional narration with word timings like `StoryPageTranslation.narrationTimings`, optional key term). Like `definition` on activities and quiz questions, the DB stores it opaque and the shared Zod schema in `packages/types` validates every write. Card images are `MediaAsset` refs inside the JSON, so the publish-provenance check that walks payload URLs keeps covering them.

### Entity reference — Domain B

| Model | Field | Type | Key / Default | File |
|---|---|---|---|---|
| **MediaAsset** | id | String | PK | 04 |
| | url | String | | 04 |
| | kind | MediaKind | | 04 |
| | language | Language? | null = neutral | 04 |
| | createdAt | DateTime | | 04 |
| **Subject** | id / slug / name | String | slug UK; `name` = admin label | 04 |
| | palette | Json | @default({}); `primary` and `secondary` colours (FR-CURR-05) | 54 |
| | icon | String | @default("book"); one of `SUBJECT_ICONS` | 54 |
| | mascotAssetId | String? | FK → MediaAsset (`SET NULL`) | 54 |
| | updatedBy | String? | acting admin id (also on `Topic`, `Lesson`) | 32 |
| | sortOrder | Int | @default(0), indexed | 04 |
| | gradeLevels | GradeLevel[] | | 04 |
| | status | ContentStatus | @default(draft) | 04 |
| **SubjectTranslation** | id | String | PK | 04 |
| | subjectId | String | FK → Subject (cascade) | 04 |
| | language | Language | UK `(subjectId, language)` | 04 |
| | name | String | child-facing subject name | 04 |
| **Topic** | id | String | PK | 04 |
| | subjectId | String | FK → Subject (cascade) | 04 |
| | slug | String | UK `(subjectId, slug)` | 04 |
| | sortOrder / gradeLevels / status | — | indexed `(subjectId, sortOrder)` | 04 |
| **TopicTranslation** | id | String | PK | 04 |
| | topicId | String | FK → Topic (cascade) | 04 |
| | language | Language | UK `(topicId, language)` | 04 |
| | name | String | child-facing topic name | 04 |
| **Lesson** | id | String | PK | 04 |
| | topicId | String | FK → Topic (cascade) | 04 |
| | slug / title | String | UK `(topicId, slug)`; `title` = admin label | 04 |
| | sortOrder / gradeLevels / status | — | indexed `(topicId, sortOrder)` | 04 |
| | activityId / quizId | String? | FK → Activity / Quiz; `quizId` UK | 05 |
| | conceptsIntroduced | String[] | @default([]) — `letter:A`/`word:apple`/`number:7`; no longer read by the weekly report from spec 49 (see note) | 30 |
| | updatedBy | String? | acting admin id | 32 |
| | explainer | Json? | versioned explainer-card payload with `Localized` text (FR-LSN-02), validated by the shared Zod schema | 44 |
| | explainerSchemaVersion | Int | @default(1); read-time upgrade as for `definition` | 44 |
| **LessonTranslation** | id | String | PK | 04 |
| | lessonId | String | FK → Lesson (cascade) | 04 |
| | language | Language | UK `(lessonId, language)` | 04 |
| | title | String | child-facing lesson title | 04 |
| | introScript | String | step-1 spoken greeting (FR-LSN-01) | 04 |
| | introAudioAssetId | String? | FK → MediaAsset | 04 |
| | ~~videoAssetId~~ / ~~videoPosterAssetId~~ | String? | FK → MediaAsset — **dropped by spec 44** (`20261217000000_explainer_cards`) | 04 / 17 |

---

## 7. Domain C — Content engines (Activity / Quiz / Story)

```mermaid
erDiagram
    Activity ||--o{ ActivityTranslation : "per language"
    Quiz ||--o{ QuizQuestion : "pool of 5-12 (spec 48)"
    QuizQuestion ||--o{ QuizQuestionTranslation : "per language"
    Story ||--o{ StoryTranslation : "per language"
    Story ||--o{ StoryPage : "ordered pages"
    StoryPage ||--o{ StoryPageTranslation : "per language"

    Activity {
        string id PK
        ActivityType type
        json definition "versioned payload"
        int schemaVersion
        ContentStatus status
    }
    ActivityTranslation {
        string id PK
        string activityId FK
        Language language
        string promptAudioAssetId FK
        string uniq "(activityId, language)"
    }
    Quiz {
        string id PK
        string title
        ContentStatus status
    }
    QuizQuestion {
        string id PK
        string quizId FK
        QuizQuestionFormat format
        json definition "v1 · optional difficulty, hints (spec 48)"
        int schemaVersion
        int sortOrder "UK (quizId, sortOrder)"
    }
    QuizQuestionTranslation {
        string id PK
        string questionId FK
        Language language
        string audioAssetId FK
        string uniq "(questionId, language)"
    }
    Story {
        string id PK
        string slug UK
        string title "admin label"
        string theme "moral authoring label (FR-STORY-03)"
        GradeLevel gradeLevels "array"
        string coverAssetId FK
        ContentStatus status
        json quiz "0-5 questions"
    }
    StoryTranslation {
        string id PK
        string storyId FK
        Language language
        string title "child-facing"
        string moral "child-facing, nullable"
        string titleAudioAssetId FK "file 36"
        string moralAudioAssetId FK "file 26"
        string uniq "(storyId, language)"
    }
    StoryPage {
        string id PK
        string storyId FK
        int sortOrder "UK (storyId, sortOrder)"
        string illustrationAssetId FK
    }
    StoryPageTranslation {
        string id PK
        string storyPageId FK
        Language language
        string text
        string narrationAudioAssetId FK
        json narrationTimings "file 26 · follow-along spans"
        string uniq "(storyPageId, language)"
    }
```

**Cross-domain FKs:** all `*AssetId` columns → `MediaAsset` (Domain B). `Lesson` (Domain B) points **into** here via `activityId`/`quizId`. `QuizQuestion` is referenced by `QuizResponse` (Domain D).

**Notes**
- **`definition Json` is opaque & versioned.** The DB stores it verbatim with a sibling `schemaVersion Int @default(1)`; writes are validated strictly at the current version; reads go through `readActivityDefinition` / `readQuizQuestion`, which migrate an older payload up to `SCHEMA_VERSION` and drop keys the reading code does not know, so a rollback or an older client still plays the step (NFR-SCALE-02). Stored rows are never rewritten in place. Shapes and the versioning rule are owned by `packages/types` (file 07; rule in `src/primitives.ts`).
- **Quiz questions have a collision-free `@@unique([quizId, sortOrder])`** — a quiz's questions are a fixed set (a pool of 5–12 from spec 48, of which 5–8 are served, FR-LSN-04; 3–5 before the 2026-12-16 retarget), never admin-reordered like lessons, so a composite unique is safe here.
- **Difficulty and hints are payload fields — optional within `schemaVersion` 1, no column (spec 48).** Every question format's `definition` gains an optional `difficulty` (`easy` | `medium` | `hard`, FR-QUIZ-10) and optional `hints` (1–2 `LocalizedText`, ≤ 140 characters each, never containing the answer; FR-QUIZ-09). There is no version bump and nothing is written to stored rows: the `primitives.ts` rule allows an optional field within a version, and the *reader* treats a missing `difficulty` as `medium` and missing `hints` as none. Both are approved with the quiz (FR-AI-07); nothing is generated at play time. No index is needed — selection reads one quiz's ≤ 12 rows, already loaded to serve it.
- **A quiz is a pool; `QuizServing` records what one child was served (spec 48).** A quiz holds 5–12 questions; each class has a serve size, and when a child opens the lesson the server picks the mix from first-attempt accuracy on that child's last 20 responses in the subject. The chosen `questionIds` are persisted per `(childId, quizId)` — reused on reload, replaced after a submission — so the submit is scored over the served set and an unserved id is rejected. `band` (`default` | `low` | `mid` | `high`) is kept for analysis only.

### Entity reference — Domain C

| Model | Key fields | Constraints | File |
|---|---|---|---|
| **Activity** | `type`, `definition Json`, `schemaVersion`, `status` | — | 05 |
| **ActivityTranslation** | `activityId`, `language`, `promptAudioAssetId?` | UK `(activityId, language)`, cascade on Activity | 05 |
| **Quiz** | `title?`, `status` | — | 05 |
| **QuizQuestion** | `quizId`, `format`, `definition Json`, `schemaVersion`, `sortOrder` | UK `(quizId, sortOrder)`, cascade on Quiz | 05 |
| | `definition.difficulty`, `definition.hints` | **(spec 48)** optional payload fields within `schemaVersion` 1 — no column, no default written | 48 |
| **QuizQuestionTranslation** | `questionId`, `language`, `audioAssetId?` | UK `(questionId, language)`, cascade on QuizQuestion | 05 |
| **Story** | `slug UK`, `title`, `theme`, `gradeLevels[]`, `coverAssetId?`, `status`, `quiz` JSONB (up to 5 `QuizQuestionDefinition`, `[]` for none; 3–5 or none to publish; answers are not stored) | — | 05 |
| **StoryTranslation** | `storyId`, `language`, `title`, `moral?`, `titleAudioAssetId?` | UK `(storyId, language)`, cascade on Story | 25 |
| | `moralAudioAssetId?` | FK → MediaAsset — the moral read aloud on the finish screen | 26 |
| **StoryPage** | `storyId`, `sortOrder`, `illustrationAssetId?` | UK `(storyId, sortOrder)`, cascade on Story | 05 |
| **StoryPageTranslation** | `storyPageId`, `language`, `text`, `narrationAudioAssetId?` | UK `(storyPageId, language)`, cascade on StoryPage | 05 |
| | `narrationTimings Json?` | character-offset spans into *this row's* `text` for follow-along highlighting; `NULL` unless a narrated clip was timed | 26 |

---

## 8. Domain D — Progress & Gamification

```mermaid
erDiagram
    ChildProfile ||--o{ LessonProgress : "per lesson"
    ChildProfile ||--o{ QuizResponse : "per answer"
    ChildProfile ||--o{ RewardLedger : "earns"
    ChildProfile ||--o{ ChildCharacter : "unlocks"
    ChildProfile ||--o| Streak : "1:1"
    ChildProfile ||--o{ SessionEvent : "activity events"
    ChildProfile ||--o{ WeeklyReport : "weekly"
    Lesson ||--o{ LessonProgress : ""
    QuizQuestion ||--o{ QuizResponse : ""
    ChildProfile ||--o{ QuizServing : "served sets (spec 48)"
    Quiz ||--o{ QuizServing : ""
    Badge ||--o{ RewardLedger : "badge grants"
    Character ||--o{ ChildCharacter : ""
    Character ||--o{ ChildProfile : "avatar"

    LessonProgress {
        string id PK
        string childId FK
        string lessonId FK
        LessonStep currentStep "resume point"
        datetime completedAt
        int score "0-100"
        int timeSpentSec
        string uniq "(childId, lessonId)"
    }
    QuizResponse {
        string id PK
        string childId FK
        string questionId FK
        json answer
        boolean isCorrect
        int hintsUsed "spec 48 · 0-2, client-reported"
        datetime answeredAt "indexed (childId, answeredAt)"
    }
    QuizServing {
        string id PK
        string childId FK
        string quizId FK
        string_array questionIds "the served set"
        string band "default, low, mid, high"
        datetime createdAt
        string uniq "(childId, quizId)"
    }
    RewardLedger {
        string id PK
        string childId FK
        RewardType rewardType
        int amount
        string sourceType "lesson_completion, quiz_answer, ..."
        string sourceId
        string badgeId FK
        datetime createdAt "indexed (childId, createdAt)"
    }
    Badge {
        string id PK
        string slug UK
        string name
        string description "nullable"
        string ruleType
        json rule "params"
        string iconAssetId FK
        ContentStatus status
    }
    Character {
        string id PK
        string slug UK
        string name
        string assetId FK
        boolean isDefault
        json unlockRule
        ContentStatus status
    }
    ChildCharacter {
        string id PK
        string childId FK
        string characterId FK
        datetime unlockedAt
        string uniq "(childId, characterId)"
    }
    Streak {
        string id PK
        string childId UK
        int current
        int longest
        date lastActivityDate
    }
    SessionEvent {
        string id PK
        string childId FK
        SessionEventType type
        datetime occurredAt "indexed (childId, occurredAt)"
        json payload
    }
    WeeklyReport {
        string id PK
        string childId FK
        date weekStart
        json metrics "incl. noteKey + noteParams"
        string note "rendered EN fallback"
        datetime createdAt
        string uniq "(childId, weekStart)"
    }
```

**Cross-domain FKs:** `LessonProgress.lessonId` → `Lesson` (B); `QuizResponse.questionId` → `QuizQuestion` (C); `QuizServing.quizId` → `Quiz` (C, cascade); `RewardLedger.badgeId` → `Badge`; `ChildProfile.avatarCharacterId` → `Character`; all asset FKs → `MediaAsset`.

**Notes**
- **Balances are aggregates, not counters.** Stars/coins = `SUM(RewardLedger.amount)` filtered by `rewardType`. Rows are written only by server reward logic (file 23), and removed only when an admin deletes the badge they record — no purchase path exists (FR-GAM-08 satisfied by construction).
- **One stamp per lesson completion.** `LessonProgress.updatedAt`, `RewardLedger.createdAt` and `ChildCharacter.unlockedAt` carry the same instant for one run, so a completion sent twice is answered with exactly what the first one granted (`readLessonCompletion` in `reward.service.ts`).
- **Learning time = event-sourced.** There is **no `LearningTime` table**; minutes (today/week/month) are aggregated from `SessionEvent` rows server-side (file 27) in `APP_TIMEZONE`, so a client refresh can't lower or inflate a minute (FR-TIME-06). This realizes spec §8's "SessionEvent / LearningTime" entity as events + aggregation. Raw events are **kept for 90 days**, then deleted by the weekly report job (`SESSION_EVENT_RETENTION_DAYS`); nothing live reads further back than a month, and each week's aggregate outlives them in `WeeklyReport`.
- **Date-only native types** keep math timezone-stable: `Streak.lastActivityDate @db.Date`, `WeeklyReport.weekStart @db.Date`.
- **`WeeklyReport.metrics` carries the structured payload** (active days, minutes, key terms — `{ en, bn }[]` from spec 49, replacing new letters/words/numbers, which `readWeeklyMetrics` maps on read for older rows — lessons/stories completed, quiz accuracy **and the first-attempt count it averages** — `quizFirstAttempts`, added by file 30 so `selectNote`'s "≥90% over ≥10 questions" rule stays derivable from a stored row — badges, plus `noteKey`+`noteParams` for i18n). `note String?` is only the rendered **English fallback** (file 30) — there are no separate `noteKey`/`noteParams` columns.
- **`Badge`/`Character` survive child deletion** — they are shared content; only the child-owned join/ledger rows cascade away.

### Entity reference — Domain D (uniques & cascades)

| Model | Unique | Cascades on `ChildProfile` delete | File |
|---|---|---|---|
| LessonProgress | `(childId, lessonId)` (indexed `(childId, completedAt)`, `(completedAt)`) | ✅ | 06, 30 |
| QuizResponse | — (indexed `(childId, answeredAt)`, `(questionId)`); `attempts Int` = taps a question took; `hintsUsed Int @default(0)` = hints opened, 0–2, self-reported like `attempts` and clamped to the question's hint count (spec 48). Coins: 2 right first time, 1 right second time with no hint, else 0 | ✅ | 06, 22, 48 |
| QuizServing (spec 48) | `(childId, quizId)` | ✅ — also cascades when the `Quiz` is deleted | 48 |
| RewardLedger | `(childId, rewardType, sourceType, sourceId)` — the idempotency guard, so a replay or a double-tap cannot grant twice (indexed `(childId, createdAt)`). `sourceId` is `NOT NULL`, because Postgres treats `NULL`s as distinct in a unique index | ✅ | 06, 23 |
| ChildCharacter | `(childId, characterId)` — also cascades when the `Character` is deleted | ✅ | 06 |
| Streak | `childId` | ✅ | 06 |
| SessionEvent | — (indexed `(childId, occurredAt)`) | ✅ | 06 |
| WeeklyReport | `(childId, weekStart)` | ✅ | 06 |
| Badge | `slug` | ❌ shared content | 06 |
| Character | `slug` | ❌ shared content | 06 |

---

## 9. Domain E — Media

`MediaAsset` is the media library: one row per picture or clip, with its delivery `url`, `kind` and `language` (field list in [§6](#6-domain-b--curriculum)). The row that uses a file points at it by a named foreign key, or by its URL inside a JSON payload. Publishing refuses a payload URL the library does not hold (`UNREGISTERED_ASSET`).

**Two databases, one set of ids.** Content is written in the local database and copied to production by `content:push` (FR-AI-10). Lessons, stories, activities, quizzes and questions carry the same `id` in both, so progress stays attached. Subjects and topics are matched by `id` first, so a renamed slug is renamed in production too, then by slug, because each database may have been seeded separately; media is matched by URL. A push writes `updatedBy = NULL` and the local row's `updatedAt`, which is how the next one recognises an edit made in production.

---

## 10. Cascade & deletion rules

| Trigger | Cascades to | Restricted / preserved |
|---|---|---|
| **Delete `Parent`** (account deletion, file 10) | all `ChildProfile`s → (all child-owned tables, see below); then the better-auth `User` → `Session`/`Account`. The FK runs `Parent.userId → User` with cascade, so `account-deletion.service.ts` deletes the `User` explicitly, in the same transaction | — |
| **Delete `ChildProfile`** (file 11) | `LessonProgress`, `QuizResponse`, `QuizServing` (spec 48), `RewardLedger`, `ChildCharacter`, `Streak`, `SessionEvent`, `WeeklyReport`; `Session.activeChildProfileId` is set to `NULL` | `Badge`, `Character` (shared) survive |
| **Delete `Subject`** or **`Topic`** | `Topic` → `Lesson` → `LessonTranslation` | **Restricted** by `LessonProgress` on a lesson beneath it, so `content-delete.service.ts` erases that progress first |
| **Delete `Lesson`** | `LessonTranslation` | **Restricted** by `LessonProgress`, erased first. The service also deletes its `Quiz`, and its `Activity` unless another lesson uses it |
| **Delete `Quiz`** | `QuizQuestion` → `QuizQuestionTranslation`; `QuizServing` (spec 48) | **Restricted** by `QuizResponse`, erased first. The `Lesson` stays, with `quizId` set to `NULL`. Removing a *single* answered question is still refused (`409 QUESTION_HAS_RESPONSES`) |
| **Delete `Activity`** | — | The `Lesson` stays, with `activityId` set to `NULL` |
| **Delete `Story`** | `StoryPage` → `StoryPageTranslation` | — |
| **Delete `Badge`** | — | The service deletes its `RewardLedger` rows, so children who earned it lose it |

A content delete never removes stars or coins: their `RewardLedger` rows name the lesson only in `sourceId`, which is not a foreign key.

> **GDPR / COPPA:** parent-account deletion is **synchronous and complete** (no soft-delete of child PII), satisfying NFR-SAFE-05/06 right-to-erasure. The compliance mapping is recorded in [`implementation/notes/compliance-consent-deletion.md`](./implementation/notes/compliance-consent-deletion.md).

---

## 11. Schema evolution timeline (migrations)

The schema is built additively. This table explains *why* each migration exists; the directory names in [`packages/db/prisma/migrations/`](../packages/db/prisma/migrations/) carry the timestamp prefix and are the authoritative list. "—" in brackets means a fix that had no spec of its own.

| Order | Migration (file) | Adds |
|---|---|---|
| 1 | `auth_profile_schema` (03) | `GradeLevel`, `Language` enums; `Parent`, `AdminUser`, `ChildProfile` |
| 2 | `add_better_auth_tables` (09) | better-auth `User`/`Session`/`Account`/`Verification`; `Parent.userId`; `Session.activeChildProfileId` |
| 3 | `parent_pin_consent_deletion` (10) | `Parent.pinFailedCount`, `pinLockedUntil`, `deleteToken`, `deleteTokenExpiresAt`; `Session.pinVerifiedUntil` |
| 4 | `curriculum_world_schema` (04) | `ContentStatus`, `MediaKind`; `MediaAsset`, `World`, `Subject`, `Topic`, `Lesson`, `LessonTranslation` |
| 5 | `activity_quiz_story_schema` (05) | `ActivityType`, `QuizQuestionFormat`; `Activity(+Translation)`, `Quiz`, `QuizQuestion(+Translation)`, `Story`, `StoryPage(+Translation)`; FK-upgrade `Lesson.activityId/quizId` |
| 6 | `progress_gamification_schema` (06) | 7 enums; `LessonProgress`, `QuizResponse`, `Badge`, `RewardLedger`, `Character`, `ChildCharacter`, `Streak`, `ScreenTimeSetting`, `SessionEvent`, `WeeklyReport`, `AIGenerationJob`; `ChildProfile.avatarCharacterId` FK. `ScreenTimeSetting` was later dropped (row 30). |
| 7 | `session_event_step_complete` (16) | `SessionEventType.step_complete` — the per-step marker file 06's enum omitted |
| 8 | `story_translations` (25) | `StoryTranslation` model — the child-facing story title, moral and title narration the `Story.title` note in §6 deferred to files 25–26 |
| 9 | `weekly_report_concepts` (30) | `Lesson.conceptsIntroduced String[]`; index `LessonProgress(childId, completedAt)` — the weekly report selects one child's completions inside a seven-day window, which the `(childId, lessonId)` unique cannot serve |
| 10 | `admin_auth_link` (31) | `AdminUser.authUserId` |
| 11 | `curriculum_updated_by` (32) | `updatedBy String?` on `World`/`Subject`/`Topic`/`Lesson` |
| 12 | `ai_job_linkage` (34) | `aiJobId String?` on `Lesson`, `Quiz`, `QuizQuestion`, `Story`, `Activity`, `MediaAsset` |
| 13 | `storypage_illustration_prompt` (35) | `StoryPage.illustrationPrompt String?` |
| 14 | `character_sheet` (36) | `CharacterSheet` model |
| 15 | `ai_job_review_note` (37) | `AIGenerationJob.reviewNote String?` |
| 16 | `remove_parent_pin` (—) | **Drops** `Parent.pinHash`, `pinFailedCount`, `pinLockoutStrikes`, `pinLockedUntil` and `Session.pinVerifiedUntil`. The parental PIN gate was retired on 2026-09-09. Rows 1 and 3 above remain the record of what added `pinHash` and the first two counters; `pinLockoutStrikes` came from `parent_pin_lockout_strikes`, which this table never listed. |
| 17 | `content_visibility_indexes_and_session_child_fk` (—) | Indexes on the `status`/`gradeLevels`/`sortOrder` columns every student query filters on; `session.activeChildProfileId` becomes a real foreign key to `ChildProfile` with `ON DELETE SET NULL` (it was a bare text column cleared by hand in `deleteChildProfile`). |
| 18 | `quiz_response_restrict_question_delete` (—) | `QuizResponse.questionId` changes from `ON DELETE CASCADE` to `RESTRICT`. Deleting a quiz question in the CMS used to erase every child's answer to it, which silently changed badge counts and weekly-report accuracy; the editor now answers `409 QUESTION_HAS_RESPONSES` first. The `ChildProfile` cascade is unchanged, so account deletion still removes the answers. |
| 19 | `lesson_progress_started_at` (—) | `LessonProgress.startedAt DateTime @default(now())`, written once. `updatedAt` moves on every step report, so the screen-time "lesson under way" grace measured from it could be held open indefinitely; `startedAt` bounds it (`LESSON_RESUME_CEILING_MS`). Existing rows take the migration time. The grace went with screen-time controls (row 30); the column stays. |
| 20 | `admin_list_and_analytics_indexes` (—) | `LessonProgress(completedAt)` for the admin analytics window count (the existing `(childId, completedAt)` leads with `childId` and cannot serve it); `MediaAsset(kind, createdAt)` for the media library list. |
| 21 | `lesson_video_poster` (17) | `LessonTranslation.videoPosterAssetId String?` → `MediaAsset` (`ON DELETE SET NULL`), the still the player paints over the first seconds of buffering. |
| 22 | `curriculum_name_translations` (—) | Child-facing names per locale for `World`, `Subject` and `Topic`; `LessonTranslation.title` (backfilled from `Lesson.title`). The internal `name`/`title` columns keep their meaning. |
| 23 | `quiz_response_attempts` (22) | `QuizResponse.attempts Int @default(1)`. `isCorrect` records only the first attempt; this is what separates an instant answer from three taps. |
| 24 | `reward_ledger_unique_grant` (23) | Unique `RewardLedger(childId, rewardType, sourceType, sourceId)` — the structural idempotency guard for replayed lessons and the once-a-day coin grant. |
| 25 | `story_narration_timings` (26) | Follow-along narration spans on the story translation row, and the moral's narration clip. |
| 26 | `session_event_occurred_at_index` (31) | `SessionEvent(occurredAt)` for the admin "active today" count, which has no `childId` to lead with. |
| 27 | `lesson_quiz_unique` (—) | `Lesson.quizId` becomes unique (`Quiz.lessons` → `Quiz.lesson`). The quiz-response route resolves the lesson from the quiz alone, so a shared quiz let a child's score land on the wrong lesson. The migration fails if a quiz is already shared. |
| 28 | `lesson_progress_restrict_delete_and_quiz_response_question_index` (—) | `LessonProgress.lessonId` changes from `ON DELETE CASCADE` to `RESTRICT` (a content delete no longer erases progress); index `QuizResponse(questionId)` for the restrict check and the editor's response count. |
| 29 | `ai_job_provenance` … `admin_access_token` (41) | Five migrations, split for `backend.md §3`: `AIJobSource`; `AIGenerationJob.source`, `requestedById` (FK `NOT VALID`, then validated), `client`, `clientRequestId`; index `(source, requestedById, createdAt)` and unique `(requestedById, clientRequestId)`, each `CONCURRENTLY` alone; the `AdminAccessToken` table with RLS. |
| 30 | `drop_screen_time_setting` (—) | **Drops** `ScreenTimeSetting`. Parental screen-time controls — daily limits and access windows — were removed on 2026-10-25 and nothing replaces them. Learning time (`SessionEvent`) is unaffected. Row 6 remains the record of what added the table. |
| 31 | `parent_pin_lockout_strikes` (—) | `Parent.pinLockoutStrikes` — escalating PIN lockouts. Dropped again by row 16. |
| 32 | `media_asset_url_index` … `story_ai_job_index` (—) | Seven single-index migrations (`CONCURRENTLY`, so one per file): `MediaAsset(url)` for the publish guards' `url IN (…)` lookup, and `aiJobId` on `MediaAsset`, `Lesson`, `Activity`, `Quiz`, `QuizQuestion`, `Story`. |
| 33 | `reward_ledger_source_id_check` → `_validate` → `_not_null` (—) | `RewardLedger.sourceId` becomes `NOT NULL` in three lock-friendly steps — a `NULL` would escape the row-24 unique, because Postgres treats `NULL`s as distinct. |
| 34 | `enable_row_level_security` (—) | RLS on every table, with no policies. Supabase's Data API serves `public` to anyone holding the (public) anon key; RLS without policies refuses every role but the owner, and Prisma connects as the owner. **A new table needs the same `ENABLE ROW LEVEL SECURITY` line.** |

**The 2026-12-16 retarget and the removal of in-app AI (specs 42–50), and subjects in place of worlds (spec 54).** All migrated.

| Spec | Migration | Changes |
|---|---|---|
| 42 | `grade_level_class_1_5` | New `GradeLevel` (`CLASS_1`…`CLASS_5`); `NURSERY`/`KG1`/`KG2` mapped to `CLASS_1` on `ChildProfile.gradeLevel` and every `gradeLevels[]`; old type dropped. Age bounds 6–10 live in code. |
| 43 | `child_profile_read_aloud` | `ChildProfile.readAloud Boolean`, backfilled from the class (FR-PROF-08). |
| 44 | `explainer_cards`, `drop_media_kind_video` | **Shipped.** `LessonStep.video` renamed `explain`; `Lesson.explainer Json?` and `explainerSchemaVersion Int @default(1)` added; `LessonTranslation.videoAssetId` and `videoPosterAssetId` (row 21) dropped. The second migration recreates `MediaKind` without `video` and refuses to run while a `video` row remains (`purge:video-assets` first). Reverses row 21. |
| 45 | `ai_provider_calls` | **Shipped** (`20261218000000_ai_provider_calls`, one migration). `AIJobSource.gemini` renamed `in_app` and the default changed; `AIProvider`, `AIProviderCallOutcome`; `AIGenerationJob.provider`, `model`; the `AIProviderCall` table with its FK (`ON DELETE SET NULL`), indexes `(jobId)`, `(provider, createdAt)`, `(task, createdAt)` — plain, since the table is new and empty — and RLS. |
| 46–47 | `ai_job_prompt_version`, `ai_job_review_report` | **Shipped.** `AIGenerationJob.promptVersion`, `reviewReport`. |
| 48 | `quiz_servings`, `quiz_response_hints_used` | **Shipped.** The `QuizServing` table with RLS; `QuizResponse.hintsUsed Int @default(0)`. `difficulty`/`hints` need no migration — optional fields within quiz `schemaVersion` 1. |
| 49 | `weekly_report_ai_note` | `WeeklyReport.aiNote Json?`. `Lesson.conceptsIntroduced` is not dropped. |
| 50 | `remove_ai_authoring` | Drops `AIGenerationJob`, `AIProviderCall`, `AdminAccessToken`, `CharacterSheet`, their enums, every `aiJobId`, `StoryPage.illustrationPrompt` and `WeeklyReport.aiNote`. Refuses to run while linked content still awaits AI review. Reverses rows 12–15, 29, 45–47 and 49. |
| 54 | `subjects_replace_worlds` | `Subject` gains `palette`, `icon` and `mascotAssetId`, filled for the five seeded subjects; `World`, `WorldTranslation`, `Lesson.worldId` and `Story.worldId` are dropped. Refuses to run while a published lesson or story sits in a world that is not published, because dropping the world would show it. Reverses the world parts of rows 4, 11 and 22. |
| — | `two_content_statuses` | `ContentStatus` keeps only `draft` and `published`; every other status becomes `draft`. |
| — | `story_quiz` | `Story.quiz Json @default("[]")`. |
| — | `user_sign_up_campaign` | `User.signUpSource String?` and `User.signUpCampaign String?`. Nullable, so the previous release runs against it. |

> **Ordering note:** rows are numbered in the order this table grew, not the order Prisma applies them. Prisma applies migrations by the timestamp prefix of their directory names — `auth_profile_schema` (2026-06-17) runs before `curriculum_world_schema` (2026-07-03), which runs before `add_better_auth_tables` (2026-08-04). The **end state** is what the sections above describe.

---

_End of Database Design — KidLearn v1.0_
