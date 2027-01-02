# KidLearn — Project Requirement Details (Master Document)

> **What this is:** the master list of what KidLearn must do — every `FR-*` (functional) and `NFR-*` (non-functional) requirement ID that code, commits and other documents cite. **Read it** first when joining, and whenever you need to know whether a behaviour is required, out of scope, or retired.
>
> **Status:** authoritative for *what* the product does. **v2.0, 2026-12-16** — retargeted to Class 1–5 (ages 6–10) on the Bangladesh NCTB curriculum, lesson video replaced by illustrated explainer cards (§12 resolutions 9–10). **2026-12-29** — in-app AI removed; content is written locally and pushed (resolution 12). *How* it is built lives elsewhere: [`design.md`](./design.md) (visual system), [`database-design.md`](./database-design.md) (schema), [`user-journey-manual.md`](./user-journey-manual.md) (screens and flows), [`standards/`](./standards/) (code rules), [`runbook.md`](./runbook.md) (operations).
>
> **Sources:** Learning Adventure Functional Requirements v1.0, and the original product brief (`key-description.md`, since removed from the repository — `git log --all -- document/key-description.md` finds it). §12 records where the two disagreed.

---

## Table of Contents

1. [Purpose & How to Use This Document](#1-purpose--how-to-use-this-document)
2. [Product Vision](#2-product-vision)
3. [Core Product Pillars](#3-core-product-pillars)
4. [User Roles & Permissions](#4-user-roles--permissions)
5. [Functional Requirements](#5-functional-requirements)
   - [5.1 Authentication & Parent Accounts](#51-authentication--parent-accounts-fr-auth)
   - [5.2 Child Profiles](#52-child-profiles-fr-prof)
   - [5.3 Curriculum Structure](#53-curriculum-structure-fr-curr)
   - [5.4 Learning Worlds — retired](#54-learning-worlds--retired-fr-world)
   - [5.5 Lesson Experience](#55-lesson-experience-fr-lsn)
   - [5.6 Interactive Activities](#56-interactive-activities-fr-act)
   - [5.7 Quiz System](#57-quiz-system-fr-quiz)
   - [5.8 Story Library](#58-story-library-fr-story)
   - [5.9 Gamification & Rewards](#59-gamification--rewards-fr-gam)
   - [5.10 Multilingual Support](#510-multilingual-support-fr-i18n)
   - [5.11 Parent Dashboard & Reports](#511-parent-dashboard--reports-fr-dash)
   - [5.12 Learning Time](#512-learning-time-fr-time)
   - [5.13 AI-Assisted Content](#513-ai-assisted-content-fr-ai)
   - [5.14 Admin Content Management](#514-admin-content-management-fr-cms)
   - [5.15 Public Site](#515-public-site-fr-site)
6. [Non-Functional Requirements](#6-non-functional-requirements)
7. [Technical Architecture](#7-technical-architecture)
8. [Data Model Overview](#8-data-model-overview)
9. [Deployment Strategy (Vercel Frontend + Single AWS Box)](#9-deployment-strategy-vercel-frontend--single-aws-box)
10. [MVP Scope](#10-mvp-scope)
11. [Phased Roadmap](#11-phased-roadmap)
12. [Assumptions & Resolved Conflicts](#12-assumptions--resolved-conflicts)

---

## 1. Purpose & How to Use This Document

This is the **single master document** for the KidLearn platform ("Learning Adventure"). Every feature, schema, API route, UI screen, and content pipeline must trace back to a requirement ID defined here.

- Requirement IDs follow the pattern `FR-<MODULE>-<NN>` (functional) and `NFR-<MODULE>-<NN>` (non-functional).
- When implementing, reference the ID in plans, PRs, and commits (e.g. `feat: lesson player step flow (FR-LSN-01..05)`).
- If a new requirement emerges, **add it here first**, then implement.
- MVP-scoped requirements are marked **[MVP]**; **[MVP — architectural]** means the MVP must not rule it out, even if nothing user-visible ships. Unmarked requirements are post-MVP unless stated otherwise.
- **IDs are never renumbered or reused.** A dropped requirement is struck through and marked *Retired* with a date (FR-AUTH-04), or noted above its table (FR-TIME-01..05); gaps such as FR-AUTH-01 and FR-GAM-03 are requirements removed before this document's first version.
- **Glossary:** a *subject* is what a child picks on the home page and what every lesson belongs to (§5.3); *grade levels* are Class 1 to Class 5 of Bangladeshi primary school (§5.3); *explainer cards* are the illustrated text cards that teach a lesson's concept (FR-LSN-02).

---

## 2. Product Vision

KidLearn is an international-standard, web-based educational platform for primary-school children aged **6 to 10** (**Class 1 to Class 5**), following the Bangladesh **NCTB** primary curriculum. It delivers safe, fun, gamified, and class-appropriate learning across Bangla, English, Mathematics, Science, and Bangladesh & Global Studies through illustrated lessons, interactive activities, stories, and quizzes — designed for focused **30-to-60-minute daily sessions** broken into short micro-activities to prevent screen fatigue.

The platform:

- Is **reading-first and voice-assisted** — children read short, illustrated text, and any text can be read aloud on demand for early or struggling readers.
- Supports **multiple languages** natively (English and Bangla at launch).
- Gives parents full visibility (progress, learning time, activity).
- Has its lessons, stories and quizzes written with AI help on the author's own computer, checked against shared schemas, and published only by a person.
- Launches on **low-cost hosting** — the frontend on Vercel's free tier and one small cloud instance running both environments' APIs, roughly $13.75/month (§9) — with an architecture that scales modularly to higher grades and more languages without rework.

---

## 3. Core Product Pillars

### Pillar A — Age-Appropriate Experience

Short, plain text sized for young readers, always paired with an illustration or diagram. Navigation via clear icons, micro-animations, and a friendly mascot. Comfortable touch targets. Any instruction, card or question can be read aloud on demand — on by default for Class 1–2, off by default for Class 3–5, and switchable per child.

### Pillar B — Chunked Learning Flow

A daily learning journey of 30–60 minutes composed of micro-activities (e.g. 3–6 illustrated explainer cards, short activity, 5–8 question quiz, reward ceremony). Children always know what comes next because every lesson follows the same five-step structure (§5.5).

### Pillar C — Dual-Portal System

- **Student Portal:** immersive, distraction-free, gamified. No external links, no ads, no social features.
- **Parent Dashboard:** reached from the signed-in Google session, for analytics, settings, and language management.

### Pillar D — Written Locally, Published by a Person

Lessons, explainer cards, stories, quizzes and hints are written as files with an AI coding assistant, checked against the shared schemas and class rules, tested on a local copy of the site, and pushed to production by a person (§5.13). The website runs no AI, and no live model output ever reaches a child.

### Pillar E — Internationalization & Modular Scaling

i18n is built in from day one (interface, narration, quiz text, story text). The data model is grade-agnostic so Class 6+, another national curriculum, or another language can be added without altering base code.

---

## 4. User Roles & Permissions

### 4.1 Student (child, Class 1–5, ages 6–10)

Students never register themselves — profiles are always created and managed by a parent. A student can:

- Select their profile and character avatar
- Browse and start lessons matched to their grade level and language
- Read illustrated explainer cards, and hear any card or question read aloud
- Complete interactive activities and quizzes
- Earn stars, coins, and badges; unlock new characters
- Read and listen to stories
- Switch the display language between available options

A student **cannot**: contact other users or see content outside their grade level. Parent settings are a separate surface, but nothing prevents a child who taps the exit from reaching it (see [§12 resolution 6](#12-assumptions--resolved-conflicts)).

### 4.2 Parent

An adult who registers and manages up to 5 child profiles. A parent can:

- Only Google login
- Create, edit, and delete child profiles (max 5)
- View each child's progress and activity history

### 4.3 Administrator (internal)

- Creates and manages the full curriculum (subjects, topics, lessons)
- Uploads images and audio files
- Reviews and publishes every lesson, quiz and story
- Manages quiz questions and reward badges
- Views platform-wide usage and analytics, and progress by class and subject
- Views the list of parents and their children

---

## 5. Functional Requirements

### 5.1 Authentication & Parent Accounts (FR-AUTH)

| ID         | Requirement                                                                                                                                                   | Scope |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| FR-AUTH-02 | Parents can register/sign in with Google OAuth.                                                                                                               | [MVP] |
| FR-AUTH-03 | Parent consent is required before any child profile can be created (COPPA).                                                                                   | [MVP] |
| ~~FR-AUTH-04~~ | ~~The parent dashboard and all settings are protected by a parental gate (PIN code) so a child using the device cannot enter parent areas.~~ **Retired 2026-09-09** — the PIN gate was removed for simplicity. A signed-in Google session is now the only barrier to the parent area. See resolution 6 in §12. | ~~[MVP]~~ |
| FR-AUTH-05 | Parents can request deletion of their account and all associated data; deletion removes all child profiles, progress, and personal data.                      | [MVP] |
| FR-AUTH-06 | Sessions for the student portal are profile-scoped: switching child profiles does not require parent re-authentication. | [MVP] |
| FR-AUTH-07 | A parent can sign out from the parent dashboard. Signing out revokes the session, which also ends the active child profile — the device returns to the sign-in screen for everyone using it. Added 2026-09-06, after the control shipped; recorded here so the requirement is not inferred from the code. | [MVP] |
| FR-AUTH-08 | When a new parent signs up after following a campaign link, the link's `utm_source` and `utm_campaign` are saved with the account and never change afterwards. Nothing is saved about a child, and account deletion removes them. Added 2027-01-02. | [MVP] |

### 5.2 Child Profiles (FR-PROF)

| ID         | Requirement                                                                                                                          | Scope |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| FR-PROF-01 | A parent can create up to 5 child profiles under one account.                                                                        | [MVP] |
| FR-PROF-02 | Profile creation captures: first name, age (6–10), class (Class 1 to Class 5), preferred display language, and a character avatar. | [MVP] |
| FR-PROF-03 | Content shown to a child (lessons, activities, stories) is filtered to their grade level and language preference.                    | [MVP] |
| FR-PROF-04 | The profile tracks full learning history: completed lessons, quiz results, earned rewards, unlocked characters, and current streaks. | [MVP] |
| FR-PROF-05 | A parent can update any profile detail at any time.                                                                                  | [MVP] |
| FR-PROF-06 | A parent can delete a child's profile, which removes that child's data.                                                              | [MVP] |
| FR-PROF-07 | Only the owning parent can see a child's profile and activity data, except what NFR-SAFE-02 lets administrators see. | [MVP] |
| FR-PROF-08 | A profile carries a **read-aloud** preference, defaulting to on for Class 1–2 and off for Class 3–5; a parent can change it, and the child can still play any single text on demand. Added 2026-12-16. | [MVP] |

### 5.3 Curriculum Structure (FR-CURR)

Content hierarchy: **Subject → Topic → Lesson**. Every piece of content is tagged with one or more grade levels and exists per-language.

| ID         | Requirement                                                                                                                                                                                                                                                                                                               | Scope                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| FR-CURR-01 | The curriculum follows the Bangladesh **NCTB** primary syllabus. Subjects: **Bangla**, **English**, **Mathematics** (Class 1–5), and **Primary Science** and **Bangladesh & Global Studies** (Class 3–5, as in NCTB). Topics are the NCTB textbook chapters. The former Social Skills subject is retired; its themes (sharing, respect, hygiene, safety) live in Bangladesh & Global Studies and in story morals. **General Knowledge** (Class 1–5) is KidLearn's own addition, not an NCTB subject. Revised 2026-12-29. | [MVP: subset — see §10] |
| FR-CURR-02 | All content is tagged to one or more grade levels: **Class 1** (age 6) to **Class 5** (age 10). Only content tagged to a child's class is shown to them. Revised 2026-12-16 (was Nursery / KG-1 / KG-2). | [MVP: Class 1–3] |
| FR-CURR-03 | The curriculum data model is grade-agnostic: new classes (Class 6, …) or another syllabus can be added as data without code changes. | [MVP — architectural] |
| FR-CURR-04 | Admins can create, edit, reorder, and permanently delete subjects, topics, and lessons.                                                                                                                                                                                                                                            | [MVP]                   |
| FR-CURR-05 | A child chooses by subject. Each subject carries its own look as data — two colours, a picture from a fixed set, and an optional character that greets and cheers in its lessons — so a new subject needs no code change to appear. Its home-page card is a drawing made for each class; until one is drawn, the card shows the class's scene with the subject's icon. Added 2026-12-29. | [MVP — architectural] |

### 5.4 Learning Worlds — retired (FR-WORLD)

FR-WORLD-01 to FR-WORLD-05 set every lesson in a Jungle, Ocean or Space world. They were retired on 2026-12-29
(spec 54): the world told a child nothing about what they would learn, and every lesson already had a subject.
FR-CURR-05 carries the look instead. The IDs are not reused.

### 5.5 Lesson Experience (FR-LSN)

Every lesson follows the same five-step structure, in order, so children always know what to expect:

| ID        | Step                  | Requirement                                                                                                                | Scope |
| --------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----- |
| FR-LSN-01 | 1. Introduction | A friendly character greets the child and says, in short encouraging text (read aloud on demand), what they will learn. | [MVP] |
| FR-LSN-02 | 2. Explain | **3–6 illustrated explainer cards** deliver the concept: each card is a short text (≤ 60 words) with an illustration or a data-driven diagram (number line, ten-frame, fraction bar, labelled picture, bar chart), and optional narration. Cards are a versioned JSON payload rendered by a generic engine, like activities. The step completes when the child reaches the last card. Revised 2026-12-16 — was a 1–3 minute animated video (resolution 10). | [MVP] |
| FR-LSN-03 | 3. Practice Activity  | The child completes one hands-on interactive activity (one of the four types in §5.6).                                     | [MVP] |
| FR-LSN-04 | 4. Quiz | The child answers 5–8 questions (formats in §5.7), with hints after a wrong attempt and options sized for touch. | [MVP] |
| FR-LSN-05 | 5. Reward Celebration | A celebration screen shows the stars, coins, and badges earned; an animated character celebrates with the child.           | [MVP] |
| FR-LSN-06 | —                     | Lesson progress is saved per step; an interrupted lesson can resume from the last completed step.                          | [MVP] |
| FR-LSN-07 | —                     | Lesson completion, quiz score, and time spent are recorded against the child's profile for dashboard/report use.           | [MVP] |

### 5.6 Interactive Activities (FR-ACT)

Four activity types are used in the practice step. All run as dynamic frontend modules driven by structured JSON definitions (stored as Postgres `JSONB`), so new content requires no code changes.

| ID        | Type                    | Requirement                                                                                                                                                                      | Scope                 |
| --------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| FR-ACT-01 | Drag and Drop           | Child drags an item onto the correct matching target (e.g. the word "Apple" onto a picture of an apple).                                                                         | [MVP]                 |
| FR-ACT-02 | Trace Letters & Numbers | Child traces a Bangla or English letter, a Bangla conjunct, or a number along a dotted guide path with finger (touch) or mouse. | [MVP] |
| FR-ACT-03 | Match Objects           | Child connects items in two sets by drawing a line or tapping pairs (e.g. number 3 ↔ three apples).                                                                              | [MVP]                 |
| FR-ACT-04 | Puzzle                  | Child drags picture pieces into position to complete an image.                                                                                                                   | [MVP]                 |
| FR-ACT-05 | Feedback                | Every activity gives immediate feedback: cheerful sound + animation on success, gentle encouraging prompt on a wrong attempt. Children can always retry; there is no fail state. | [MVP]                 |
| FR-ACT-06 | JSON-driven             | Each activity instance is fully described by a versioned JSON payload (type, assets, targets, correct mappings, audio refs) rendered by a generic activity engine.               | [MVP — architectural] |

### 5.7 Quiz System (FR-QUIZ)

Quizzes end every lesson. They are low-pressure and encouraging — never test-like.

| ID         | Requirement                                                                                  | Scope                 |
| ---------- | -------------------------------------------------------------------------------------------- | --------------------- |
| FR-QUIZ-01 | **Multiple Choice:** select one correct answer from 3–4 picture- or text-based options.      | [MVP]                 |
| FR-QUIZ-02 | **Match the Pair:** connect items from two columns by tapping or dragging.                   | [MVP]                 |
| FR-QUIZ-03 | **Drag-and-Drop Answer:** drag the correct answer into a blank in a sentence or picture.     | [MVP]                 |
| FR-QUIZ-04 | **Picture Selection:** select the correct picture from a set in response to a question.      | [MVP]                 |
| FR-QUIZ-05 | Every question can be read aloud on demand in the child's language. Question audio is expected for Class 1–2 content and optional for Class 3–5; a question without audio still renders, with the read-aloud control hidden. Revised 2026-12-16. | [MVP] |
| FR-QUIZ-06 | After submitting all answers, the child sees their score and receives rewards (per §5.9).    | [MVP]                 |
| FR-QUIZ-07 | Quiz definitions are JSON payloads (`JSONB`), same engine pattern as activities (FR-ACT-06). | [MVP — architectural] |
| FR-QUIZ-08 | Per-question responses and accuracy are stored for the parent dashboard and weekly reports.  | [MVP]                 |
| FR-QUIZ-09 | **Hints:** each question may carry 1–2 hints, written and approved with the quiz (FR-AI-07). A hint appears after a wrong attempt; using one lowers the coins for that question but never blocks progress. Hints are stored in the quiz payload — nothing is generated while a child plays. Added 2026-12-16. | [MVP] |
| FR-QUIZ-10 | **Adaptive difficulty:** every question is tagged `easy`, `medium` or `hard`. The server picks each quiz's mix from the child's recent accuracy in that subject (more `easy` after low accuracy, more `hard` after high), using fixed rules — no model runs at play time. Added 2026-12-16. | [MVP] |

### 5.8 Story Library (FR-STORY)

| ID          | Requirement                                                                                    | Scope |
| ----------- | ---------------------------------------------------------------------------------------------- | ----- |
| FR-STORY-01 | A dedicated story library is accessible from the main menu at any time, separate from lessons. | [MVP] |
| FR-STORY-02 | Each story is short, illustrated, and written for the child's class; every page has text, and narration plays on demand (automatically when read-aloud is on, FR-PROF-08). | [MVP] |
| FR-STORY-03 | Each story has a simple moral or learning theme (sharing, kindness, curiosity, …).             | [MVP] |
| FR-STORY-04 | Stories belong to no subject and are listed oldest first. Revised 2026-12-29 (was: stories feature characters from the learning worlds). | [MVP] |
| FR-STORY-05 | Every story is available in all supported languages: text always, narration where a clip has been uploaded (resolution 12). | [MVP] |
| FR-STORY-06 | Stories can be replayed unlimited times.                                                       | [MVP] |
| FR-STORY-07 | Completing a story earns the child a small reward.                                             | [MVP] |
| FR-STORY-08 | MVP launches with a starter library of **20 stories**.                                         | [MVP] |
| FR-STORY-09 | Turning a story page makes no sound. Added 2026-12-30. | [MVP] |
| FR-STORY-10 | After the last page the child can answer 3–5 questions about what the story said and what it teaches. A story may have no quiz, but one with only 1 or 2 questions cannot be published. It is practice: answers are not recorded and earn nothing. Added 2026-12-30. | [MVP] |

### 5.9 Gamification & Rewards (FR-GAM)

| ID        | Requirement                                                                                                                                                                                                                                                                                                    | Scope                                                |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| FR-GAM-01 | **Stars** are earned by completing lessons and quizzes.                                                                                                                                                                                                                                                        | [MVP]                                                |
| FR-GAM-02 | **Coins** are earned for correct answers and daily activity.                                                                                                                                                                                                                                                   | [MVP]                                                |
| FR-GAM-04 | **Badges** are earned by reaching milestones. Initial set: Bangla Reader (all Bangla lessons in the child's class), English Explorer (all English lessons), Math Champion (all Mathematics lessons), Science Star (all Science lessons), Reading Star (10 stories), Streak Starter (3-day streak), Week Warrior (7-day streak). Badges are admin-manageable data, not code. | [MVP] |
| FR-GAM-05 | **Character unlocking:** every child starts with one default avatar character; more animal characters unlock progressively as rewards accumulate.                                                                                                                                                              | [MVP]                                                |
| FR-GAM-06 | **Learning streaks:** the platform tracks consecutive days with ≥1 learning activity; the current streak is shown on the child's home screen and milestone streaks trigger special celebration animations.                                                                                                     | [MVP]                                                |
| FR-GAM-07 | Reward grants are recorded with timestamps so they appear in recent activity and weekly reports.                                                                                                                                                                                                               | [MVP]                                                |
| FR-GAM-08 | Rewards have no monetary value and cannot be purchased — they are earned only through learning activity.                                                                                                                                                                                                       | [MVP]                                                |

### 5.10 Multilingual Support (FR-I18N)

| ID         | Requirement                                                                                                                                                                                                                     | Scope                 |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| FR-I18N-01 | All content — explainer cards, quiz questions and hints, story text, narration where present, and the app interface — is available in **English and Bangla** in Phase 1. English and Bangla are also *subjects* (FR-CURR-01); a lesson from a Bangla or English textbook is wholly in that language, instructions included, whatever the child's display language; only the app interface around it follows the child. Changed 2027-01-01. | [MVP] |
| FR-I18N-02 | Language can be switched at any time from settings, by parent or child; the child's preference is remembered in their profile.                                                                                                  | [MVP]                 |
| FR-I18N-03 | The i18n architecture (e.g. `i18next` on the frontend, per-language asset references in the database) supports instant toggling of language assets — audio, text, and localized visual cues — without reload-breaking behavior. | [MVP — architectural] |
| FR-I18N-04 | New languages are added as data/asset sets, not code: **Arabic** in Phase 2; **Hindi and Spanish** in Phase 3.                                                                                                                  | Phase 2/3             |
| FR-I18N-05 | Audio narration is uploaded and stored per language.                                                                                                                                                            | [MVP]                 |

### 5.11 Parent Dashboard & Reports (FR-DASH)

| ID         | Requirement                                                                                                                                                                                                                                                          | Scope |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| FR-DASH-01 | After login, the parent sees a per-child summary of learning activity.                                                                                                                                                                                | [MVP] |
| FR-DASH-02 | **Learning time:** minutes spent learning today, this week, and this month, per child.                                                                                                                                                                               | [MVP] |
| FR-DASH-03 | **Subject progress:** completion percentage per subject per child, highlighting strong and weak areas.                                                                                                                                                               | [MVP] |
| FR-DASH-04 | **Recent activity:** chronological list of lessons completed, stories read, and badges earned, with dates.                                                                                                                                                           | [MVP] |
| ~~FR-DASH-05~~ | ~~Weekly report~~ **Retired from the parent dashboard 2026-12-30** (resolution 15). | ~~[MVP]~~ |
| ~~FR-DASH-06~~ | ~~Past weekly reports~~ **Retired 2026-12-30** (resolution 15). | ~~[MVP]~~ |

### 5.12 Learning Time (FR-TIME)

FR-TIME-01..05 — per-child daily limits and access windows — were removed on 2026-10-25; nothing replaces them.

| ID         | Requirement                                                                                                                            | Scope                 |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| FR-TIME-06 | Learning time is measured server-side (activity heartbeats / session events) so refreshing the client can't lower or inflate a minute. | [MVP — architectural] |

### 5.13 AI-Assisted Content (FR-AI)

AI may help write content on the author's own computer; a person gates everything before publication.

| ID       | Requirement                                                                                                                                                                                                                                         | Scope                                                 |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| ~~FR-AI-01~~ | ~~AI Lesson Generator~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-02~~ | ~~AI Story Generator~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-03~~ | ~~AI Quiz Generator~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-04~~ | ~~AI Audio Narration~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-05~~ | ~~AI Image Generation~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-06~~ | ~~**Video/animation generation** for lesson content uses tools such as Google Veo, Runway Gen-3, or Mootion.~~ **Retired 2026-12-16** — lessons no longer use video (resolution 10). | ~~[MVP]~~ |
| FR-AI-07 | **Human review gate:** content written with AI help is saved as a draft and becomes visible to students only when an administrator publishes it. **Nothing is ever published automatically.** | [MVP — hard requirement] |
| ~~FR-AI-08~~ | ~~Logging of generation requests and review decisions~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-09~~ | ~~Character sheets for generated art~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| FR-AI-10 | **Local authoring:** content is written outside the website, on the administrator's own computer with an AI coding assistant, as a file that is checked against the shared content schemas and the class rules before it is saved as a draft in the local database. Tested, published content is then copied to production after a preview and a typed confirmation. The website holds no AI provider and no AI endpoint. Rewritten 2026-12-29. | [MVP] |
| ~~FR-AI-11~~ | ~~Provider routing~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-12~~ | ~~AI review report~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-13~~ | ~~Evaluations~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-14~~ | ~~AI observability and cost~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| ~~FR-AI-15~~ | ~~AI parent note~~ **Retired 2026-12-29** (resolution 12). | ~~[MVP]~~ |
| FR-AI-16 | **No live AI for children:** nothing a child sees is generated while they use the app. Added 2026-12-16. | [MVP — hard requirement] |

### 5.14 Admin Content Management (FR-CMS)

| ID        | Requirement                                                                                                                                                                                                | Scope                                     |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| FR-CMS-01 | Admins manage all content in a dedicated content-management area (subjects, topics, lessons, stories, quizzes, badges).                                                                                    | [MVP]                                     |
| FR-CMS-02 | Admins can upload audio and image files (stored on the media host, §9) in the form where each is used, with a preview at once. There is no separate media section. Video upload was removed 2026-12-16. Revised 2026-12-30. | [MVP] |
| FR-CMS-03 | Admins can write or edit quiz questions directly.                                                                                                                                                          | [MVP]                                     |
| FR-CMS-04 | Admins can preview any lesson end-to-end before it goes live.                                                                                                                                              | [MVP]                                     |
| ~~FR-CMS-05~~ | ~~AI review queue~~ **Retired 2026-12-29** (resolution 12). Drafts are reviewed in the ordinary editors. | ~~[MVP]~~ |
| FR-CMS-06 | Content is a draft or it is published. Publishing makes it available to students immediately; a draft is never shown to them. An admin can permanently delete any content, after being told how many children lose progress on it; stars and coins already earned stay. Revised 2026-12-29 (resolution 14). | [MVP] |
| FR-CMS-07 | Admins can view platform-wide usage and analytics, including progress for each class broken down by subject, as totals. | [MVP — totals; usage over time and retention Phase 2] |
| FR-CMS-08 | Admins can list and search parents and see each one's children (first name and class), and which post a parent signed up from (FR-AUTH-08). A child is withheld until their parent has accepted the current consent text. Added 2026-12-29. | [MVP] |

### 5.15 Public Site (FR-SITE)

| ID         | Requirement                                                                                                                                                                  | Scope |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| FR-SITE-01 | A public homepage at `/` says what KidLearn is and lets a visitor play a lesson at once (FR-SITE-06), and offers one-tap entry to parent sign-in and, for a signed-in family, to the Student Portal (profile picker). It is not part of the Student Portal. Reworded 2027-01-02. | [MVP] |
| FR-SITE-02 | Public guides for parents and for admins explain, in plain language, how to use their portal, and link to the full manuals.                                                  | [MVP] |
| FR-SITE-03 | A public engineering guide explains the architecture and system design for developers and recruiters, and links to the full design documents.                                | [MVP] |
| FR-SITE-04 | A public privacy page at `/privacy`, linked from the site footer, says what is kept, who sees it, which services are used, how long backups last and how to delete it. Added 2027-01-01. | [MVP] |
| FR-SITE-05 | A first visit opens in the browser's language. A `?lang=bn` or `?lang=en` link sets it instead, and a language the visitor chose always wins. Added 2027-01-01. | [MVP] |
| FR-SITE-06 | The first two published lessons of every class and subject can be played by anyone, without signing in. The server decides which lessons are open and refuses the rest. A visitor plays the whole lesson; nothing about them is saved, and no stars or coins are paid. The end asks a parent to sign in. Added 2027-01-02. | [MVP] |

---

## 6. Non-Functional Requirements

### 6.1 Accessibility (NFR-A11Y)

| ID          | Requirement                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-A11Y-01 | Children can use the platform independently: instructions are short, plain text a Class 1 reader can follow, always paired with an icon or picture, and every instruction can be read aloud on demand (FR-PROF-08). Revised 2026-12-16 — was "without reading". |
| NFR-A11Y-02 | All buttons and interactive elements are large enough for small fingers (generous touch targets; see `document/design.md` for exact sizes). |
| NFR-A11Y-03 | A high-contrast display mode is available for children with visual sensitivities.                                                           |
| NFR-A11Y-04 | An optional dyslexia-friendly font is available.                                                                                            |
| NFR-A11Y-05 | All animations can be paused; respect reduced-motion preferences.                                                                           |
| NFR-A11Y-06 | Full keyboard-only navigation is supported across the platform.                                                                             |

### 6.2 Safety & Privacy (NFR-SAFE)

| ID          | Requirement                                                                                                 |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| NFR-SAFE-01 | No social features of any kind: no messaging, chat, comments, or child-to-child contact.                    |
| NFR-SAFE-02 | A child's profile and activity data are visible only to their own parent, with one exception: administrators can see a child's first name and class beside their parent (FR-CMS-08), once that parent has accepted consent text saying so. Administrators see progress only as class totals, counting only children whose parent has accepted that text, and none where fewer than five children are in the class, have started the subject or, for the average, have a quiz score. Amended 2026-12-29 (resolution 13). |
| NFR-SAFE-03 | Verified parental consent precedes any child-profile creation.                                              |
| NFR-SAFE-04 | No child personal data is shared with third parties or used for advertising. No ads anywhere. A page address sent to web analytics carries no child identifier, and nothing of its query string but the `utm_*` tags. |
| NFR-SAFE-05 | Full account + data deletion on parent request.                                                             |
| NFR-SAFE-06 | Compliance with **COPPA** and **GDPR** (data minimisation, consent records, right to erasure, data export). |
| NFR-SAFE-07 | Student portal contains no external links and no mechanisms that navigate the child off-platform.           |
| NFR-SAFE-08 | No child or parent personal data is sent to any AI provider: the website calls none, and content files hold curriculum text only. No live model output is shown to a child (FR-AI-16). |

### 6.3 Performance & Device Targets (NFR-PERF)

| ID          | Requirement                                                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-PERF-01 | **Primary devices are phones and tablets** used by children; the experience is mobile-first and responsive up to desktop. Both portrait and landscape are handled gracefully. |
| NFR-PERF-02 | Media (audio/images) is served from a CDN-backed media host; diagrams render client-side from JSON; lesson screens stay responsive while media loads (skeletons, preloading next step). |
| NFR-PERF-03 | Works acceptably on mid-range tablets and modest network connections (content is short-form; assets optimized/compressed).                                                          |
| NFR-PERF-04 | Every network call must degrade gracefully — friendly loading states and retry with backoff, never a raw error. The §9 host is always on, so this now defends against slow and unreliable mobile connections rather than a sleeping backend.                                                         |

### 6.4 Scalability & Maintainability (NFR-SCALE)

| ID           | Requirement                                                                                                                                                     |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-SCALE-01 | The database and system architecture are symmetric/modular: higher grades, new subjects, and new languages roll out as **data**, not code rewrites. |
| NFR-SCALE-02 | Activity and quiz engines render from versioned JSON schemas; schema changes are additive and versioned.                                                        |
| NFR-SCALE-03 | The entire system (frontend + backend + shared packages) runs locally with a single command (`pnpm dev` via Turborepo).                                         |

---

## 7. Technical Architecture

### 7.1 Monorepo Layout

The repo is a **pnpm + Turborepo** monorepo: `apps/web` (Next.js — student portal, parent dashboard, admin CMS and public site), `apps/server` (Express REST API) and six shared packages (`ui`, `db`, `types`, `config`, `i18n`, `tokens`). The annotated layout, with what each directory may contain, is in the root [`CLAUDE.md`](../CLAUDE.md#layout--current-state); folder rules are in [`standards/frontend.md`](./standards/frontend.md) and [`standards/backend.md`](./standards/backend.md). Lint and format are **Biome**, repo-wide — there is no ESLint.

### 7.2 Stack Summary

| Layer             | Technology                                         | Notes                                                                       |
| ----------------- | -------------------------------------------------- | --------------------------------------------------------------------------- |
| Monorepo tooling  | Turborepo + pnpm 9 workspaces                      | `pnpm dev` runs web + server together                                       |
| Frontend          | Next.js 16 (App Router), React 19, Tailwind CSS v4 | Responsive; phones/tablets primary                                          |
| Backend           | Express 5 + TypeScript (ESM)                       | `apps/server`, port 4000 default, `tsx` in dev                              |
| Database          | PostgreSQL — Supabase free tier in production      | Single source of truth; relational data + `JSONB` for quiz/activity schemas |
| ORM / migrations  | Prisma 6                                           | Lives in `packages/db`, consumed by `apps/server`                           |
| i18n              | i18next (frontend) + per-language asset refs (DB)  | FR-I18N-03                                                                  |
| Content authoring | Claude Code on the author's computer → JSON files → `content:load` → `content:push` | FR-AI-10; see [`content-authoring-playbook.md`](./content-authoring-playbook.md) |
| Media hosting     | Cloudinary (free tier)                             | Images and audio                                                            |

### 7.3 Architectural Principles

1. **Content as data.** Lessons, activities, quizzes, badges, and languages are database rows + JSON payloads + media URLs. The frontend ships generic engines (lesson player, activity engine, quiz engine) that render whatever the data describes.
2. **Shared schemas.** JSON schemas / TypeScript types for activities and quizzes live in `packages/types`, shared by the frontend renderer, the backend validator, and `content:load` — one definition, three consumers.
3. **Server-authoritative progress.** Rewards, streaks, learning time, and completion are computed/recorded server-side; the client reports events.
4. **A person publishes.** Content rows carry a status (`draft` or `published`); student queries only ever see `published`.

---

## 8. Data Model Overview

The schema, its relations and its cascade rules are in [`database-design.md`](./database-design.md); [`packages/db/prisma/schema.prisma`](../packages/db/prisma/schema.prisma) is the source of truth. In outline:

- **Identity** — `Parent` (Google sign-in, consent record), `ChildProfile` (≤5 per parent), `AdminUser`; credentials and sessions belong to better-auth.
- **Curriculum** — `Subject → Topic → Lesson`, each with per-language `*Translation` rows.
- **Content engines** — `Activity`, `Quiz → QuizQuestion`, `Story → StoryPage`: versioned `JSONB` definitions plus per-language text and audio.
- **Progress & rewards** — `LessonProgress`, `QuizResponse`, `RewardLedger` (balances are sums, never stored counters), `Badge`, `Character` / `ChildCharacter`, `Streak`, `SessionEvent` (learning time is aggregated from these events — there is no `LearningTime` table), `WeeklyReport`.
- **Media** — `MediaAsset` (linked from the owning row by a named foreign key).

All content roots carry `status` (the publishing workflow in §7.3).

---

## 9. Deployment Strategy (Vercel Frontend + Single AWS Box)

**One environment, production, deployed from `dev`.** Merging a pull request into `dev` updates the website, the API and the database schema with no further step. Changed 2026-12-30: production tracked `main` before, and `dev` fed a separate development environment. That was dropped for simplicity, at the cost of a rehearsal before real users — `gates`, review and a backup before every migration are what stand in its place. The development row is kept as an option and is not running.

| Environment     | Branch | Web (Vercel)                          | API (EC2)                  | Database                       |
| --------------- | ------ | ------------------------------------- | -------------------------- | ------------------------------ |
| **Production**  | `dev`  | `kidlearn.net`, `www.kidlearn.net`    | `api.kidlearn.net`         | Supabase free project          |
| **Development** (optional, not running) | — | `dev.kidlearn.net` | `api.dev.kidlearn.net` | Postgres container on the box |

Within each environment the web and API hosts share one registrable domain, so they are the same site — different origins, but not third-party — and the parent session cookie stays `SameSite=Lax`. The frontend being hosted elsewhere does not change that.

| Layer                   | Platform                                                                        | Notes                                                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend (`apps/web`)   | Vercel Hobby, one project per environment, function region `bom1`                | `apps/web` has no route handlers and makes every API call from the browser, so no server secret reaches it. `NEXT_PUBLIC_*` are project-scoped and inlined at build time — changing one needs a redeploy, not a save.        |
| Host (APIs)             | One EC2 `t4g.small` (Graviton, 2 vCPU / 2 GiB) in `ap-south-1`, Docker Compose   | Always on — no cold starts. Three Compose projects: an edge stack and one per environment. No load balancer and no NAT gateway: each costs more per month than the instance itself.                                        |
| Ingress (APIs)          | Caddy, the only container binding a host port                                    | Terminates TLS for the two API hostnames with automatic Let's Encrypt certificates. Ports 443 and 80 are the only ones open; shell access is SSM Session Manager, so there is no inbound SSH rule.                        |
| Backend (`apps/server`) | Docker container per environment, one shared image                               | Configured entirely at runtime. `app.set("trust proxy", 1)` — Caddy is exactly one hop. Both environments run with `NODE_ENV=production`; what differs is hostnames, database, credentials and `ENABLE_API_DOCS`.         |
| Production database     | Supabase free project (PostgreSQL), `ap-south-1`                                 | Pooled connection (:6543) at runtime, direct (:5432) for migrations. Free ceilings: 500 MB, 5 GB egress/month, two active projects — one used. No point-in-time recovery, so a nightly `pg_dump` to S3 is ours.            |
| Development database    | `postgres:16-alpine` container, no published host port                           | Deliberately disposable and never backed up — wiping and reseeding it is the documented way to rehearse a migration, when this optional environment is running. No `pgbouncer` flags on its connection string.                               |
| Dev environment gating  | Basic auth in `apps/web/proxy.ts`, plus `X-Robots-Tag: noindex` on both dev hosts | Keeps an unreviewed-content build out of search results and casual reach. The API host is deliberately ungated so the OAuth callback is not interrupted; it holds no production data.                                     |
| Media assets            | Cloudinary free tier, a separate cloud per environment                           | Images and narration audio, CDN-served (NFR-PERF-02). Separate clouds keep test uploads out of the production media library. No video since 2026-12-16.                                                         |
| DNS                     | Cloudflare free tier, proxy off                                                   | Five records: three at Vercel, two at the Elastic IP. Route 53 does the same job for $0.50/month.                                                                                                                         |
| Secrets                 | AWS SSM Parameter Store, `SecureString` under `/kidlearn/prod/` and `/kidlearn/dev/` | Free on the Standard tier; Secrets Manager would be ~$16/month for the same ~35 values. The frontend's non-secret values live in Vercel project settings.                                                                |
| Images and deploys      | ECR (`linux/arm64`); GitHub Actions via an OIDC role and SSM Send-Command | On every merge into `dev`, after `gates`: build, back up if a migration is pending, migrate, restart, health-check, and put the last good release back on failure. Vercel's Git integration builds the frontend from the same push and publishes it once that job passes. No AWS key, SSH key or database credential is stored in GitHub. Off until the repository variable `DEPLOY_ENABLED` is `true`.  |

**Roughly $13.75/month** at steady state for both environments — instance, public IPv4 address, EBS, ECR and S3 backups; about $11.50 with a one-year EC2 Instance Savings Plan. Vercel Hobby and Cloudflare DNS are free. The AWS free tier moved to a six-month credit model on 2025-07-15, so nothing here is budgeted as free.

Vercel Hobby carries two conditions that are tracked rather than assumed away: it is licensed for non-commercial use, and it has no overage billing — exceeding a ceiling pauses the project rather than charging for the excess. `apps/web/Dockerfile` and `output: "standalone"` therefore stay in the repository, built by CI and deployed by nothing, so the frontend can move back onto the box in an afternoon if either condition fires.

Data between the environments is fully isolated — separate databases and separate Vercel projects, with no shared credential or network path. API runtime is not: one kernel, one disk, one Docker daemon, with memory limits on the dev stack so contention resolves in production's favour. Buying hard isolation means a second instance and nothing else in the design changes.

Per-app configuration follows each app's own template file; deployed values live in SSM or Vercel project settings and never in the repository. The architecture must allow upgrading any single layer — a managed database, a second instance behind a load balancer, a CDN in front — without touching the others.

**`document/runbook.md` is the operational companion to this section.** It holds the full per-environment variable inventory, both deploy and rollback procedures, the DNS records, the backup and restore steps, and the escape-hatch procedure — everything this section states as a decision, it states as a command.

**`document/deployment/` is the one-time provisioning guide** — the same work in order, written for a first AWS deployment, with every command spelled out. The runbook is for when something is wrong; `deployment/` is for when nothing exists yet.

---

## 10. MVP Scope

The first release validates the core product with real users before expanding.

**Grades:** Class 1–3 (ages 6–8)
**Languages:** English and Bangla

**Content included:**

- Bangla — NCTB *Amar Bangla Boi* Class 1–3: letters and conjuncts, reading short passages, vocabulary
- English — NCTB *English for Today* Class 1–3: letters, phonics, words, simple sentences
- Mathematics — NCTB *Prathomik Gonit* Class 1–3: numbers to 1000, addition and subtraction, multiplication and division facts, shapes, measurement, money, time
- Primary Science and Bangladesh & Global Studies — Class 3 chapters
- Stories — starter library of 20 stories across Class 1–3

A subset of chapters per book is enough for launch; every chapter is data (FR-CURR-03).

**Features included:**

- Full five-step lesson experience with explainer cards (FR-LSN-01..07)
- All four activity types + all four quiz formats, with hints and adaptive difficulty (FR-ACT, FR-QUIZ)
- Read-aloud narration on demand in English and Bangla (FR-I18N, FR-PROF-08)
- Rewards: stars, coins, badges, streaks, character unlocks (FR-GAM)
- Parent account + child profile management (FR-AUTH, FR-PROF)
- Parent dashboard with progress and recent activity (FR-DASH)
- Server-measured learning time (FR-TIME-06)
- Local content authoring with a previewed push to production (FR-AI-10), and the admin CMS (FR-CMS)

**Explicitly out of MVP scope:** Class 4–5 content, any live AI interaction with children, Arabic/Hindi/Spanish, teacher dashboards and classrooms, school administration, and (potentially late) PDF worksheets / offline downloads / personalised AI stories.

---

## 11. Phased Roadmap

| Phase             | Contents                                                                                                                                                                                                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 1 (MVP)** | Everything in §10.                                                                                                                                                                                                                                                                  |
| **Phase 2**       | Class 4–5 content (data only, NFR-SCALE-01); Arabic language; teacher role + virtual classrooms (lesson assignment, class progress); detailed admin analytics; PDF worksheets, offline downloads, and personalised AI stories if not shipped in MVP. |
| **Phase 3**       | Hindi and Spanish languages; Class 6+ or a second national curriculum (data-only, per NFR-SCALE-01); school administration features.                                                                                                                                                                        |

---

## 12. Assumptions & Resolved Conflicts

Where the two source documents disagreed, this master document resolves as follows:

1. **Age range:** Functional Requirements say ages 3–6 (Nursery/KG-1/KG-2); key-description says 3–5. **Resolution:** the platform targets ages **3–6** overall; the **MVP targets 3–5** (Nursery + KG-1), with KG-2 in Phase 2. **Superseded 2026-12-16 by resolution 9.**
2. **Lint tooling:** key-description proposes shared ESLint config; the repo uses **Biome** repo-wide. **Resolution:** Biome (per `CLAUDE.md` and `biome.json`).
3. **Package manager:** key-description says npm/yarn workspaces; the repo uses **pnpm 9**. **Resolution:** pnpm + Turborepo.
4. **Shared packages:** key-description planned `packages/db` for Prisma alongside `ui`, `types` and `config`. **Resolution:** adopted, and since joined by `i18n` and `tokens` (§7.1).
5. **Daily session length:** key-description's 30–60 minute daily journey is adopted as the design intent (Pillar B). It is not enforced: the parent-set limit that once bounded it (FR-TIME-01) was removed on 2026-10-25.
6. **Parental gate:** the PIN gate from key-description was adopted as a hard requirement (FR-AUTH-04) even though the Functional Requirements doc didn't specify it. **Reversed 2026-09-09:** the gate is removed and FR-AUTH-04 retired, for simplicity — it was the most cross-cutting feature in the codebase relative to what it delivered (five columns, three endpoints, eight middleware mounts, a React context with a grant-expiry timer).

   **The cost is on the record.** The Google session persists on a shared family tablet, so the lock icon in the Student Portal is now a one-tap door into a dashboard that can edit and delete child profiles and request account deletion. Two things soften it, both deliberately retained: the exit stays visually dull — an anonymous lock on every screen a child is using, named only on `/select-profile`, where no child is playing yet — and account deletion stays two-step behind a single-use token that expires in 15 minutes. Nothing else asks twice. **Changed 2026-12-30:** the lock is now the parent's round photo, still small and in the top corner. It is easier for a parent to find and more tempting for a child to tap. Re-introducing a parental gate is a product decision, not a bug fix; if it returns it should be designed against this note rather than restored from git history.
7. **Quiz/activity storage:** key-description's "LLM → JSON → Postgres `JSONB` → dynamic frontend modules" pattern is adopted as the architectural foundation for both activities and quizzes (FR-ACT-06, FR-QUIZ-07).
8. **Testing:** key-description named no test runner. **Resolution:** Vitest in every package with code to test; CI rules are in [`standards/general.md §5`](./standards/general.md).
9. **Audience retargeted to Class 1–5 (2026-12-16).** Ages 3–5 are too young for a screen-based learning product to be the right tool, and pre-readers forced every surface to be voice-first. The platform now serves **Class 1–5 (ages 6–10)** on the Bangladesh NCTB primary curriculum; the MVP ships Class 1–3. Consequences: grade levels are Class 1–5 (FR-CURR-02, FR-PROF-02); the UX moves from "visual-first, text-last" to "read first, hear on demand" (Pillar A, NFR-A11Y-01, FR-PROF-08); touch targets and type sizes are re-tuned for older children ([`design.md`](./design.md)); quizzes grow to 5–8 questions. No production child data existed at the time, so no profile migration path is offered beyond mapping old grades to Class 1 in the schema migration. Implementation: specs 42–43.
10. **Lesson video removed (2026-12-16).** Producing, translating and re-recording narrated video for every lesson in two languages was the most expensive and least maintainable part of the content pipeline, and AI video generation was never production-ready for it (FR-AI-06 was always "partially manual"). Step 2 is now **illustrated explainer cards** (FR-LSN-02): text + illustration or data-driven diagram, generated, reviewed and translated like any other payload. Activities, quizzes, rewards, streaks and stories are unchanged. Implementation: spec 44.
11. **Multi-provider AI (2026-12-16).** File 37a moved every AI task onto Gemini to stay inside free tiers. With free-tier keys now available for Anthropic, Google and OpenAI, each task goes to the provider that does it best (FR-AI-11), and a second provider reviews every draft (FR-AI-12). The design keeps 37a's constraint as a rule: the pipeline must work on any single key, and caps stay sized below each provider's free quota. Student- and parent-facing AI is limited to pre-generated, human-approved content (FR-AI-16) and an aggregate-only parent note (FR-AI-15). Implementation: specs 45–49. **Superseded by 12.**
12. **In-app AI removed (2026-12-29).** There is no budget or API key to run AI inside the website. The generators, AI Queue, AI review report, evals, provider layer, MCP endpoint, access tokens, character sheets and AI parent note are deleted. Content is written locally with Claude Code, tested against the local database, and pushed to production (FR-AI-10). The safety rules stand: a person publishes everything (FR-AI-07), and nothing is generated live (FR-AI-16). New content has no narration for now. Implementation: spec 50.
13. **Administrators can see families (2026-12-29).** NFR-SAFE-02 said only the parent could see a child's profile, so the admin panel held no family records. The owner needs to know who uses the platform, so administrators now see each parent's name and email with their children's first names and classes. A named child's progress stays with the parent, and no total is shown for a class of fewer than five children, a subject fewer than five have started, or an average of fewer than five children's scores, since it would describe a particular child. Because parents had agreed to the older promise, the consent text and its version changed, and a child is withheld from the list and left out of the totals until their parent accepts it. Implementation: spec 51.
14. **Approval steps removed (2026-12-29).** One person writes, checks and publishes everything, so submitting work to themselves for review added clicks and no safety. The `in_review`, `approved`, `rejected` and `archived` statuses are gone; content is a draft until that person publishes it. In place of archiving, content can be deleted for good, and children's progress on it goes too.
15. **Weekly report removed from the website, every class offered (2026-12-30).** Parents get what they need from the dashboard, so the weekly report page, its nav link and its guide copy are gone. The server still generates and stores reports (`GET /api/children/:id/reports` and the weekly job); removing those needs its own change. The child form now offers Class 1–5, not only the MVP's Class 1–3. A class with no published lessons shows a friendly empty state.

---

_End of Project Requirement Details — KidLearn Master Document v2.0_
