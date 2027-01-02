# KidLearn — Implementation Progress Tracker (Master File)

> **Source spec:** [`document/project-requirement-details.md`](../project-requirement-details.md) (Master Requirements v2.0, 2026-12-16)
> **How to use:** Implement files in serial order. Each numbered file is a self-contained 3–4 hour chunk. A file may only be started when everything in its **Depends on** column is ✅ Done. Update the **Status** column as you go: `⬜ Not started` → `🟨 In progress` → `✅ Done`.
> **Reference rule:** every PR/commit should reference the file number and the FR IDs it implements (e.g. `feat: lesson player shell (16, FR-LSN-06..07)`).

---

## Phase Overview

| Phase | Files | Theme |
| ----- | ----- | ----- |
| 0–9 — Foundation to AI pipeline | 01–37a | ✅ Shipped; specs retired |
| 10 — Launch | 38–38a | Vercel frontend + one AWS box for both environments' APIs, GitHub Actions CD |
| 11 — Hardening | 39 | CI gates and branch protection |
| 12 — Public site | 40 | Homepage at `/` and the parent, admin and engineering guides |
| 13 — Bring-your-own AI | 41 | Content authoring over MCP from any AI assistant |
| 14 — v2: Class 1–5, explainer cards, multi-provider AI | 42–49 | Class 1–5 on the NCTB curriculum, a kid UI for ages 6–10, explainer cards replacing video, Claude/Gemini/OpenAI routing, a cross-provider review judge and evals, adaptive quiz pools with hints, an AI parent note and AI usage tracking |
| 15 — No AI in the website | 50 | Phase 13 and the AI parts of phase 14 removed; content written locally and pushed to production |
| 16 — Admin insight | 51 | Parents list and class-by-subject progress in the admin panel |
| 17 — World page and home | 52–53 | Lesson cards with pictures and finished marks; a home page that leads into the next lesson |
| 18 — Subjects | 54–55 | A child picks a subject; Jungle, Ocean and Space worlds removed; General Knowledge added; subject cards drawn for each class |
| 19 — Public site | 56 | Two lessons per class and subject open without signing in; homepage and guides redesigned |

---

## Progress Table

Files **01–37a** (workspace and database packages, schemas, server, auth, profiles, content API,
OpenAPI, web foundation, lesson/activity/quiz engines, rewards, stories, learning time,
parent dashboard, weekly reports, admin CMS, AI pipeline and the free-tier provider
migration) are ✅ Done. Their specs were deleted to keep this directory readable — the code,
`/docs`, `database-design.md` and `standards/` are the record; `git log -- document/implementation`
has the originals. Only unfinished work is listed below.

