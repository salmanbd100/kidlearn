# KidLearn Mobile — Implementation Progress Tracker (Master File)

> **Source plan:** `document/mobile-app-plan.md` (high-level plan)
> **Source specs:** `document/project-requirement-details.md`, `document/design.md`
> **Scope:** the Student Portal and the Parent Dashboard only. The Admin CMS, the AI review pipeline and the public `(site)` homepage and guides are web-only, permanently (`mobile-app-plan.md` §3.2).
> **Web/server state (checked 2026-12-06, `ee09259`):** web/server files 01–37a have shipped and their specs were retired, so the code (`apps/server/src`, `packages/types/src`, `apps/web/features`) and the live `/docs` API reference are the contract. 39 (CI `gates`) is done; 40 (public site) is web-only; parental screen-time controls were removed (FR-TIME-01..05 retired), so no mobile file mirrors them. 41 (admin content authoring over MCP) is in progress and web-only, but its Phase C adds better-auth plugins that M06's `expo()` must sit beside. **38 · provisioning** is in progress: the EC2 box is up (deployment Steps 17–20c), but neither `api.kidlearn.net` nor `api.dev.kidlearn.net` answers yet — device work uses a LAN server until Steps 29–36 bring the dev API up. Production still gates M31. Web tracker: `document/implementation/00-progress-tracker.md`.
> **Retarget (2026-12-16):** the product now serves Class 1–5 (ages 6–10) on the NCTB curriculum, MVP Class 1–3 (requirements v2.0). Web/server specs **42–49 are planned, not started**: 42 Class 1–5 grade model · 43 kid UI for ages 6–10 (18px body floor, 48px targets, read-aloud setting) · 44 explainer cards replace video · 45 AI provider layer · 46 AI explainer & quiz generation v2 · 47 AI review judge & evals · 48 adaptive difficulty & hints · 49 AI parent note & observability. A `web NN` entry in **Depends on** below must be merged before the mobile file starts; 45–47 are server/admin-only and block nothing here. M15 is now intro + explainer cards (no `expo-video`).
> **How to use:** implement in serial order. Each `MNN` file is a self-contained 3–4 hour chunk. A file may only be started when everything in its **Depends on** column is ✅ Done. Update the **Status** column as you go: `⬜ Not started` → `🟨 In progress` → `✅ Done`.
> **Reference rule:** every PR/commit references the file number and FR IDs — e.g. `feat(mobile): lesson player shell (M13, FR-LSN-01..07)`. Every PR targets `dev`, never `main`.

---

## Phase Overview

| Phase | Files | Theme |
| ----- | ----- | ----- |
| M0 — Foundation | M01–M05 | Expo scaffold, monorepo wiring, native theming over `@kidlearn/tokens`, i18n over `@kidlearn/i18n`, API client, primitives |
| M1 — Auth & parent onboarding | M06–M09 | Server auth changes, sign-in, consent and deletion, child profiles |
| M2 — Student shell | M10–M12 | Profile picker, subject home, lesson browsing |
| M3 — Lesson player | M13–M15 | Step engine, audio, intro/explainer cards |
| M4 — Activities | M16–M18 | Engine + drag-drop, tracing, match/puzzle |
| M5 — Quiz | M19–M20 | Engine + four formats, scoring |
| M6 — Gamification | M21 | Rewards, badges, characters, streaks |
| M7 — Stories | M22–M23 | Library, narrated reader |
| M8 — Time & parent dashboard | M24, M26–M27 | Heartbeats, dashboard, reports |
| M9 — Hardening & release | M28–M32 | A11y, performance, store assets, builds, launch |

---

## Progress Table

