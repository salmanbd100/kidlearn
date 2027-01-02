# 56 — Open Lessons and the Public Site Redesign

> **Status:** design approved 2027-01-02; built on `feat/open-lessons-and-site-redesign`.
> **Requirement IDs:** FR-SITE-01..03, FR-SITE-06, NFR-SAFE-07, NFR-SAFE-06.

## Why

A parent who arrives from Facebook or YouTube must sign in with Google before seeing anything (`social-media-plan.md` §2,
number 1). The homepage also describes an app rather than showing one, and the guides are behind the product.

Goal: a visitor plays a real lesson within a minute, without an account. Non-goals: trying stories, saving a visitor's
stars, measuring campaigns (§2 number 5).

## Approaches

| | Trade-off | |
| --- | --- | --- |
| **A. The server opens the first two published lessons of every class and subject** | No upkeep; the owner steers it with lesson order | **Chosen** |
| B. An "open to all" switch on each lesson | Full control, but a migration, admin work and a push column, and a new subject opens nothing until someone remembers | Rejected |
| C. Lessons copied into the web app | No API, but they drift from the real ones | Rejected |

## Rules

- **Which lessons are open:** for each class, the first two lessons of each subject in the subject page's own order, under
  the same published and class gates a child gets. Anything else is a `404`, the same as a draft.
- `GET /api/open-lessons?lang=` lists every class with its published subjects, empty ones included. `GET
  /api/open-lessons/:id?lang=` returns one lesson. Both are public and read only content.
- **Nothing is saved:** no progress, event, heartbeat or quiz answer is sent. The one cookie is the
  language, and only when the visitor taps the language switch.
- The quiz is the mix a new child gets, the same for every visitor.
- `/try/[id]` plays it, outside the Student Portal: no active child, no parent corner. It links only to the homepage.
- The end says stars are kept after a parent signs in, and never that these stars were.

## Homepage

Hero with a playable puzzle (two rows of marbles, the trap of "More and less") · class picker with subject cards and open
lessons · the five steps of a lesson · what parents see and the promises · common questions. Admin and engineering links move
from the header to the footer. The chosen class is in the address (`?class=3`), so coming back from a lesson keeps it.

## Plan

1. Contracts in `packages/types/src/api/open-lessons.ts`; `open-lessons.{service,routes}.ts` in the server's `content`
   module; OpenAPI path; `open-lessons.service.db.test.ts` and `open-lessons.routes.test.ts`.
2. `LessonPlayer` gains `mode="sample"`; `app/(try)/try/[id]`; `SampleFinished`.
3. `features/site/home`: `HeroPuzzle`, `LessonPicker`, `LessonSteps`, `ParentPreview`, `HomeQuestions`.
4. Guides: new frame, and text brought up to date in both languages.
5. Requirements, user journeys, social media plan, tracker.

## Added after approval

- **Language switch for children (FR-I18N-02)**, asked for by the owner on 2027-01-02. It sits beside the parent's picture and
  in open lessons. While a child is playing it changes that child's profile only; on the profile picker and in an open
  lesson it changes the device only.
- **Read-aloud in an open lesson** follows the class in the address, as for a new child (FR-PROF-08): on for Class 1–2, off
  for Class 3–5. A link that names no class has it on.
- **The list is kept for a minute**, on the API per language and by the website, so a busy post does not take the database
  connections children use. Opening a lesson is always checked live.

## Done when

- A signed-out visitor plays an open lesson to the end at 360px and no write request is made.
- A third lesson, a draft, and a lesson under a draft topic are refused.
- `pnpm verify` passes.