| # | File | Feature | Requirement IDs | Depends on | Est. | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 38 · code | [`38-deployment-aws-docker.md`](38-deployment-aws-docker.md) | The repository half: both Dockerfiles (`kidlearn-api` + `kidlearn-migrate` targets, web escape hatch), `deploy/` (Caddy edge, per-env Compose, bootstrap/deploy/backup/weekly-reports scripts), `trust proxy`, the `SITE_NOINDEX` header, `apps/web/proxy.ts` basic auth, the CI escape-hatch build, [`runbook.md`](../runbook.md) and the [deployment guide](../deployment/README.md) | §9, NFR-PERF-02, NFR-PERF-04 | 16, 29, 37, 37a | ~2h | ✅ Done — verified locally: both images build for `linux/arm64` and their containers answer (`/health` 200, `/docs` 404, Prisma's arm64 engine present) |
| 38 · provisioning | `38-deployment-aws-docker.md` + [`document/deployment/`](../deployment/README.md) | Frontend on Vercel (two Hobby projects); both APIs on one EC2 `t4g.small` (`ap-south-1`) behind Caddy: prod on `api.kidlearn.net` + Supabase, dev on `api.dev.kidlearn.net` + a Postgres container. SSM secrets, Cloudflare DNS, per-env Cloudinary/Gemini — ~$13.73/month | §9, NFR-PERF-02, NFR-PERF-04 | 38 · code | 6–8h | 🟨 In progress — the server is up (`deployment/` Steps 17–20c; see [`deployment/README.md`](../deployment/README.md) for the current step). File 38's acceptance criteria are unmet, so `runbook.md` sections marked ⬜ are still a plan. Done when `document/deployment/` Steps 1–36 and `09-paperwork.md` are executed and every acceptance criterion is ticked |
| 38a | [`38a-github-actions-continuous-deployment.md`](38a-github-actions-continuous-deployment.md) | API deploys only (Vercel ships the frontend): `dev` → api.dev.kidlearn.net, `main` → api.kidlearn.net. Per-environment OIDC roles (no stored AWS keys), native arm64 build → ECR, `promotion-guard` on `main`, health-gated SSM rollout, rollback by env + image tag | §9 | 38 · provisioning, 39 | 3–4h | ⬜ Not started |
| 39 | [`39-ci-pipeline-and-branch-protection.md`](39-ci-pipeline-and-branch-protection.md) | GitHub Actions gates (lint → build → typecheck → test), pnpm + Turbo caching, coverage reporting, `gates` required on `main` and `dev` | — (makes `general.md §6`'s `[CI]` tier real) | — | 2–3h | ✅ Done — pipeline (#45), `dev` triggers (#50), and on 2026-10-08 ruleset 17802318 widened to `main` + `dev` with `pull_request` and `required_status_checks: gates`; read back with all four rules, and `gates` reports `isRequired` and blocks the failing PR #61 |
| 40 | `40-public-homepage-and-guides.md` | `(site)` route group: homepage at `/` (replaces the student redirect), `/guide/parents`, `/guide/admins`, `/guide/engineering`; editorial look on `kid` tokens, new `site` i18n namespace in en + bn | FR-SITE-01..03 | — | 6–8h | ✅ Done — merged in #58 with `gates` green; on 2026-10-21 the manual check (four pages at 375/768/1280px, `en` and `bn`, light and high-contrast — 48/48 without horizontal scroll) was recorded on #58 |
| 41 | [`41-mcp-content-authoring.md`](41-mcp-content-authoring.md) | Admins author lessons, stories and quizzes with their own AI assistant (Claude, ChatGPT, Cursor…) over MCP at `/mcp`; submissions are schema-validated into the existing AI Queue. Job provenance columns, admin access tokens, then better-auth OAuth for ChatGPT/claude.ai; `GEMINI_API_KEY` becomes optional | FR-AI-01..03, FR-AI-07..10 | 37a, 39; Phase C also 38 · provisioning | 14–18h | 🚫 Superseded by 50 — was ✅ Done — Phases A, B and D merged in #74. Phase C (OAuth for ChatGPT and claude.ai) deferred on 2026-12-18; its reason is in the file's header. The Class 1–5 update of the MCP tools is file 46 Req. 6 |
| 42 | [`42-class-1-5-grade-model.md`](42-class-1-5-grade-model.md) | `GradeLevel` becomes `CLASS_1`…`CLASS_5` (old values map to Class 1), ages 6–10, NCTB subjects and seed, FR-GAM-04 badge set with a subject-lessons rule, consent text bump (`2026-12-v2`), copy and prompts relabelled | FR-PROF-02, FR-PROF-03, FR-CURR-01..03, FR-WORLD-02..04, FR-GAM-04, FR-STORY-02, FR-SITE-01, NFR-A11Y-01 | 39, 41 A–B | 8–10h (A 3–4h · B 3h · C 2–3h) | ✅ Done — Phase A merged in #115, Phase B in #127; Phase C (copy, i18n, consent `2026-12-v2`) built on `feat/42c-copy-i18n-consent` |
| 43 | [`43-kid-ui-for-ages-6-10.md`](43-kid-ui-for-ages-6-10.md) | Kid type floor 18px and 48px touch floor, read-aloud on demand (`ChildProfile.readAloud`, `ReadAloudButton`), story auto-advance follows read-aloud, optional prompt/instruction audio, quiz length 5–8 | FR-PROF-05, FR-PROF-08, FR-LSN-01, FR-LSN-04, FR-QUIZ-05, FR-STORY-02, FR-ACT-06, NFR-A11Y-01 | 42 A | 6–7h (A 2–3h · B 4h) | ✅ Done |
| 44 | [`44-explainer-cards-replace-video.md`](44-explainer-cards-replace-video.md) | `Lesson.explainer` card payload with diagram specs and per-card narration; `video` step becomes `explain`; `ExplainStep` and diagram renderers; admin card editor; video columns, components and `MediaKind.video` removed | FR-LSN-02, FR-LSN-06, FR-LSN-07, FR-I18N-01, FR-CMS-02, FR-CMS-05, FR-AI-07, NFR-PERF-02, NFR-A11Y-01, NFR-SCALE-02 (retires FR-AI-06) | 42 A, 43 B | 11–13h (A 4h · B 4h · C 3–5h) | ✅ Done — merged in #118 with `gates` green; on 2026-12-18 the Step 6 walk (360/768px, `en` and `bn`, read-aloud on and off, reduced motion) passed against the local seed |
| 45 | [`45-ai-provider-layer-and-routing.md`](45-ai-provider-layer-and-routing.md) | Provider adapters (Anthropic, Gemini, OpenAI) behind one interface, per-task routing with fallback, per-provider caps, `AIProviderCall` ledger with cost estimates, `AIJobSource` `gemini` → `in_app` plus `provider`/`model`; free-tier and spend-limit check first | FR-AI-04, FR-AI-05, FR-AI-08, FR-AI-10, FR-AI-11, FR-AI-14, NFR-SAFE-08 | 41 A–B | 11–13h (A 4–5h · B 4–5h · C 2–3h) | 🚫 Superseded by 50 — was ✅ Done |
| 46 | [`46-ai-explainer-and-quiz-generation-v2.md`](46-ai-explainer-and-quiz-generation-v2.md) | Class 1–5 NCTB prompts with version ids, explainer-card generation, quiz pools with difficulty and hints, card illustrations and narration, MCP tools and authoring guide | FR-AI-01..05, FR-AI-09, FR-AI-10, FR-AI-13, FR-AI-16, FR-CURR-01, FR-LSN-02, FR-QUIZ-09, FR-QUIZ-10, FR-I18N-01, NFR-SAFE-08 | 44 A, 45 A–B, 48 A | 8–10h (A 5–6h · B 3–4h) | 🚫 Superseded by 50 — was 🟨 In progress — Phase A built on `46-ai-explainer-and-quiz-generation-v2` (rule book, prompt versions, explainer cards, quiz pools with hints); manual provider runs and Phase B (card media, MCP tools) not done |
| 47 | [`47-ai-review-judge-and-evals.md`](47-ai-review-judge-and-evals.md) | Moderation pre-check and cross-provider judge writing an advisory `reviewReport` before the draft is saved; AI Queue review panel; eval harness (`ai:eval`), golden and calibration sets, committed reports; engineering guide | FR-AI-07, FR-AI-08, FR-AI-12, FR-AI-13, FR-AI-14, FR-CMS-05, FR-SITE-03, NFR-SAFE-08 | 45, 46 | 9–11h (A 5–6h · B 4–5h) | 🚫 Superseded by 50 — was 🟨 In progress — Phase A built on `47-ai-review-judge-and-evals` (moderation, cross-provider judge, `reviewReport`, AI Queue panel); manual provider runs and Phase B (evals, golden and calibration sets, engineering guide) not done |
| 48 | [`48-adaptive-difficulty-and-hints.md`](48-adaptive-difficulty-and-hints.md) | `difficulty` and `hints` in the quiz payload, per-class pool and serve sizes, a server-picked mix persisted per child (`QuizServing`), score out of served questions, hint UI, coins 2/1/0 with `hintsUsed` | FR-QUIZ-06..10, FR-LSN-04, FR-GAM-02, FR-AI-16, NFR-SCALE-02 | 42 A, 43 B (Phase A lands **before 46**) | 7–8h (A 4h · B 3–4h) | ✅ Done — Phase A (pool, served mix, scoring over the served set) merged in #121; Phase B (hint UI, `hintsUsed` and the 2/1/0 coin rule, editor and AI review display) on `48b-hints-and-coin-rule` |
| 49 | [`49-ai-weekly-parent-note-and-ai-observability.md`](49-ai-weekly-parent-note-and-ai-observability.md) | Weekly report key terms from explainer cards; AI-written parent note from aggregates only, name filled server-side, rule-based fallback; admin AI usage and cost card | FR-AI-11, FR-AI-14, FR-AI-15, FR-AI-16, FR-DASH-05, FR-DASH-06, FR-I18N-01, NFR-SAFE-08 | 42 C, 44, 45 (Phase B only 45) | 6–7h (A 4h · B 2–3h) | ✅ Done — key terms kept; the AI note and AI usage card were removed by 50 |
| 50 | [`50-remove-ai-local-content-flow.md`](50-remove-ai-local-content-flow.md) | All AI, MCP and AI Queue code removed from the website; `content:load` (checked file → local draft), `content:push` (previewed, transactional copy to production), the `create-content` skill, and a story list with publishing in the CMS | FR-AI-07, FR-AI-10, FR-AI-16, NFR-SAFE-08 (retires FR-AI-01..05, 08, 09, 11..15, FR-CMS-05) | 44, 48 | — | ✅ Done — merged in #134 with `gates` green |
| 51 | [`51-admin-families-and-class-progress.md`](51-admin-families-and-class-progress.md) | Parents list with children (withheld until the parent accepts the new consent text), progress totals by class and subject, `CONSENT_VERSION` → `2026-12-v3` | FR-CMS-07, FR-CMS-08, FR-AUTH-03, NFR-SAFE-02 | 42 | — | ✅ Done — on `feat/admin-families-and-progress` |
| 52 | [`52-world-lesson-cards.md`](52-world-lesson-cards.md) | World page lesson cards: pictures from the explainer, finished and next marks, a finished count on the banner | FR-CURR-01, FR-WORLD-05, NFR-A11Y-01 | 44, 51 | — | ✅ Done — on `feat/world-lesson-cards` |
| 53 | [`53-student-home-next-lesson.md`](53-student-home-next-lesson.md) | Home page: next-lesson card, world progress, "Coming soon" marks and a slimmer header | FR-WORLD-05, FR-GAM-06, NFR-A11Y-01 | 52 | — | ✅ Done — on `feat/student-home` |
| 54 | [`54-subjects-replace-worlds.md`](54-subjects-replace-worlds.md) | Subjects with their own colours, picture and character replace worlds on the home page, in the API, the admin panel and the content scripts; General Knowledge for Class 1–5 | FR-CURR-01, FR-CURR-05, FR-STORY-04, FR-CMS-02, NFR-A11Y-01 (retires FR-WORLD-01..05) | 53 | — | ✅ Done — on `feat/subjects-replace-worlds` |
| 55 | [`55-class-subject-cards.md`](55-class-subject-cards.md) | Illustrated subject cards, a different one for every class (26 drawings), and card instructions in the `create-content` skill | FR-CURR-05, NFR-A11Y-01 | 54 | — | ✅ Done — on `feat/class-subject-cards` |
| 56 | [`56-open-lessons-and-site-redesign.md`](56-open-lessons-and-site-redesign.md) | The first two published lessons of every class and subject open to everyone; new homepage, parent, admin and engineering guides | FR-SITE-01..03, FR-SITE-06, NFR-SAFE-06, NFR-SAFE-07 | 55 | — | ✅ Done — on `feat/open-lessons-and-site-redesign` |

### Open follow-up fixes

`general.md §7` sends a bug found while implementing one file to its own branch rather than the
current one. Closed entries are removed; they live in git history.

- **Remove the `"video"` step alias (spec 44 D8).** `apps/server/src/modules/progress/progress.schema.ts`
  maps `step: "video"` to `explain` on `/step` and `/events` so a pre-spec-44 web bundle keeps
  recording. Remove it, with its two route tests and the two OpenAPI notes, one release after
  spec 44 reaches prod — unless spec 44's Open Question 1 is answered "keep until the mobile app
  ships".

---

## Shared Technical Decisions (apply to every file)

These are fixed across all implementation files so chunks stay consistent:

- **Monorepo:** pnpm 9 + Turborepo. New packages need `package.json` with `name` + `dev`/`build`/`typecheck` scripts (no per-package `lint` — Biome runs repo-wide).
- **Lint/format:** Biome only (`pnpm lint` / `pnpm format`). No ESLint/Prettier.
- **Testing:** Vitest everywhere (`apps/web` with React Testing Library + jsdom, `apps/server` with Supertest). Set up in file 01.
- **Database:** Supabase PostgreSQL via Prisma in `packages/db`; JSONB columns for activity/quiz payloads.
- **Validation:** Zod schemas in `packages/types` — single source of truth shared by frontend renderers, backend validators, and AI generation prompts.
- **API documentation (from file 12a):** every endpoint is registered in the OpenAPI document (`apps/server/src/openapi/paths/`) **in the same change that adds it**. Request schemas come from the route's own Zod validator; response schemas are Zod in `packages/types/src/api/` and are asserted in the route test with `assertContract`. A route missing from the registry fails `apps/server/src/openapi/coverage.test.ts`, so this is not optional. Browse the current API at `/docs`. Frontend files consume `packages/types/src/api/` rather than redeclaring response shapes. See `standards/backend.md §7`.
- **Auth:** Google OAuth only for parents (better-auth on Express with the Prisma adapter; cookie sessions).
- **i18n:** `i18next` + `react-i18next` on the frontend; per-language asset references (text/audio URLs keyed by locale) in the database. Locales: `en`, `bn`.
- **Drag & drop:** `@dnd-kit/core` (touch-friendly, accessible).
- **No AI in the website (file 50, supersedes 37a and 45):** no provider SDK, key or endpoint. Content is written locally with Claude Code, checked and saved by `pnpm content:load`, and copied to production by `pnpm content:push`.
- **Media:** Cloudinary free tier (images and audio). **Revised 2026-12-16 by file 44:** lessons have no video — explainer cards (text, diagrams rendered from data, illustrations, per-card narration) replace it; `MediaKind.video` and the lesson video columns are removed. Cloudinary's `video` resource type stays in use, because Cloudinary stores audio under it.
- **Publishing rule:** every content row carries `status` (`draft → in_review → approved/rejected → published`); student-facing queries filter `status = published` — always, at the query layer.
- **Server-authoritative:** rewards, streaks, learning time, completion are computed server-side; the client only reports events.
- **CI (from file 39):** `.github/workflows/ci.yml` runs `pnpm lint`, `pnpm build`, `pnpm typecheck`, `pnpm test:coverage`, the `*.db.test.ts` suites against a Postgres service container, and three never-pushed `docker build`s (web escape hatch, server `runner` and `migrate`) as one `gates` job on every PR and every push to either long-lived branch (`main`, `dev`). A PR is not done until it is green (`gh pr checks`). The test step is serialised (`TURBO_CONCURRENCY=1`) because five concurrent Vitest instances oversubscribe a 4-core runner — not as a flake fix. The Supertest socket flake is fixed: `apps/server/src/shared/testing/request.ts` shares one listener per app. `gates` is a required check on `main` and `dev` (ruleset 17802318; the admin bypass remains). Coverage is reported, never gated on a threshold.

## Working Agreement

1. Read the implementation file fully before starting; it contains the requirement details and technical suggestions.
2. Follow TDD where the chunk produces logic (schemas, APIs, engines): failing test → minimal code → pass → commit.
3. Run `pnpm lint && pnpm typecheck` and the relevant tests before marking a file ✅ Done — and, from file 39, confirm CI is green on the PR (`gh pr checks`). Locally-green and CI-green are no longer independent facts.
4. If a requirement emerges that isn't in the master spec, add it to `document/project-requirement-details.md` first, then to the relevant implementation file.
5. A file that adds or changes an API endpoint is not ✅ Done until the OpenAPI document covers it and `pnpm --filter server test` passes — the coverage test will tell you if it does not.
