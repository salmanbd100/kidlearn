# KidLearn

[![CI](https://github.com/salmanbd100/kidlearn/actions/workflows/ci.yml/badge.svg)](https://github.com/salmanbd100/kidlearn/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![Express 5](https://img.shields.io/badge/Express-5-000?logo=express)

> A bilingual (English/Bangla) learning platform for Class 1–5 children (ages 6–10) on the Bangladesh NCTB curriculum, with a parent dashboard, an admin CMS and a multi-provider AI content pipeline — Claude, Gemini and OpenAI, each where it fits best — that never publishes without human review. I built it for my two daughters.

> **v2 in progress (December 2026).** The product is moving from ages 3–6 with video lessons to Class 1–5 with illustrated explainer cards and multi-provider AI. The documents describe the target; the code catches up spec by spec ([`implementation/42–49`](document/implementation/00-progress-tracker.md)). Why, and what it shows: [**case study**](document/case-study.md).

**[kidlearn.net](https://kidlearn.net)** · [API reference](https://api.dev.kidlearn.net/docs) · [Engineering guide](https://kidlearn.net/guide/engineering)

<p align="center">
  <img src="document/assets/readme/homepage-en.jpg" alt="KidLearn homepage in English" width="49%">
  <img src="document/assets/readme/homepage-bn.jpg" alt="KidLearn homepage in Bangla" width="49%">
  <img src="document/assets/readme/how-it-works.jpg" alt="How it works: pick your picture, play a lesson, earn stars" width="98%">
</p>

## Live

| Environment | Website | API | Deploys from |
|---|---|---|---|
| **Production** | <https://kidlearn.net> | <https://api.kidlearn.net> | `main` |
| **Dev** | <https://dev.kidlearn.net> | <https://api.dev.kidlearn.net> · [API reference](https://api.dev.kidlearn.net/docs) | `dev` |

Dev runs unreviewed builds against its own database and is not listed by search engines. The API reference is served on dev only.

---

## Engineering highlights

- **One schema, three uses.** Every request and response is a Zod schema in [`packages/types`](packages/types/src/api/). The API validates with it, the web app types against it, and the OpenAPI document at `/docs` is generated from it, so there is no hand-written spec to drift.
- **The docs can't fall behind the code.** [`coverage.test.ts`](apps/server/src/openapi/coverage.test.ts) walks the live Express routers and fails the build if any route is undocumented. Every successful response in a route test passes through [`assertContract`](apps/server/src/openapi/assert-contract.ts) against its published schema.
- **The server owns progress.** Stars, streaks, learning time and lesson completion are computed server-side. The server enforces lesson step order, needs evidence before it pays a completion, rate-limits client events and [refuses writes without current parental consent](apps/server/src/shared/middleware/require-consent.ts).
- **Content is data, not code.** Activities and quizzes are versioned JSONB payloads ([`activity`](packages/types/src/activity/), [`quiz`](packages/types/src/quiz/)) rendered by generic engines. A new lesson needs no deploy.
- **AI output is drafted, never published.** Each task goes to the provider that does it best (Claude for long-form lessons and stories, Gemini for quizzes, hints and images, OpenAI for moderation and fallback), a model from a *different* provider writes a review report on every draft, and the whole pipeline runs on any single key. Every call is logged with tokens, cost and latency, and prompt changes are measured against an eval set ([AI guide](document/ai-integration-guide.md)). Nothing a child sees is generated live. An [MCP server](apps/server/src/modules/mcp/) lets AI assistants author drafts too, scoped so they cannot publish. Only an admin moves content to `published`.
- **Child safety is enforced by tests.** The student portal has no ads, no external links and no social features. [`no-external-links.test.tsx`](<apps/web/app/(student)/no-external-links.test.tsx>) fails if any student screen links off-site. Postgres [row-level security](packages/db/prisma/migrations/20261010120000_enable_row_level_security/migration.sql) is [tested against a real database](apps/server/src/shared/testing/row-level-security.db.test.ts).
- **One gate for every change.** A single CI job runs lint, build, typecheck, 240+ test files with coverage, the real-Postgres suites and three Docker builds. It is a required check on `main` and `dev`, which only accept pull requests.

## Architecture

```mermaid
flowchart LR
  child([Child]) --> web
  parent([Parent]) --> web
  admin([Admin]) --> web
  subgraph Vercel
    web["Next.js 16 web app<br/>student portal · parent dashboard · admin CMS"]
  end
  subgraph EC2["AWS EC2 · Docker"]
    caddy[Caddy] --> api["Express 5 API<br/>better-auth · OpenAPI /docs"]
    jobs["Weekly reports · backups"]
  end
  web -- "REST + session cookie" --> caddy
  api --> db[("Supabase Postgres<br/>JSONB content · RLS")]
  jobs --> db
  api -- "route · generate · review" --> ai["Claude · Gemini · OpenAI<br/>Google Cloud TTS"]
  assistant([AI assistant]) -- "MCP · drafts only" --> caddy
  admin -.->|"review → publish"| api
```

---

## The Story Behind It

I am a developer and a father. The best educational apps I found for my daughters were too expensive, not available in Bangla, or not built around how young children actually learn. So I built one.

**KidLearn** ("Learning Adventure") is a safe, gamified web platform for primary-school children (Class 1–5). Lessons follow the NCTB syllabus — Bangla, English, Mathematics, Primary Science, and Bangladesh & Global Studies — with illustrated explainer cards, interactive activities, stories and quizzes, in a focused 30-to-60-minute daily session.

It started as a pre-school app for ages 3–6. Two decisions reshaped it: three is too young for a learning app to be the right tool, and narrated video in two languages was the costliest content to make and maintain. The [case study](document/case-study.md) tells that story.

---

## What It Does

| Pillar | Description |
|---|---|
| **Read first, hear on demand** | Short, illustrated text sized for young readers; any card, instruction or question can be read aloud — on by default for Class 1–2 |
| **Chunked learning flow** | Each lesson follows the same five-step structure: Introduction → Explainer cards → Activity → Quiz → Reward, so children always know what comes next |
| **Dual portal** | A distraction-free **Student Portal** (no ads, no external links, no social features) and a **Parent Dashboard** for progress and weekly reports, with an **Admin CMS** behind them and a public **homepage and guides** in front |
| **AI content pipeline** | Lessons, explainer cards, stories, quizzes, hints, narration and illustrations are AI-generated at scale, reviewed by a second model, and approved by a human before any child sees them |
| **Multilingual from day one** | English and Bangla at launch; the i18n architecture is data-driven, so Arabic, Hindi, and Spanish roll out as asset sets, not code changes |
| **Gamification** | Stars, coins, badges, character unlocks, and daily learning streaks — all earned through learning, never purchased |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | Turborepo + pnpm workspaces |
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS v4 |
| Backend | Express 5 + TypeScript (ESM) |
| Database | PostgreSQL — Supabase in deployment, a local Docker container for development. Relational data + `JSONB` for quiz/activity schemas |
| ORM | Prisma (`packages/db`) |
| API docs | OpenAPI 3.0 generated from Zod schemas → Scalar API reference at [`/docs`](https://api.dev.kidlearn.net/docs) |
| Validation | Zod — one schema per contract, shared between the API and the web app (`packages/types`) |
| Testing | Vitest — Supertest for API routes, React Testing Library for components |
| i18n | i18next on frontend + per-language asset refs in DB |
| AI — text & quizzes | Claude, Gemini and OpenAI behind one provider layer, routed per task with fallback → typed JSON payloads validated against shared schemas |
| AI — review | A different provider than the author writes a structured review report; OpenAI moderation pre-check; an eval set measures every prompt change |
| AI — audio | Google Cloud Text-to-Speech (Standard voices, one per language) |
| AI — images | Gemini image models, OpenAI images as fallback |
| AI — authoring | MCP server — AI assistants create drafts that go through the same review queue |
| Auth | better-auth — Google sign-in for parents, password for seeded admins |
| Linting & formatting | Biome (repo-wide, replaces ESLint + Prettier) |
| Hosting | Vercel (web) + one AWS EC2 box running the API in Docker behind Caddy |

### Repo layout

```
kidlearn/
├── apps/
│   ├── web/        # Next.js — public homepage + guides, student portal, parent dashboard, admin CMS
│   └── server/     # Express API — progress, quiz responses, AI pipeline
│       └── src/openapi/   # OpenAPI document served at /docs
├── packages/
│   ├── ui/         # Theme-agnostic React primitives — web-only by design (mobile-app-plan.md §4.2)
│   ├── types/      # Shared Zod schemas — activity/quiz payloads + API contracts (src/api/)
│   ├── db/         # Prisma schema + client (PostgreSQL)
│   ├── i18n/       # en/bn UI strings — one copy for web and mobile
│   ├── tokens/     # Design-token values — tokens.css is generated from them
│   └── config/     # Shared TS configs
├── deploy/         # Production scripts (deploy, bootstrap, backup, weekly reports) + Caddy edge
├── docker/         # Local Postgres init scripts
└── document/       # Requirements, design, standards, implementation specs, deploy guides
```

---

## Running locally

Node 22, pnpm 9 and Docker. In short: `pnpm install`, `docker compose up -d postgres`, copy the two example env files, `pnpm db:migrate`, seed, then `pnpm dev`. That gives you the web app on `:3000`, the API on `:4000` and the API reference on `:4000/docs`.

The exact commands, env values, port conflicts, admin accounts and everything else are in **[CONTRIBUTING.md](CONTRIBUTING.md)**. Deployment is in [`document/deployment/`](document/deployment/README.md) and day-two operations are in [`runbook.md`](document/runbook.md).

---

## How I use AI to build this

The product uses AI to draft content, and I use it to help write code. In both cases a human gate decides what ships. Claude Code works in this repo with project skills I wrote ([`.claude/skills/`](.claude/skills/)), such as spec-driven implementation, code review and dependency upgrades. Its commits are co-authored, so it shows up as a contributor. Every change still goes through a reviewed pull request and the same `gates` CI job, and it works from specs I write ([`document/implementation/`](document/implementation/)).

---

## MVP Scope

The first v2 release targets **Class 1–3** (ages 6–8) in **English and Bangla**:

- NCTB Bangla, English and Mathematics for Class 1–3; Primary Science and Bangladesh & Global Studies for Class 3
- 20 starter stories
- All four interactive activity types (drag-drop, trace, match, puzzle)
- All four quiz formats (multiple choice, match-pair, drag-answer, picture selection), with hints and adaptive difficulty
- Parent dashboard with learning time and weekly reports, with an AI-written note from aggregate figures
- Multi-provider AI content pipeline with AI review reports, evals, cost tracking and the human review queue

---

## Roadmap

| Phase | Scope |
|---|---|
| **Phase 1 (MVP)** | Class 1–3, English + Bangla, NCTB curriculum, multi-provider AI pipeline |
| **Phase 2** | Class 4–5, Arabic, teacher role + virtual classrooms |
| **Phase 3** | Hindi + Spanish, Class 6+ or a second curriculum, school administration |

---

## Project Docs

Detailed specs live in `document/`:

- [`project-requirement-details.md`](document/project-requirement-details.md) — full functional + non-functional requirements
- [`case-study.md`](document/case-study.md) — the problem, the decisions and the AI engineering, in one read
- [`ai-integration-guide.md`](document/ai-integration-guide.md) — how the multi-provider AI pipeline works
- [`design.md`](document/design.md) — UI/UX design decisions
- [`database-design.md`](document/database-design.md) — full data model
- [`engineering-standards.md`](document/engineering-standards.md) — coding standards index, routing to:
  - [`standards/general.md`](document/standards/general.md) — applies to every task (layout, TypeScript, imports, naming, testing, GitHub flow)
  - [`standards/frontend.md`](document/standards/frontend.md) — `packages/ui`, `apps/web`, React/Next.js
  - [`standards/backend.md`](document/standards/backend.md) — `apps/server`, Prisma, `packages/db`, API design, and the OpenAPI rules every new endpoint follows (§7)
- [`user-journey-manual.md`](document/user-journey-manual.md) — end-to-end user flows
- [`admin-account-guide.md`](document/admin-account-guide.md) — creating and using an admin account
- [`deployment/`](document/deployment/README.md), [`runbook.md`](document/runbook.md) — deploying and operating production
- [`mobile-app-plan.md`](document/mobile-app-plan.md) — what is shared between web and the planned mobile app
- [`implementation/`](document/implementation/) — one spec per piece of work, tracked in `00-progress-tracker.md`

The running app also carries short, translated guides for parents, admins and engineers at `/guide/parents`, `/guide/admins` and `/guide/engineering`.

---

## Licence

[MIT](LICENSE) © Salman Rahman

*Built with love — for two little girls who deserve the best start.*