| # | File | Feature | Requirement IDs | Depends on | Est. | Status |
| --- | --- | --- | --- | --- | --- | --- |
| M01 | `M01-expo-scaffold-and-monorepo-wiring.md` | `apps/mobile` Expo + expo-router + Metro for pnpm + Turbo/Biome wiring + dev client on a device | §7.1, NFR-SCALE-03 | — | 3–4h | ⬜ Not started |
| M02 | `M02-tokens-package-theming-and-fonts.md` | Native scales added to the existing `@kidlearn/tokens` (spacing, elevation, phone/tablet font sizes), NativeWind v4, `ThemeProvider` (kid/parent), Fredoka/Nunito/Inter, type scale with the 18px kid floor | design.md §2–4, NFR-A11Y-02 | M01, web 43 | 3–4h | ⬜ Not started |
| M03 | `M03-i18n-package-and-locale-detection.md` | i18next + `expo-localization` over the existing `@kidlearn/i18n`, `Intl` check for `bn` on Android, `format.ts` | FR-I18N-01..03 | M01 | 2–3h | ⬜ Not started |
| M04 | `M04-api-client-and-network-states.md` | `lib/api-client.ts` over `@kidlearn/types`, envelope, cross-cutting handlers (401, `CONSENT_REQUIRED`, no active child, 429), retry, offline detection | plan §4.3, §7.5, NFR-PERF-04 | M01 | 3–4h | ⬜ Not started |
| M05 | `M05-native-primitives-and-a11y.md` | `BigButton`, `IconTile`, `Card`, `Sheet`, `ReadAloudButton`, safe-area screen, reduced-motion hook, a11y conventions, kid targets ≥48 | NFR-A11Y-01..06 | M02, web 43 | 2–3h | ⬜ Not started |
| M06 | `M06-server-expo-auth-and-apple-signin.md` | **Server**: `expo()` plugin, `kidlearn://` trusted origin, Sign in with Apple, Apple-aware parent provisioning, account linking kept off, OpenAPI update | FR-AUTH-02, FR-AUTH-06, guideline 4.8 | M04 | 3–4h | ⬜ Not started |
| M07 | `M07-mobile-auth-client-and-session.md` | `expoClient` + SecureStore, Google + Apple sign-in, session bootstrap behind splash, admin refusal, sign-out | FR-AUTH-02, FR-AUTH-06, FR-AUTH-07 | M06 | 3–4h | ⬜ Not started |
| M08 | `M08-consent-and-account-deletion.md` | Versioned consent + update-the-app path, `resolveParentRedirect` lifted into a shared package, account deletion + settings | FR-AUTH-03, FR-AUTH-05, NFR-SAFE-03, 05..06 | M07 | 2–3h | ⬜ Not started |
| M09 | `M09-child-profile-management.md` | Child profile CRUD (max 5): age 6–10, Class picker, read-aloud setting, avatar picker, activate-child | FR-PROF-01..08 | M08, web 42, web 43 | 3–4h | ⬜ Not started |
| M10 | `M10-profile-picker-and-active-child.md` | Profile picker + `ActiveChildProvider` (class and read-aloud in context) | FR-AUTH-06, FR-PROF-03, FR-PROF-08 | M09, web 42 | 3–4h | ⬜ Not started |
| M11 | `M11-student-home-and-streak.md` | Home of subject cards, thumb-zone waypoints, streak display, both orientations | FR-CURR-05, FR-GAM-06 | M10, web 54 | 3–4h | ⬜ Not started |
| M12 | `M12-subject-and-lesson-browsing.md` | Subject screen + topic/lesson tiles, lesson start | FR-CURR-01..02, FR-CURR-05 | M11, web 54 | 2–3h | ⬜ Not started |
| M13 | `M13-lesson-player-shell.md` | Lesson machine + serialised step reports lifted from web, resume, step-order resync, back/exit guard; step 2 is `explain` | FR-LSN-01..07 | M12, web 44 | 3–4h | ⬜ Not started |
| M14 | `M14-audio-layer-and-narration.md` | `expo-audio`: read-aloud on demand (auto-play only with the child's read-aloud on), UI + feedback sounds, mute, ducking | FR-PROF-08, FR-I18N-05, NFR-A11Y-01 | M13, web 43 | 3–4h | ⬜ Not started |
| M15 | [`M15-intro-and-explainer-steps.md`](./M15-intro-and-explainer-steps.md) | Intro step + explainer cards step: card pager, `expo-image`, `DiagramSpec` diagrams on `react-native-svg`, narrated text with word highlighting, next-step preload (renamed 2026-12-16 from `M15-intro-and-video-steps.md`) | FR-LSN-01..02, NFR-PERF-02 | M14, web 44 | 3–4h | ⬜ Not started |
| M16 | `M16-activity-engine-and-drag-drop.md` | Activity engine + registry + feedback layer (activity `evaluate.ts` lifted); drag-drop on gesture-handler/Reanimated | FR-ACT-01, FR-ACT-05..06 | M13 | 3–4h | ⬜ Not started |
| M17 | `M17-trace-activity.md` | Tracing on `react-native-svg` + gestures, reusing `svg-path-properties` | FR-ACT-02, FR-ACT-05 | M16 | 3–4h | ⬜ Not started |
| M18 | `M18-match-and-puzzle-activities.md` | Match-objects + picture puzzle (no `prePlaced`) | FR-ACT-03..05 | M16, web 42 | 3–4h | ⬜ Not started |
| M19 | `M19-quiz-engine-mcq-and-picture.md` | Quiz engine (5–8 server-chosen questions) + MCQ + picture-select + hints + progress indicator | FR-QUIZ-01, 04..05, 07, 09..10 | M13, web 48 | 3–4h | ⬜ Not started |
| M20 | `M20-quiz-match-drag-and-scoring.md` | Match-pair + drag-answer, server-graded response submission (with hint count), score screen | FR-QUIZ-02..03, 06, 08..09 | M19, M18, web 48 | 3–4h | ⬜ Not started |
| M21 | `M21-rewards-and-celebration.md` | Star burst, coin count-up (hint-adjusted by the server), badge reveal, streak celebration, reduced-motion variants | FR-LSN-05, FR-GAM-01..08, FR-QUIZ-09 | M15, M20, web 48 | 3–4h | ⬜ Not started |
| M22 | `M22-story-library.md` | Story library browsing | FR-STORY-01, 04..05, 08 | M12 | 3–4h | ⬜ Not started |
| M23 | `M23-story-reader.md` | Page-turn gestures, narration on demand (auto-advance follows read-aloud), completion reward, practice quiz | FR-STORY-02..03, 06..07, 09..10, FR-PROF-08 | M21, M22, M15, web 43 | 3–4h | ⬜ Not started |
| M24 | `M24-learning-time-heartbeat.md` | Heartbeats driven by `AppState` (30 s, consent-gated) | FR-TIME-06, FR-LSN-07 | M13 | 3–4h | ⬜ Not started |
| M26 | `M26-parent-dashboard.md` | Child switcher, minute cards, subject bars, activity timeline, empty states; parent tabs + account menu (back to kid mode, sign out) | FR-DASH-01..04, FR-AUTH-07 | M08, M09, M10, M24 | 4–5h | ⬜ Not started |
| M27 | `M27-weekly-reports.md` | Weekly report list + detail (`GET /api/children/:id/reports`, shipped); AI-written note from aggregates, rule-based fallback | FR-DASH-05..06, FR-AI-15 | M26, web 49 | 3–4h | ⬜ Not started |
| M28 | `M28-accessibility-and-device-pass.md` | TalkBack/VoiceOver, target sizes (48px kid, spec 43), read-aloud coverage, contrast, reduced motion, tablet + low-end Android, orientations | NFR-A11Y-*, NFR-PERF-01..03 | M21, M26, web 43 | 3–4h | ⬜ Not started |
| M29 | `M29-performance-and-crash-reporting.md` | Asset budget, image/audio caching, cold-start UX, error boundaries, crash reporting | NFR-PERF-* | M28 | 3–4h | ⬜ Not started |
| M30 | `M30-store-assets-and-compliance.md` | Icon, splash, bundle IDs, screenshots (EN/BN), listings for ages 6–10, privacy policy, Data Safety, IARC, Kids Category band 6–8 / Play audiences 6–8 + 9–12 | plan §12 | M28 | 4–5h | ⬜ Not started |
| M31 | `M31-eas-production-builds-and-testing.md` | Production builds, TestFlight, Play internal testing — **requires web 38 · provisioning (not started)** | plan §11–12 | M29, M30, web 38 · provisioning | 3–4h | ⬜ Not started |
| M32 | `M32-closed-testing-and-release.md` | Closed test (12 testers / 14 days), review responses, production release, OTA + rollback runbook | plan §12 | M31 | 3–4h | ⬜ Not started |

---

## Shared Technical Decisions (apply to every file)

Fixed across all mobile files so chunks stay consistent:

- **Workspace name:** the package in `apps/mobile/package.json` is named `mobile`, so every command is `pnpm --filter mobile <script>` (matching `web` and `server`).
- **Path alias:** `@/*` → `apps/mobile/*`, same convention as `apps/web`.
- **Naming:** components are `PascalCase.tsx` under `components/`; everything under `lib/` is `kebab-case.ts`. Mirrors `apps/web`.
- **Routing:** `expo-router`, route groups `(student)` and `(parent)` mirroring the web app's groups. There is no `(site)` and no `(admin)` group.
- **Parents and children only:** no password sign-in, no `/api/admin/*` call, no import of an admin contract from `@kidlearn/types` (`api/admin*.ts` and `api/mcp.ts`), nor of `@kidlearn/i18n/site`, `@kidlearn/ui` or `@kidlearn/db` (Biome `noRestrictedImports` + an import-boundary test, M01). An admin who signs in is refused by the server and shown "this app is for parents".
- **One React per bundle:** the Expo SDK chooses mobile's React; Metro resolves it from `apps/mobile` only. `apps/web` keeps its own pin; the shared packages stay React-free.
- **Styling:** NativeWind **v4.x** (pinned — v5 is still a release candidate and Tailwind-v4-only). Open: NativeWind 4.2.7 states support up to Expo SDK 57 while SDK 58 is current, so M01 settles the SDK before M02 installs it. Class names come from `tailwind.config.js`, whose palette is built from `@kidlearn/tokens`. Never a raw hex in a component.
- **Animation:** `react-native-reanimated` + `react-native-gesture-handler`. Animate `transform`/`opacity` only; every animation has a reduced-motion branch.
- **Types:** every request and response shape is imported from `@kidlearn/types`. Never redeclared in `apps/mobile`.
- **Auth:** better-auth cookie session via `@better-auth/expo` + `expo-secure-store`, signing in through better-auth's own `/sign-in/social` with a relative `callbackURL`. `credentials: "include"` does nothing on native — every call goes through `lib/api-client.ts`. Account linking stays off (plan §7.3).
- **Consent:** route on `parent.hasCurrentConsent`. `CONSENT_VERSION` is bundled; a consent change ships by EAS Update before the server bump, and a `409` shows "update the app" (plan §7.6). `requireConsent` guards child creation and every progress and event write, heartbeat included.
- **Tests:** `jest-expo` + `@testing-library/react-native` in `apps/mobile` (`pnpm --filter mobile test`). Vitest stays everywhere else, including any logic lifted into a shared package. This is the one documented deviation from the web tracker's "Vitest everywhere".
- **CI:** `apps/mobile` exposes `typecheck`, `test` and `test:coverage` so the existing `gates` job runs it; its `build` script is a no-op (EAS builds natively). A file is not ✅ Done until `gates` is green on its PR.
- **Lint/format:** Biome, repo-wide from the root (`pnpm lint` / `pnpm format`). No per-app lint script.
- **Shared packages already shipped:** `@kidlearn/types` (built to `dist` — `^build` before typecheck/test), `@kidlearn/tokens` (`brand`, `radius`, `shadow`, `motion`, `typeScale`, `themes`; web's `tokens.css` is generated from it) and `@kidlearn/i18n` (EN/BN JSON; `.` exports `common`, `student`, `parent`, `lesson`; `./site` is web-only; parity test). Mobile consumes them and extends them only for native-only needs (M02, M03).
- **Lift, don't copy:** platform-free logic still in `apps/web` moves into a shared package in the mobile file that first needs it, with `apps/web` re-pointed in the same change — `duration.ts` and `relative-time.ts` into `@kidlearn/i18n` (M03), `parent-redirect.ts` (M08), the avatar table (M09), subject gradient colours (M11), `lesson-machine.ts` / `step-reports.ts` / `pending-writes.ts` / `asset-fallback.ts` (M13), activity `evaluate.ts` (M16), trace maths (M17), the diagram layout functions and the narration-timing helper (M15, spec 44), the quiz session reducer (M19), the story reader machine (M23). Quiz grading (`evaluateAnswer`) is already shared.
- **App identity:** scheme `kidlearn`, iOS bundle ID and Android package `net.kidlearn.app`. Both are permanent after first submission.
- **API base URL:** `EXPO_PUBLIC_API_URL`. Never a secret in an `EXPO_PUBLIC_*` variable — those are readable in the shipped bundle.
- **Server-authoritative:** unchanged from the web app. The mobile client reports events and renders answers; it never computes rewards, minutes or streaks.
- **Parent area access:** the signed-in Google/Apple session alone (FR-AUTH-04, the PIN, is retired). Because a child can reach it through the lock, the parent area has no external links either; Apple's Kids Category adult-verification challenge is a single item owned by M30, needed only once an external link, purchase or browser sheet ships (`mobile-app-plan.md` §12.2).
- **Server changes:** only M06 changes `apps/server` behaviour. Lifting web logic into a shared package touches `apps/web` imports, never its behaviour. Any other file that thinks it needs a server change must add the requirement to `document/project-requirement-details.md` first, then to a numbered file.

## Working Agreement

1. Read the file fully before starting; it carries the requirement detail and the technical approach.
2. TDD where the chunk produces logic (reducers, grading, gates, parsing): failing test → minimal code → pass → commit.
3. Run `pnpm verify` (every CI gate, in CI's order; needs local Postgres on 5433) and `pnpm --filter mobile test` before marking a file ✅ Done, and confirm `gates` is green on the PR (`gh pr checks`). A file that lifts web logic must also leave `pnpm --filter web test` green.
4. Every file is verified on **a real Android device** at least once, not only a simulator. Phase M0 exists partly to make that loop cheap.
5. A file that changes an API endpoint is not ✅ Done until the OpenAPI document covers it and `pnpm --filter server test` passes (`standards/backend.md §7`).
6. If a requirement emerges that is not in the master spec, add it to `document/project-requirement-details.md` first, then to the relevant file here.
