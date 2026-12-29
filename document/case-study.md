# KidLearn — Case Study

> **What this is:** one read that explains what KidLearn is for, what constrained it, which decisions shaped it, and how its content is made. It is written for reviewers, recruiters and engineers joining the project. Every claim links to the document or code that holds the detail.
>
> **Status (2026-12-29):** v1 (ages 3–6, video lessons) is built and deployed to the dev environment. v2 (this document's subject) is specified and being implemented spec by spec — [`implementation/42–50`](./implementation/00-progress-tracker.md). Anything not built yet is marked *(spec NN)*.

---

## 1. The problem

Bangladeshi parents who want their primary-school children to practise at home face a gap:

- The polished learning apps we found were in English, priced for Western markets, and taught a curriculum other than the one the child is examined on.
- Most Bangla-language practice material we found was PDFs and video channels — not interactive, not tracked, and surrounded by ads and external links.
- Parents cannot see what their child actually did or where they struggle.

KidLearn is a free, bilingual (English and Bangla) learning platform for **Class 1–5 (ages 6–10)** that follows the national **NCTB** primary syllabus, with a distraction-free student portal, a parent dashboard, and a content workflow that lets one person produce and maintain a curriculum's worth of lessons.

## 2. Constraints

| Constraint | Consequence |
| --- | --- |
| **Users are children.** COPPA/GDPR, no ads, no external links, no social features. | Safety is tested, not promised: a test fails if a student screen links off-site; Postgres row-level security is tested against a real database; the site calls no AI provider, so no child data reaches one ([NFR-SAFE](./project-requirement-details.md#62-safety--privacy-nfr-safe)). |
| **Two languages, everywhere.** Every lesson, question, story and audio clip exists in English and Bangla. | Content is data with per-language rows; a missing translation fails a parity test. Bangla must read as a teacher writes it, not as translated English, so a person checks every line. |
| **One builder, no content team.** | AI helps with the writing, but a human approves everything a child sees. |
| **About $14 a month.** Vercel Hobby, one small EC2 box, Supabase free tier, no AI budget. | No queue infrastructure and no AI on the server: content is written on the owner's computer ([§9](./project-requirement-details.md#9-deployment-strategy-vercel-frontend--single-aws-box)). |
| **Phones and tablets first**, on modest networks. | Text and SVG diagrams instead of video; everything degrades gracefully. |

## 3. Three decisions that reshaped the product

v1 was specified for ages 3–6. Building and using it changed three things — recorded as resolutions 9–12 in [the requirements](./project-requirement-details.md#12-assumptions--resolved-conflicts).

**Retarget to Class 1–5.** At three, a screen is rarely the right learning tool, and serving pre-readers forced every surface to be voice-first: required audio on every question, oversized targets, pre-placed puzzle pieces. Moving to ages 6–10 lets text carry the lesson, with read-aloud on demand for early readers, and it aligns the product with a syllabus parents already care about.

**Remove video.** Each lesson needed a 1–3 minute narrated video in two languages, made outside the app. It was the most expensive content to produce, the hardest to correct (a typo means re-rendering). It is replaced by **illustrated explainer cards**: 3–6 cards of short text with an illustration or a data-driven diagram (number line, ten-frame, fraction bar, labelled picture, bar chart) rendered as SVG from JSON. Cards are written, reviewed, translated and fixed like any other payload ([FR-LSN-02](./project-requirement-details.md#55-lesson-experience-fr-lsn), *spec 44*).

**Take AI out of the website.** v2 first put Claude, Gemini and OpenAI behind a routing layer inside the server, with a review queue, an MCP endpoint and evals. It needed keys and a budget the project does not have, and it was a large surface to keep safe for one author. It was removed (resolution 12). The author now writes with Claude Code locally, and the server only stores and serves content.

## 4. Architecture in one picture

```mermaid
flowchart LR
  child([Child]) --> web
  parent([Parent]) --> web
  admin([Admin]) --> web
  subgraph Vercel
    web["Next.js 16<br/>student · parent · admin · public site"]
  end
  subgraph EC2["AWS EC2 · Docker · Caddy"]
    api["Express 5 API<br/>server-authoritative progress"]
    jobs["Weekly reports · backups"]
  end
  web -- "REST + session cookie" --> api
  api --> db[("Postgres<br/>JSONB content · RLS")]
  local["Local copy<br/>Claude Code + test database"] -- "previewed push" --> db
  admin --> local
```

The shape that matters: **content is data** (versioned JSON payloads rendered by generic engines), **progress is server-authoritative** (the client reports events; the server pays rewards), and **AI never runs in the product**.

## 5. How content is made

The full steps are in the [content authoring playbook](./content-authoring-playbook.md).

1. **Write.** Claude Code writes a lesson or story as a JSON file, following a project skill that holds the format and the class rules.
2. **Check.** `content:load` validates it against the same Zod schemas the renderers use, plus the class rules: cards per lesson, words per card, questions per difficulty. It lists every problem at once and saves only drafts, only to a local database.
3. **Test.** The author reads and plays it in both languages on a local copy of the site, and publishes it there.
4. **Push.** `content:push` compares the local database with production and shows every change first. Applying it takes a typed confirmation and is one transaction.

The push is where the care went, because production holds children's progress:

- Lessons and questions keep their ids, so progress and answers stay attached to them.
- It never deletes or unpublishes a lesson or story. A question children have answered cannot be removed.
- It plans again inside the transaction and stops if anything changed since the preview.
- Its test suite runs it between two real databases, including a failure halfway through.

Two rules hold everywhere: **nothing is generated live for a child** ([FR-AI-16](./project-requirement-details.md#513-ai-assisted-content-fr-ai)), and **adaptive difficulty is rules, not a model**: questions are tagged easy, medium or hard, and the server picks the mix from the child's recent accuracy.

## 6. What the removal changed

Moving the writing out of the product removed three provider SDKs, a public endpoint, four database tables and the running cost of model calls. The typed payloads, the class rules and the human gate stayed.

## 7. How it is built

- **Spec-driven.** Each piece of work is a numbered spec in [`implementation/`](./implementation/00-progress-tracker.md) with requirement IDs and acceptance criteria; one spec, one pull request to `dev`.
- **One CI gate.** Lint, build, typecheck, the full test suite with coverage, real-Postgres suites and three Docker builds, required on `main` and `dev`.
- **Contracts that cannot drift.** Request and response schemas are shared Zod; the OpenAPI document is generated from them, and a test fails if any route is undocumented.
- **AI-assisted engineering, human-gated.** Claude Code works in the repository with project skills; every change still goes through review and CI.

## 8. What I would do next

- A teacher role and classroom assignments (Phase 2), which turns the parent dashboard into a deployment for schools.
- Offline lesson packs for low-connectivity homes.
- An evaluation loop fed by real outcomes: which explainer cards precede correct quiz answers.
