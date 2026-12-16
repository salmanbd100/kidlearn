# KidLearn Mobile — High-Level Plan (React Native / Expo)

> **Source specs:** [`project-requirement-details.md`](./project-requirement-details.md) (master requirements),
> [`design.md`](./design.md) (design system), [`database-design.md`](./database-design.md),
> [`user-journey-manual.md`](./user-journey-manual.md) (§4 student, §5 parent),
> [`implementation/00-progress-tracker.md`](./implementation/00-progress-tracker.md) (web/server build order).
> **Status:** proposed — the per-phase files are drafted in
> [`implementation-mobile/`](./implementation-mobile/), but no `apps/mobile` code exists yet.
> **Last checked against the code:** 2026-10-26 (`e50cf6c`).
> **Retargeted 2026-12-16:** the product now serves **Class 1–5 (ages 6–10)** on the Bangladesh NCTB
> curriculum, MVP Class 1–3; lesson video is replaced by illustrated explainer cards; text comes first,
> with read-aloud on demand (requirements v2.0, §12 resolutions 9–11). The web/server work is planned as
> specs 42–49 in [`implementation/`](./implementation/00-progress-tracker.md) and **not started** — every
> mobile file that depends on one says so.
> **Audience:** the app is for **children and their parents only**. The Admin CMS, the AI review
> pipeline, MCP content authoring and the public `(site)` homepage and guides stay on the web, permanently.
> **Scope of this document:** the *high-level* plan only. Every phase below is later
> expanded into numbered 3–4 hour implementation files under
> `document/implementation-mobile/`, in the same format as `document/implementation/`.

---

## Table of Contents

1. [Purpose & how to use this document](#1-purpose--how-to-use-this-document)
2. [Decisions of record](#2-decisions-of-record)
3. [Scope](#3-scope)
4. [Architecture](#4-architecture)
5. [Toolchain & library substitutions](#5-toolchain--library-substitutions)
6. [Design-system parity](#6-design-system-parity)
7. [Authentication & session on native](#7-authentication--session-on-native)
8. [Screen parity map](#8-screen-parity-map)
9. [Native-only behaviour](#9-native-only-behaviour)
10. [Testing strategy](#10-testing-strategy)
11. [Build & release pipeline](#11-build--release-pipeline)
12. [Store accounts, compliance & timelines](#12-store-accounts-compliance--timelines)
13. [Phased roadmap](#13-phased-roadmap)
14. [Environment & configuration](#14-environment--configuration)
15. [Costs](#15-costs)
16. [Risks & mitigations](#16-risks--mitigations)
17. [Open questions](#17-open-questions)
18. [Beginner orientation](#18-beginner-orientation)

---

## 1. Purpose & how to use this document

KidLearn has one web client (`apps/web`) with four route groups — the public site `(site)`, the
Student Portal `(student)`, the Parent Dashboard `(parent)` and the Admin CMS `(admin)` — talking to
one Express API. This document plans a **second client**: a native iOS and Android app, built with
React Native via Expo, that carries **only the Student Portal and the Parent Dashboard**, consuming the
*same* API with the *same* functionality and the *same* design system.

Three rules hold throughout and are the reason the plan is shaped the way it is:

- **The server does not fork.** No mobile-only business logic, no mobile-only
  database columns. Rewards, streaks, learning time and completion stay
  server-authoritative (spec §7.3). Where the mobile client genuinely needs a
  server change, this document names it explicitly (§7) rather than leaving it to
  be discovered mid-build.
- **The contract is shared, the UI is not.** `packages/types` is imported by the
  mobile app exactly as `apps/web` imports it. Components are rewritten natively —
  see §4.2 for why sharing them is a trap, not a saving.
- **Functional parity, native behaviour.** Every child- and parent-facing requirement ID the web app
  satisfies is satisfied on mobile. *How* it behaves (app backgrounding, safe
  areas, hardware back button) follows platform convention, not the browser's.

Read §13 first if you want the build order; read §12 before you write any code, because
store compliance changes what you build, not just how you ship it.

---

## 2. Decisions of record

Settled. Revisit only with a dated note appended to this section.

| Decision | Choice | Why |
| --- | --- | --- |
| **Framework** | **React Native via Expo** (managed workflow, config plugins) | Cloud native builds (no local Xcode/Gradle wrangling), OTA updates, first-class libraries for audio/fonts/secure storage/SVG. The realistic choice for a first mobile app. |
| **Repo** | **`apps/mobile` in this monorepo** | Shares `@kidlearn/types` so response shapes cannot drift from the server. One PR can change an endpoint and both clients. |
| **Routing** | **`expo-router`** (file-based) | Mirrors the App Router mental model already in `apps/web`, including route groups for `(student)` / `(parent)`. |
| **Styling** | **NativeWind v4** + a shared token package | Tailwind class names carry over from the web app. v4 is the stable line; **v5 is still a release candidate (`5.0.0-rc.2`), built on Tailwind v4.1 and tested against Expo 57 only** — not for this project yet. |
| **Animation** | **React Native Reanimated** (+ `react-native-gesture-handler`) | The native equivalent of Motion: runs on the UI thread, spring-based, honours reduced-motion. Required for tracing and drag activities to feel right. |
| **Auth** | **better-auth Expo plugin** (`@better-auth/expo` + `expo-secure-store`) | Keeps the *existing* cookie session model. No parallel JWT system, no second source of truth for `activeChildProfileId`. The app calls better-auth's own `/sign-in/social`; the web-only `GET /api/auth/google` wrapper is untouched. |
| **Sign-in methods** | Google **and Sign in with Apple**, parents only | App Store Review Guideline 4.8 requires, beside any third-party social login, an equivalent login that shares only name and email, lets the user hide their email and does not track for advertising — Sign in with Apple is the option that meets it. No password field — that is the admin's sign-in, and admins are not users of the app. §7. |
| **Account linking** | **Stays off** | Turned off on purpose so a social sign-in on the seeded admin's address cannot inherit the admin user. Same email via a second provider is refused, not merged (§7.3). Guarded linking is open question 1. |
| **Tests** | **`jest-expo` + `@testing-library/react-native`** for `apps/mobile`; Vitest everywhere else | React Native cannot run under the existing Vitest/jsdom setup. A documented, contained exception to "Vitest everywhere". The mobile suite runs inside CI `gates` like every other package (§10). |
| **React version** | **Per app, not per repo** | `apps/web` pins `react@19.3.1`; the Expo SDK dictates its own React/React Native pair. Metro resolves React from `apps/mobile` only, and the shared packages (`types`, `tokens`, `i18n`) stay React-free. Two copies *inside one app* broke every hook in the web suite once (`51eaae6`) — the rule is one copy per bundle. |
| **Build & submit** | **EAS Build / EAS Submit / EAS Update** | One command per platform, credentials managed for you, OTA fixes for JS-only bugs without a store review. |
| **Offline mode** | **Out of scope at MVP** | The web app has none; adding it here would break "same functionality as it is" in the other direction and needs a sync design of its own. §3.2. |
| **Admin CMS, AI review, public site** | **Web only, permanently** | Admin is an internal desktop surface — the `/mcp` authoring endpoint and its admin access tokens included; the public site links to GitHub, which NFR-SAFE-07 keeps away from children. The app imports no admin contract and no `site` strings (§4.2). |

**2026-12-16 — retarget to Class 1–5.** Three earlier choices change with the product, not with the
mobile architecture: (1) **no `expo-video`** — the lesson's second step is explainer cards (FR-LSN-02),
rendered with `expo-image` and `react-native-svg`, so the video fullscreen/orientation policy that M15
was going to settle is gone; (2) **kid sizes follow spec 43** — body text floor 18px and touch targets
≥48px (`BigButton` and quiz answer options stay 64px), replacing the ≥20px / ≥64px rules written for ages 3–6;
(3) **read-aloud is on demand**, per child (FR-PROF-08), instead of narration that plays on every
screen. Nothing AI-related moves to the app: hints, the difficulty mix and the weekly parent note
all arrive from the server, pre-generated or computed (FR-AI-16).

---

## 3. Scope

### 3.1 In scope — full parity

**Student Portal** (`data-theme="kid"` equivalent): profile picker, world-themed home
(Jungle, Ocean and Space worlds), lesson browsing by NCTB subject, the five-step lesson player with
resume — Intro, **Explain** (explainer cards with images and SVG diagrams), Activity, Quiz, Reward —
all four activity types (drag-drop, trace, match, puzzle), all four quiz formats (MCQ, picture-select,
match-pair, drag-answer) with hints after a wrong attempt and the server-chosen difficulty mix,
scoring, the rewards/celebration flow, badges, characters, streaks, the story library and the
narrated story reader, EN/BN copy, and read-aloud on demand with the per-child default (FR-PROF-08).

**Parent Dashboard** (`data-theme="parent"` equivalent): sign-in, COPPA consent (versioned),
child profile CRUD (max 5, `MAX_CHILDREN_PER_PARENT`) with class and read-aloud setting, the
per-child progress dashboard, weekly reports (with the AI-written note, FR-AI-15), sign-out (FR-AUTH-07), "back to kid mode",
and account deletion — which web does not yet have a screen for, so mobile builds it first (M08).

Requirement families covered: FR-AUTH (02, 03, 05, 06, 07 — 04 is retired), FR-PROF, FR-CURR,
FR-WORLD, FR-LSN, FR-ACT, FR-QUIZ, FR-STORY, FR-GAM, FR-I18N, FR-DASH, FR-TIME-06, FR-AI-15 and
FR-AI-16 (only as their output reaches a parent or child — the app runs no AI), plus NFR-A11Y,
NFR-SAFE (including NFR-SAFE-07, no external links from student screens) and NFR-PERF adapted to
native devices.

### 3.2 Out of scope

- **Anything admin.** The Admin CMS (FR-CMS), the AI generation pipeline and review queue (FR-AI),
  MCP content authoring (`/mcp`, admin access tokens, the *AI assistants* page), admin password
  sign-in, the admin lesson preview, and every `/api/admin/*` route. An admin who
  signs in to the app with Google or Apple is refused by the server and told to use the website.
- **The public site** (FR-SITE-01..03): the homepage, the sign-in dialogs that live on it, and the
  `/guide/*` pages. The app opens on its own sign-in or profile picker, not a marketing page.
- **A PIN or parental gate in front of the parent area.** FR-AUTH-04 was retired on 2026-09-09; the
  signed-in session is the only barrier, as on web. Apple's Kids Category adult-verification item is
  separate and conditional (§12.2).
- Offline lessons and media caching beyond what the HTTP layer does for free.
- Push notifications. Attractive for streak reminders; a separate feature with its own
  consent, scheduling and store-declaration work. Note it as a post-launch candidate.
- In-app purchase / subscriptions. None exists on web; adding one on mobile triggers
  App Store guideline 3.1.1 and a far heavier review.
- Tablet-specific redesigns. Layouts must *work* on tablet (they are a primary device
  per design.md §6) but no separate iPad-only navigation at MVP.

### 3.3 Parity dependencies on unfinished web work

Web/server files 01–37a have shipped and their specs were retired (the code and the live `/docs` API
reference are the contract); 39 (CI gates) is done and 40 (public site) is web-only. 41 (MCP content
authoring) is admin-only and in progress: Phases A, B and D are merged, and Phase C adds
`@better-auth/mcp`, `jwt()` and `cimd` to `config/auth.ts` — so M06's `expo()` may land beside other
plugins rather than in an empty array. What remains outside `apps/mobile`:

| Dependency | State | Effect on this plan |
| --- | --- | --- |
| **Web 38 · provisioning** | 🟨 In progress — the EC2 box is up (`document/deployment/` Steps 17–20c); Caddy/HTTPS (Step 21 on) and the dev environment (Steps 29–36) are not done, so neither `api.kidlearn.net` nor `api.dev.kidlearn.net` answers yet. `document/deployment/README.md` holds the current step | **Hard blocker for M31.** A store build cannot point at a LAN IP. Preview builds can use `https://api.dev.kidlearn.net` once deployment Steps 29–36 are done (until then, a LAN server); store builds need `https://api.kidlearn.net`, which waits on the rest of 38 · provisioning. 38a (API continuous deployment) is not a blocker. |
| **Server changes for native auth** | ⬜ Owned by M06 | `expo()` plugin, `kidlearn://` trusted origin, Apple provider, Apple-aware parent provisioning. Nothing else on the server changes. |
| **Public account-deletion URL** | ⬜ No web page | Both stores require one beside the in-app path (M08). It needs a requirement and a web file before M30. |
| **Web/server specs 42–49** (Class 1–5 retarget) | ⬜ Planned 2026-12-16, not started | The contracts mobile renders change underneath it: 42 (`GradeLevel` CLASS_1..5, age 6–10, NCTB subjects, puzzle `prePlaced` removed) → M09, M10, M11, M12, M18; 43 (kid sizes, read-aloud setting) → M02, M05, M09, M14, M23, M28; 44 (`ExplainerCards` + `DiagramSpec`, `LessonStep.video` → `explain`) → M13, M15; 48 (hints, difficulty tags) → M19, M20, M21; 49 (AI parent note) → M27. Each mobile file names its spec in *Depends on*; build against the spec's types once it merges, never ahead of them. 45–47 are admin/server-only and change nothing the app reads. |
| **Pure logic still inside `apps/web`** | Lift on first use | The lesson machine, step-report serialisation, activity grading, duration formatting and the parent redirect resolver are platform-free but live in `apps/web/features/*`. §4.2 says when to lift each. |

---

## 4. Architecture

### 4.1 Monorepo layout (target)

```
apps/
  web/                   Next.js 16 — public site + Student Portal + Parent Dashboard + Admin CMS
  server/                Express 5 — the one API for every client
  mobile/                NEW — Expo (React Native), iOS + Android
    app/                 expo-router routes
      (student)/         profile picker, home, world, lesson, stories
      (parent)/          sign-in, onboarding, children, dashboard, reports
      _layout.tsx        providers: theme, i18n, auth, safe area, gesture handler
    components/          native components — kid/, parent/, activities/, quiz/, rewards/
    lib/                 api client, auth client, audio, heartbeat, theme hooks
    assets/              fonts, icons, splash, Lottie
    app.config.ts        app identity, scheme, plugins, EAS project link
    eas.json             build profiles: development / preview / production
    metro.config.js      monorepo-aware resolver
    tailwind.config.js   NativeWind — consumes @kidlearn/tokens
packages/
  types/                 SHARED — Zod contracts (activities, quizzes, every API response)
  tokens/                SHIPPED — design.md token values as TypeScript (web's tokens.css is generated from it)
  i18n/                  SHIPPED — EN/BN JSON; `.` (common, student, parent, lesson) is shared, `./site` is web-only
  ui/                    WEB ONLY — Radix + Tailwind + DOM. Not consumed by mobile.
  db/                    SERVER ONLY
```

### 4.2 What is shared, what is not

| Layer | Shared with web? | Notes |
| --- | --- | --- |
| API response/request contracts (`packages/types/src/api/`) | **Yes** | The single most valuable share. Mobile parses responses with the same Zod schemas the OpenAPI document is generated from, so a server change surfaces as a mobile type error. |
| Activity, quiz and explainer payload schemas (`packages/types/src/activity`, `/quiz`, `/lesson`) | **Yes** | The content-as-data contract. The mobile renderers are new; the schemas they render are not. `ExplainerCards` and `DiagramSpec` arrive with spec 44, as `Lesson.explainer` — one payload per lesson with `Localized` text, shared across languages, resolved on the client with `pickLocale` like activities and quizzes. |
| Design tokens | **Yes**, via `packages/tokens` (shipped) | Values only. Web's `tokens.css` is generated from the package; mobile builds a TS theme from the same numbers and adds native-only scales (spacing, elevation props, phone/tablet font sizes) to the package in M02. |
| Locale strings | **Yes**, via `packages/i18n` (shipped) | `apps/web/shared/lib/i18n.ts` already imports `resources` and the namespace constants from it; a parity test fails a key present in one locale only. Mobile adds the i18next instance and `expo-localization` detection (M03). The `site` namespace (`@kidlearn/i18n/site`) is never imported by mobile. |
| Admin contracts (`packages/types/src/api/admin*`, `api/mcp.ts`) | **No** | Exported from the same barrel, so a path rule cannot catch them: M01's Biome override on `apps/mobile/**` restricts the admin export *names*, bans namespace imports, and a test keeps the name list in step with `api/admin*.ts` and `api/mcp.ts` — the MCP contract is admin-only but does not carry the `admin` prefix. The same override bans `@kidlearn/i18n/site`, `@kidlearn/ui` and `@kidlearn/db`. |
| Pure logic already shared | **Yes** | Quiz grading `evaluateAnswer` (`packages/types/src/quiz/evaluate.ts`, the same function the server grades with), `LESSON_STEPS` and the resume helpers (`domain/progress.ts`), `pickLocale` (`domain/locale.ts`), `MAX_CHILDREN_PER_PARENT` (`domain/children.ts`), `CONSENT_VERSION` and `hasCurrentConsent` (`api/parent.ts`). |
| Pure logic still in `apps/web` | **Lift on first use** | `shared/lib/duration.ts` and `shared/lib/relative-time.ts` → `@kidlearn/i18n` (M03); `features/parent/parent-redirect.ts` (M08); the avatar slug→glyph table (`features/children/profile/avatars.ts`, M09); the world gradient colours (`features/content/worlds.ts`, M11); `features/lesson/lesson-machine.ts`, `step-reports.ts`, `pending-writes.ts`, `asset-fallback.ts` (M13); `features/activities/evaluate.ts` (M16); the trace coverage and geometry maths (M17); the quiz session reducer (M19); the story reader machine (M23); the diagram layout functions (`DiagramSpec` → shapes and coordinates, spec 44) and the narrated-text timing helper (M15). Each moves into a shared package in the mobile file that first needs it, with `apps/web` re-pointed in the same change. `worlds.ts` returns `CSSProperties` and `avatars.ts` carries Tailwind classes — lift only the data, never the presentation. Do not extract anything pre-emptively. |
| React components (`packages/ui`, `apps/web/shared/components`) | **No** | Radix primitives are DOM-bound, Tailwind v4's `@theme` CSS variables do not exist in React Native, and every gesture-driven kid widget needs a native reimplementation regardless. Sharing here means rewriting the web app, not saving mobile work. |
| Fetch helpers (`apps/web/shared/api/*` and each feature's `*-api.ts`) | **No, at first** | Mobile needs its own client because auth headers differ (§7.5). Extracting a shared `packages/api-client` later is a fair refactor once both sides have settled. |

### 4.3 Request flow

```
Native screen
  → lib/api-client.ts     (typed wrapper: base URL, timeout, retry/cold-start, { data } | { error } envelope)
    → authClient fetch    (attaches the SecureStore-held session cookie)
      → Express API       (better-auth session → requireParent → route)
        → Zod parse       (the same packages/types schema the server documents)
          → screen state
```

Same envelope and same error codes as the web app. The only new link in the chain is the
cookie-attaching fetch. As on web (`apps/web/shared/api/api-client.ts`), the client owns the
cross-cutting responses so no screen re-implements them:

| Response | Meaning | Client behaviour |
| --- | --- | --- |
| `401` | Session gone | `onUnauthorized` → signed out → login |
| `403 CONSENT_REQUIRED` | Consent missing or outdated — guards child creation and **every** progress and event write, heartbeat included | `onConsentRequired` → refresh `/api/auth/me` → consent screen |
| other `403 FORBIDDEN` | No active child, an admin account, or a refused cross-origin write — all share the code | Re-read `/api/auth/me` and route from the result (picker, "this app is for parents", or error); never branch on the message |
| `409` with `details.code` | `STEP_OUT_OF_ORDER`, `LESSON_NOT_PLAYED`, `STORY_NOT_STARTED`, consent-version `CONFLICT` | Handled by the owning screen — never retried blindly |
| `429 RATE_LIMITED` | 300/min/IP globally; 30 client events and 30 quiz submissions per child per minute | Never retried in a loop |

---

## 5. Toolchain & library substitutions

Every web dependency that cannot cross to native, and its replacement:

| Web (`apps/web`) | Mobile (`apps/mobile`) | Note |
| --- | --- | --- |
| `next` App Router | `expo-router` | File-based; route groups behave similarly. |
| `next/font` | `expo-font` | Fredoka, Nunito, Inter loaded at boot behind the splash screen. |
| Tailwind CSS v4 (`@theme`) | `nativewind@4` + `tailwind.config.js` (Tailwind 3.4) | Two Tailwind majors coexist because they are separate apps with separate configs. |
| `motion` | `react-native-reanimated` | Optionally `moti` for a Motion-like declarative API. |
| `@dnd-kit/core` | `react-native-gesture-handler` + Reanimated | Drag-drop, match and drag-answer are hand-built. Biggest single porting cost. |
| `svg-path-properties` | **keep** + `react-native-svg` | Pure JS, works natively — the tracing maths ports as-is; only rendering and touch capture change. |
| `canvas-confetti` | `lottie-react-native` or a Reanimated particle burst | Lottie also covers badge reveals. |
| `<audio>` / `Audio()` | `expo-audio` | `expo-av` was removed in Expo SDK 55 — do not start on it. Narration, UI sounds, feedback sounds. |
| ~~`<video>` → `expo-video`~~ | — | Dropped 2026-12-16: there is no lesson video (FR-LSN-02). Not a dependency of the app. |
| Explainer diagram SVG (spec 44, inline `<svg>`) | `react-native-svg` | Same `DiagramSpec` JSON, same layout maths (lifted to a shared package in M15); only the drawing primitives differ. Already a dependency for tracing (M17). |
| The `kidlearn_locale` cookie (read server-side, written by `LanguageSwitch`) | `expo-localization` | Detect device locale, then the same i18next instance and the same JSON. |
| `localStorage` / cookies | `expo-secure-store` (session) + `@react-native-async-storage/async-storage` (preferences) | Never put the session in AsyncStorage. |
| `document.visibilitychange` | `AppState` | Load-bearing for learning-time heartbeats. §9. |
| `window.matchMedia('prefers-reduced-motion')` | `AccessibilityInfo.isReduceMotionEnabled` + change listener | design.md §5.2 still applies. |
| `Intl.RelativeTimeFormat` / `Intl.NumberFormat` | Same API on Hermes — **verify Bengali on Android early** | Android Hermes ICU data is narrower than a browser's. Budget for `@formatjs` polyfills in phase M0. |
| `next/image` | `expo-image` | Caching, blurhash placeholders, Cloudinary URLs unchanged. |
| `@kidlearn/ui` a11y prefs (`localStorage`) | OS settings at MVP | High-contrast, dyslexia font and reduced motion on web are an in-app store; on native, `AccessibilityInfo` and the OS font scale are the source (open question 2). |
| `@vercel/analytics` (`shared/components/WebAnalytics.tsx`, root layout, child identifiers redacted by `shared/lib/analytics.ts`) | None at MVP | No third-party analytics SDK in the app (§12.2). Crash reporting is a separate question (§11). |
| Vitest + jsdom + RTL | `jest-expo` + `@testing-library/react-native` | §10. |

---

## 6. Design-system parity

`document/design.md` remains the single source of truth. What changes is only the
mechanism:

- **Tokens.** `packages/tokens` already exports the §2.2 table as TypeScript
  (`themes.kid.colors.primary`, `themes.parent.colors.background`, plus `radius`, `shadow`, `motion`,
  `typeScale`, `brand`), held to design.md by a test. M02 adds the native-only scales (spacing, elevation
  props, phone/tablet font sizes). `tailwind.config.js` builds its colour palette from that object, so
  `bg-primary` and `text-muted-foreground` keep working in class names.
- **Theming.** There is no `data-theme` attribute and no CSS cascade in React Native.
  A `ThemeProvider` context supplies the active theme and NativeWind's `dark:`/variant
  mechanism (or a `vars()` call) applies it at the route-group boundary — `(student)`
  gets `kid`, `(parent)` gets `parent`. Components still never branch on theme in JS;
  they read tokens.
- **Typography.** The §3.2 scale is reproduced as native text styles. `clamp()` has no
  equivalent — use `useWindowDimensions()` to interpolate between the phone and tablet
  sizes for display type. Kid body text has an **18px floor** (spec 43; it was ≥20px for ages 3–6),
  with a readable line length on cards — explainer and story text is now read, not only heard.
- **Touch targets.** Kid **≥48×48** (spec 43), with `BigButton` and quiz answer options kept at
  **64px** as the kid primary size, parent **≥44×44** — easier to honour natively, but
  remember `hitSlop` exists for cases where the visual is smaller than the target. The numbers come
  from `packages/tokens` once spec 43 lands there, not from literals in the app.
- **Elevation.** iOS uses `shadow*` props, Android uses `elevation`. The §4.3 shadow
  tokens need one platform-split helper rather than a literal port.
- **Focus ring** becomes pressed/active state plus TalkBack/VoiceOver labels. There is no
  keyboard focus on a phone; screen-reader labelling replaces it as the a11y obligation.
- **Motion.** §5.1 durations and easings carry over to Reanimated. Animate `transform`
  and `opacity` only — the same rule, and on native it also keeps work on the UI thread.

---

## 7. Authentication & session on native

The existing model — better-auth, httpOnly cookie session, social sign-in for parents, and
`activeChildProfileId` stored *on the session* — survives intact. What exists today
(`apps/server/src/config/auth.ts`, better-auth 1.7): Google only, no plugins,
`trustedOrigins: [WEB_ORIGIN]`, account linking **off**, OAuth tokens encrypted at rest
(`encryptOAuthTokens`), a 30-day sliding parent session, a 12-hour non-sliding admin session, and an
`emailAndPassword` provider that only admins use — a password change there revokes every other session
and every MCP access token.

### 7.1 Server: register the Expo plugin (M06)

`plugins: [expo()]` and `kidlearn://` added to `trustedOrigins`. The native client calls better-auth's
own `POST /api/auth/sign-in/social` with a **relative** `callbackURL`, which `expoClient` turns into
`kidlearn://…`; the plugin copies the client's `expo-origin` header into `origin` so the scheme passes
`trustedOrigins`, and hands the session cookie back through the deep link. The web-only
`GET /api/auth/google` wrapper (a plain anchor for the homepage dialog, hardcoded to the web callback)
is **not** changed — no `?client=` parameter, no client-supplied callback, so no open redirect.
`@better-auth/expo` is released in lockstep with `better-auth` and peers on the same patch, so M06
bumps the server's `better-auth` with it.

CORS is unaffected. `rejectCrossOriginWrites` passes requests with no `Origin` (what React Native's
`fetch` sends) and exempts `/api/auth/*`, so native writes need no allow-list entry — M06 pins that
with a test, and M04 checks it on a real device, because a client that *does* send an unlisted
`Origin` is refused with 403.

### 7.2 Server: Sign in with Apple (M06)

App Store Review Guideline **4.8** requires, beside any third-party social login, an equivalent login
that limits data to name and email, lets the user keep their email private and does not track for
advertising. KidLearn qualifies for no exemption, and Sign in with Apple is the option that meets it. M06 adds `socialProviders.apple` (Services
ID, client-secret JWT, `appBundleIdentifier` for native `idToken` verification), required in production
only, and teaches parent provisioning (`findOrCreateParentForUser`) that an `apple` account is as good as
a `google` one — it still refuses any admin user.

### 7.3 Identity across providers

Account linking stays **off**: it was disabled so a Google sign-in on the seeded admin's address cannot
inherit the admin user, and turning it on globally reopens that. Consequences, written into M06 and
surfaced by M07's login screen:

- Google on web, then Apple with the **same** email on iOS → refused with `account_not_linked`; the app
  says "use the provider you signed up with".
- Apple "Hide My Email" → a relay address, so a separate parent account. Recovery is the original provider.

Guarded linking (allowed only when the target user has no `credential` account and no `AdminUser` row)
would remove the first case; it is open question 1, not planned work.

### 7.4 Parents only — no admin path

The app has no password field and calls no `/api/admin/*` route. An admin who signs in with Google or
Apple gets `403` from `/api/auth/me` (`findOrCreateParentForUser` refuses an `AdminUser`); M07 treats
that as a terminal "this app is for parents" state and clears the local session.

### 7.5 Client: session storage and the fetch wrapper (M04, M07)

`expoClient({ scheme: "kidlearn", storagePrefix: "kidlearn", storage: SecureStore })`
stores the session cookie in the device keychain/keystore and attaches it to outgoing
requests. Consequences for `lib/api-client.ts`:

- `credentials: "include"` does nothing on native — the cookie comes from the auth
  client, so **all** API calls must go through the wrapper that adds it.
- `authClient.getCookie()` is **async** in better-auth 1.7 — any helper reading it must be `async`.
- Sign-out (FR-AUTH-07) revokes the session server-side — which also ends the active child — then
  clears SecureStore and the client's cached session **before** navigating to the login screen.
  Navigating first lets the parent guard see a still-"ready" session and bounce straight back to the
  dashboard; web hit exactly this while sign-in was the `/parent/login` page.

### 7.6 Consent is versioned — and bundled

`CONSENT_VERSION` (`packages/types/src/api/parent.ts`) ships inside the binary, and
`POST /api/parent/consent` refuses any other version with `409`. Routing uses
`parent.hasCurrentConsent`, never `consentGivenAt`. When the policy changes:

1. Publish the new text and version as an **EAS Update** (JS only, no store review).
2. Then deploy the server bump.
3. A binary that missed the update gets `409` and shows "update the app". It never re-posts the
   server's `details.currentVersion` — that would record consent to text the parent did not see.

Meanwhile `requireConsent` guards every progress and event write, so a child mid-lesson on an
outdated consent is rerouted to the parent's consent screen by the `403 CONSENT_REQUIRED` handler (§4.3).

### 7.7 What does *not* change

The parent area is reached from the signed-in Google/Apple session alone (FR-AUTH-04 is retired). The
server-enforced gates are `requireConsent` (child creation, progress, events) and `requireActiveChild`
(content, `/api/me`, progress, events).
`activeChildProfileId` continues to be set only by `POST /api/children/:id/activate`.

---

## 8. Screen parity map

Web route → mobile route, with the porting note that matters:

| Web route | Mobile route | Porting note |
| --- | --- | --- |
| `/` homepage, `/guide/*` | — | Web only (FR-SITE). The app launches into the sign-in screen or the profile picker. |
| homepage `?signin=parent` dialog, the Student Portal's `ParentSignInGate` | `(parent)/login` | Google + Apple buttons (§7), `expo-web-browser` session, Apple's native sheet on iOS. No password field. |
| `StudentGuard` | `(student)/_layout` guard | Same order as web: signed out → login; `!hasCurrentConsent` → consent; no active child → profile picker. |
| `/select-profile` | `(student)/select-profile` | Avatar grid; sets active child via `POST /api/children/:id/activate`, not local state. Carries the **named parent chip** (`parent.avatarUrl` + first name from `/api/auth/me`) rather than the anonymous lock the other student screens use — same door, named only here. See `user-journey-manual.md §4.2`. |
| `ParentCorner` lock | lock button in the student layout | Leads to the parent area with no PIN. Top corner, outside the thumb zone; hidden on the lesson and story players, which put their own exit there. |
| `/home` | `(student)/home` | World-themed home, streak from `GET /api/me/rewards/summary`. Full-bleed, no nav chrome; waypoints in the thumb zone. |
| `/world/[worldId]` | `(student)/world/[worldId]` | Lesson map. `expo-image` for world art. |
| `/lesson/[id]` | `(student)/lesson/[id]` | The five-step machine, resume and serialised step reports are lifted, not copied (§4.2). The server enforces step order (`409 STEP_OUT_OF_ORDER` → resync to `currentStep`) and refuses completion without evidence (`LESSON_NOT_PLAYED`). Add hardware-back handling: a child must not be able to swipe out mid-quiz without the exit confirmation. |
| — intro step | `components/lesson/steps/IntroStep` | Short text; narration through `expo-audio` when read-aloud is on, or on a tap of the speaker button. |
| — explain step (spec 44) | `…/ExplainStep` | Explainer cards in a horizontal pager: `expo-image` for card art, `react-native-svg` for `DiagramSpec` diagrams, narration with word highlighting on demand (M14's audio layer, M23's timing logic). Ends on the last card. Preload the next step as `use-preload-next-step` does. No orientation lock. |
| — activity step | `components/activities/*` | Engine + registry pattern ports; each renderer is rewritten on gesture-handler. |
| — quiz step | `components/quiz/*` | Same: engine ports, four renderers rewritten. Responses go up without `isCorrect` — the server grades with the shared `evaluateAnswer`; the client's own grading is instant feedback only. 5–8 questions; the server picks the difficulty mix (FR-QUIZ-10) and the client renders what it gets. A hint from the payload appears after a wrong attempt (FR-QUIZ-09, spec 48). |
| — reward step | `components/rewards/*` | Lottie/Reanimated celebration, coin count-up, badge reveal, streak. |
| `/stories` | `(student)/stories` | Library grid. |
| `/stories/[id]` | `(student)/stories/[id]` | Page-turn gesture instead of buttons-only; keep the narration sync and completion reward. Narration plays on demand, and on its own only when the child's read-aloud setting is on (FR-STORY-02). A `story_start` event must precede completion (`STORY_NOT_STARTED`). |
| `/parent/onboarding/{consent,child}` | `(parent)/onboarding/*` | Consent text must be legible on a phone. Two steps: consent, then first child. Routing by the shared `resolveParentRedirect` (§4.2). |
| `/parent/children`, `/new`, `/[id]/edit` | `(parent)/children/*` | Max-5 rule is server-enforced; surface the error, do not re-implement. |
| `/parent` (dashboard) | `(parent)/index` | One `GET /api/children/:id/dashboard` call, as on web. Pure-CSS bars become `<View>` widths. Child switcher becomes a native segmented control; the `?child=` URL param becomes a router param. |
| `ParentTopBar` (all `(parent)` pages) | `(parent)/_layout` header + tabs | Web's persistent bar — Dashboard / Children / Reports, language switch, *Back to kid mode* (→ profile picker) and an avatar menu with name, email and sign out (FR-AUTH-07). On native: a bottom tab bar for the three sections, a header with the kid-mode button, and the account menu as an ActionSheet leading to Settings (language, sign out, delete account — M08). The web wordmark's link to the homepage has no counterpart. Hidden during onboarding, as on web. Sign-out ordering per §7.5. |
| — (no web screen yet) | `(parent)/settings/delete-account` | Account deletion over the existing two-step API (FR-AUTH-05). Mobile is the first client to build it; both stores require it. |
| `/parent/reports` | `(parent)/reports` | `GET /api/children/:id/reports`; generated weekly by the server job, read-only here. The encouraging note is AI-written from aggregates on the server (spec 49), rule-based as fallback — the app renders a string either way. |
| `(admin)` — CMS, review queue, analytics, AI assistants (MCP access tokens), admin guide, `/admin/login` | — | Not ported, ever (§3.2). |

---

## 9. Native-only behaviour

Things with no web counterpart, each of which is a real requirement rather than polish:

- **App lifecycle drives time tracking.** `apps/web/features/events/use-heartbeat.ts` beats every
  30 s while the page is visible, sends one immediately on show, and never retries. On mobile,
  `AppState` (`active` / `background` / `inactive`) starts and stops the same loop. The server drops
  beats under 20 s apart, credits time with a 90 s gap / 30 s tail, and records its own beat on every
  lesson step write — so the client loop only has to be honest, not precise. A backgrounded app must
  stop accruing learning minutes (FR-TIME-06) — otherwise a phone left face-down inflates the
  parent's dashboard. The heartbeat is consent-gated like every event write.
- **Safe areas and orientation.** `react-native-safe-area-context` everywhere;
  both orientations supported per design.md §6, with the friendly rotate prompt for any
  screen that genuinely needs landscape — never a dead end.
- **Hardware back / swipe-back.** Android's back button and iOS's edge swipe must not
  drop a child out of a lesson silently. Explicit interception on kid screens.
- **Slow networks and offline.** Once deployed (web 38 · provisioning) the API is always on, so there is no cold
  start to absorb — but a slow or flaky mobile connection in Dhaka produces the same felt
  experience. Reuse the web's "Waking up…" loading state (`shared/components/LoadingState.tsx` over
  `@kidlearn/ui`'s `Spinner`) with retry/backoff, plus a distinct
  offline state driven by `@react-native-community/netinfo` — "no internet" and "this is
  taking a moment" are different messages to a parent (NFR-PERF-04).
- **Deep links.** `kidlearn://` for the OAuth callback; universal/app links only if
  marketing needs them later.
- **Kid-safety in a native shell.** No outbound links from student screens (NFR-SAFE-07 — the web
  enforces it with `app/(student)/no-external-links.test.tsx`; M28 adds the native equivalent), no ads,
  no third-party analytics SDK on kid surfaces (§12), external links on parent screens open
  in a browser sheet. The adult-verification requirement that applies once any external link ships is §12.2.
- **Splash, icon, notch, keyboard.** `expo-splash-screen` held until fonts and session
  resolve; adaptive Android icon; `KeyboardAvoidingView` on the profile forms.

---

## 10. Testing strategy

| Level | Tool | What it covers |
| --- | --- | --- |
| Unit / logic | `jest-expo`; Vitest for anything lifted into a shared package | Mobile-only logic (heartbeat/AppState reducer, auth status, error mapping, relative-time) under `jest-expo`; the lifted lesson machine, activity grading, duration and redirect resolver keep their existing Vitest tests in the package. Zod parsing of fixtures from `packages/types/src/__fixtures__`. |
| Component | `@testing-library/react-native` | Renderers, dashboard cards, empty states, a11y labels. |
| Contract | reuse of `packages/types` | Mobile parses fixtures with the same schemas the server asserts with `assertContract`. Drift becomes a type or parse error, not a runtime surprise. |
| E2E (optional) | Maestro | The two flows worth automating: parent onboarding through the first child profile, and one full lesson to reward. Cheap to write, catches native regressions nothing else does. |
| Manual device matrix | — | A low-end Android phone (the realistic target), a modern iPhone, and one tablet. Screen-reader passes with TalkBack and VoiceOver. |

The existing working agreement holds: TDD for logic-producing chunks; `pnpm verify` (every CI gate,
in CI's order) green before a file is marked done.

**CI.** `apps/mobile` joins the one `gates` job (`.github/workflows/ci.yml`, required on `main` and
`dev`) without changing it: Biome already lints the whole repo, and the app exposes `typecheck`,
`test` and `test:coverage` scripts so `turbo run` picks it up. Its `build` script is a no-op —
native builds are EAS's job, never `pnpm build`'s. A mobile PR is not done until `gates` is green
(`gh pr checks`). Code that moves into a shared package keeps its tests there, under Vitest.

---

## 11. Build & release pipeline

| Stage | Command / channel | Purpose |
| --- | --- | --- |
| Local dev | `pnpm --filter mobile dev` → Expo Dev Client on device/simulator | Day-to-day work. A **development build** (not Expo Go) is required as soon as native modules are in — which is immediately, because of secure-store and gesture-handler. |
| Internal build | `eas build --profile preview` | Installable link (Android APK / iOS ad-hoc or simulator build) for testing on a real device without a store. |
| Store build | `eas build --profile production` | AAB for Play, IPA for App Store. |
| Submit | `eas submit` | Uploads to TestFlight / Play Console. |
| OTA fix | `eas update --branch production` | JS-only fixes reach users without a review. **Cannot** ship native changes (new modules, permissions, SDK bumps) — those need a new build. |

Notes: keep `runtimeVersion` policy explicit so an OTA update never lands on an
incompatible native binary. Set up crash reporting (Sentry via `@sentry/react-native`, or
the store consoles' own crash dashboards) — but see §12 on SDKs and kid surfaces before
adding any analytics.

---

## 12. Store accounts, compliance & timelines

Neither developer account exists yet. Start this in parallel with phase M0 — it has
calendar lead time that code cannot compress.

### 12.1 Accounts

| | Apple | Google |
| --- | --- | --- |
| Cost | **$99/year** (Apple Developer Program) | **$25 one-off** (Play Console) |
| Setup | Enrolment can take days; identity verification required | Identity verification required; days |
| Extra rule | — | **New personal accounts must run a closed test with ≥12 testers opted in for 14 continuous days before production access.** Plan two extra weeks. |

### 12.2 Children's-app compliance — affects the build, not just the listing

- **Apple Kids Category** (guideline 1.3, 5.1.4): no third-party advertising, no
  third-party analytics unless it collects no IDFA and nothing identifying a child or their device,
  a parental gate before any external link or purchase, privacy policy URL. Your "no ads" position satisfies most of
  it — provided nobody adds an analytics SDK to a kid screen.

  Parental gate: required before any external link, purchase or browser sheet. No student screen
  has an outbound link (NFR-SAFE-07; `apps/web/app/(student)/no-external-links.test.tsx` is the web
  check, M28 adds the native one). The parent area is **not** a gate — with no PIN, a child can reach
  it through the lock — so the parent screens follow the same rule: the privacy policy and consent
  text render in-app (M08) rather than in a browser sheet, and the requirement is met by absence.
  The first external link anywhere in the app brings M30's adult-verification challenge with it
  (e.g. typing a spelled-out number).
  **Age band:** the Kids Category takes one band. At MVP the content is Class 1–3, so the app is
  listed in **6–8**. When Class 4–5 content ships (Phase 2, FR-CURR-02), revisit **9–11** — the band
  is chosen per app, so the decision is between the band most children fall in and a second
  listing, not both at once. Decided 2026-12-16; it replaces the "5 and under" band the 3–6 audience
  implied.
- **Google Play Families / Designed for Families**: declare the target age groups —
  **6–8 and 9–12** (the app's Class 1–5 range spans both; Play allows several) — and
  complete the **Data Safety** form honestly (child first name and age *are* personal
  data), complete the IARC content-rating questionnaire, and meet the ads policy (none).
- **Account deletion**: both stores require in-app deletion plus a web URL. The endpoints exist
  (`POST /api/parent/account/delete-request`, `DELETE /api/parent/account`) but web has no deletion
  screen — M08 builds the in-app path, and the public URL is a new web requirement to add before M30.
- **Guideline 4.8** — an equivalent privacy-focused login beside Google, i.e. Sign in with Apple. Covered in §7.2 because it is engineering work,
  not paperwork.
- **COPPA/GDPR-K posture** is unchanged: the parent holds the account, children have
  profiles rather than accounts, consent is recorded (NFR-SAFE-03).

### 12.3 Listing assets

App name, subtitle, promotional text, description (EN and BN), keywords, 3–8 screenshots
per required device size, an optional store preview video (a listing asset, not lesson
content), a 1024×1024 icon, feature graphic (Play), privacy policy and support URLs, and the
age rating questionnaires. Budget a full session for this; it is not a 20-minute task.

Listing copy speaks to parents of **6–10-year-olds in Class 1–5** following the NCTB curriculum.
It makes no "for pre-readers", "no reading needed" or toddler/preschool claim — the app now expects a
child to read, with read-aloud as support — and says nothing about AI generating content live for
children, because nothing is (FR-AI-16).

### 12.4 Realistic timeline after the code is done

Apple review 1–3 days typically, longer for a Kids Category first submission. Google
review days, **plus** the 14-day closed test for a new account. First-submission
rejections are normal — assume one round trip.

---

## 13. Phased roadmap

Each row becomes one implementation file in `document/implementation-mobile/`, in the
existing format (goal, context, detailed requirements, technical approach, tests,
definition of done). Estimates are the same 3–4 hour chunks used for web.
A *Depends on* entry written `web 42` is a web/server spec in `document/implementation/` that must be
merged first (§3.3); none of 42–49 has started as of 2026-12-16.

| Phase | Files | Theme |
| --- | --- | --- |
| M0 — Foundation | M01–M05 | Expo scaffold, monorepo wiring, tokens, i18n, API client |
| M1 — Auth & parent onboarding | M06–M09 | Server auth changes, sign-in, consent, child profiles |
| M2 — Student shell | M10–M12 | Profile picker, home, world navigation |
| M3 — Lesson player | M13–M15 | Step engine, intro/explainer cards, audio layer |
| M4 — Activities | M16–M18 | Engine + drag-drop, tracing, match/puzzle |
| M5 — Quiz | M19–M20 | Engine + four formats, scoring |
| M6 — Gamification | M21 | Rewards, badges, characters, streaks |
| M7 — Stories | M22–M23 | Library, narrated reader |
| M8 — Time & parent dashboard | M24, M26–M27 | Heartbeats, dashboard, reports |
| M9 — Hardening & release | M28–M32 | A11y, performance, store assets, builds, launch |

| # | Feature | Requirement IDs | Depends on | Est. |
| --- | --- | --- | --- | --- |
| M01 | `apps/mobile` Expo scaffold: expo-router, TypeScript, Metro for pnpm workspaces (one React per bundle), Biome import restrictions (no admin contracts, no `site` strings), `typecheck`/`test` in Turbo and CI `gates`, dev-client build running on a device | §7.1, NFR-SCALE-03 | — | 3–4h |
| M02 | Native scales added to `packages/tokens`; NativeWind v4 + ThemeProvider (kid/parent) + `expo-font` (Fredoka/Nunito/Inter) + type scale with the 18px kid body floor | design.md §2–4, NFR-A11Y-02 | M01, web 43 | 3–4h |
| M03 | Wire i18next + `expo-localization` over the existing `packages/i18n`; **verify `Intl` for `bn` on Android Hermes**, polyfill if needed; `lib/format.ts` | FR-I18N-01..03 | M01 | 2–3h |
| M04 | `lib/api-client.ts`: typed client over `packages/types`, `{ data } \| { error }` envelope, the §4.3 cross-cutting handlers (401, consent, no active child, 429), retry/backoff, offline states, NetInfo, no-`Origin` write checked on a device | §4.3, §7.5, NFR-PERF-04 | M01 | 3–4h |
| M05 | Native primitives: BigButton, IconTile, Card, Sheet, ReadAloudButton, safe-area layout, reduced-motion hook, a11y label conventions; kid targets ≥48 | NFR-A11Y-01..06 | M02, web 43 | 2–3h |
| M06 | **Server**: `expo()` plugin, `kidlearn://` trusted origin, Sign in with Apple, Apple-aware parent provisioning, linking kept off, no-`Origin` write test (+ OpenAPI update) | FR-AUTH-02, FR-AUTH-06, guideline 4.8 | M04 | 3–4h |
| M07 | Mobile auth client: `expoClient` + SecureStore, Google + Apple sign-in, session bootstrap behind the splash, admin refusal, sign-out, `/me` | FR-AUTH-02, FR-AUTH-06, FR-AUTH-07 | M06 | 3–4h |
| M08 | Versioned consent (+ update-the-app path), shared `resolveParentRedirect` lifted from web, settings, account deletion | FR-AUTH-03, FR-AUTH-05, NFR-SAFE-03, 05..06 | M07 | 2–3h |
| M09 | Child profile CRUD (max 5): age 6–10, Class picker, read-aloud setting, avatar picker, activate-child | FR-PROF-01..08 | M08, web 42, web 43 | 3–4h |
| M10 | Profile picker + active-child context (class and read-aloud setting included), incl. the named parent chip | FR-AUTH-06, FR-PROF-03, FR-PROF-08 | M09, web 42 | 3–4h |
| M11 | World-themed home (Jungle, Ocean, Space): waypoints in the thumb zone, streak display, `expo-image` art, both orientations | FR-WORLD-01..04, FR-GAM-06 | M10, web 42 | 3–4h |
| M12 | World/lesson browsing by NCTB subject over the content API, lesson start | FR-CURR-01..02, FR-WORLD-05 | M11, web 42 | 2–3h |
| M13 | Lesson player shell: lift the lesson machine and serialised step reports, resume, server step-order resync, back-button/exit guard; step 2 is `explain` | FR-LSN-01..07 | M12, web 44 | 3–4h |
| M14 | Audio layer (`expo-audio`): narration on demand (auto-play only when read-aloud is on), UI and feedback sounds, mute, ducking, read-aloud hook | FR-PROF-08, FR-I18N-05, NFR-A11Y-01 | M13, web 43 | 3–4h |
| M15 | Intro step + explainer cards step: card pager, `expo-image`, `DiagramSpec` diagrams on `react-native-svg`, narrated text with word highlighting, next-step preload | FR-LSN-01..02, NFR-PERF-02 | M14, web 44 | 3–4h |
| M16 | Activity engine + registry + feedback layer (lift `evaluate.ts`); drag-drop on gesture-handler/Reanimated | FR-ACT-01, FR-ACT-05..06 | M13 | 3–4h |
| M17 | Tracing activity: `react-native-svg` + gestures, reusing the `svg-path-properties` maths | FR-ACT-02, FR-ACT-05 | M16 | 3–4h |
| M18 | Match + puzzle activities (no `prePlaced`, removed in spec 42) | FR-ACT-03..05 | M16, web 42 | 3–4h |
| M19 | Quiz engine (5–8 questions, server-chosen mix) + MCQ + picture-select, hints after a wrong attempt, progress indicator | FR-QUIZ-01, FR-QUIZ-04..05, 07, 09..10 | M13, web 48 | 3–4h |
| M20 | Match-pair + drag-answer formats with hints, response submission (server-graded, hint use reported), score screen | FR-QUIZ-02..03, 06, 08..09 | M19, M18, web 48 | 3–4h |
| M21 | Reward step: star burst, coin count-up (hint-adjusted coins from the server), badge reveal, streak celebration (Lottie/Reanimated), reduced-motion variants | FR-LSN-05, FR-GAM-01..08, FR-QUIZ-09 | M15, M20, web 48 | 3–4h |
| M22 | Story library | FR-STORY-01, 04..05, 08 | M12 | 3–4h |
| M23 | Story reader: page-turn gestures, narration sync on demand (auto-advance follows read-aloud), completion reward | FR-STORY-02..03, 06..07, FR-PROF-08 | M21, M22, M15, web 43 | 3–4h |
| M24 | Learning-time heartbeats driven by `AppState` (30 s, consent-gated, server de-duplicates) | FR-TIME-06, FR-LSN-07 | M13 | 3–4h |
| M26 | Parent dashboard: child switcher, minute cards, subject bars, activity timeline, empty states; the `(parent)` navigation header + account menu (sign out, back to kid mode) | FR-DASH-01..04, FR-AUTH-07 | M08, M09, M10, M24 | 4–5h |
| M27 | Weekly reports screen (AI-written note from aggregates, rule-based fallback) | FR-DASH-05..06, FR-AI-15 | M26, web 49 | 3–4h |
| M28 | Accessibility & device pass: TalkBack/VoiceOver, target sizes (spec 43), read-aloud coverage, contrast, reduced motion, tablet + low-end Android, both orientations | NFR-A11Y-*, NFR-PERF-01..03 | M21, M26, web 43 | 3–4h |
| M29 | Performance & stability: bundle/asset budget, image and audio caching, cold-start UX, crash reporting, error boundaries | NFR-PERF-* | M28 | 3–4h |
| M30 | App identity & store assets: icon, splash, adaptive icon, bundle IDs, screenshots (EN/BN), listings for ages 6–10, privacy policy, Data Safety, IARC, Kids Category band 6–8 / Play audiences 6–8 + 9–12, adult-verification challenge (§12.2) once any external link ships | §12 | M28 | 4–5h |
| M31 | EAS production builds + TestFlight + Play internal testing; **requires web 38 · provisioning (production not finished)** | §11, §12 | M29, M30, web 38 · provisioning | 3–4h |
| M32 | Closed testing (12 testers / 14 days), review responses, production release, EAS Update channel and rollback runbook | §12 | M31 | 3–4h |

Roughly **32 files ≈ 95–115 hours** of build time, plus store lead time that runs in
parallel. The critical path to something installable on your own phone is M01 → M04 →
M07 → M13 → M16 — about a third of the work.

---

## 14. Environment & configuration

| Variable / setting | Where | Value |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | `apps/mobile` | local: `http://<your-LAN-IP>:4000` — **not** `localhost`; a physical device cannot reach your Mac's loopback. Android emulator: `http://10.0.2.2:4000`. Preview builds: `https://api.dev.kidlearn.net` once the dev environment is up (deployment Steps 29–36). Store builds: `https://api.kidlearn.net`, which waits on web 38 · provisioning. |
| `scheme` | `app.config.ts` | `kidlearn` — must match `expoClient({ scheme })` and the server's `trustedOrigins`. |
| iOS bundle ID / Android package | `app.config.ts` | e.g. `net.kidlearn.app` (aligns with the `kidlearn.net` domain). Changing these after first submission is not possible — decide once. |
| `MOBILE_APP_SCHEME` | `apps/server` (`config/env.ts`) | `kidlearn://`, added to `trustedOrigins` beside `WEB_ORIGIN` (M06). |
| `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`, `APPLE_APP_BUNDLE_IDENTIFIER` | `apps/server`, SSM per environment | Required in production only. The client secret is a JWT that expires within six months — a runbook rotation item. |
| Google OAuth redirect URIs | Google Cloud console | Unchanged for mobile: the callback still lands on the API host. The app never holds a client secret. |
| Apple Services ID + key | Apple developer portal | Return URL `https://api.kidlearn.net/api/auth/callback/apple`; bundle ID `net.kidlearn.app` (§7.2). |
| EAS project ID, credentials | `eas.json` / EAS servers | Managed signing; never commit certificates or keystores. |

No secret belongs in `EXPO_PUBLIC_*` — anything prefixed that way is embedded in the app
bundle and readable by anyone who downloads it.

---

## 15. Costs

| Item | Cost |
| --- | --- |
| Google Play Console | $25 one-off |
| Apple Developer Program | $99/year — the only recurring cost this plan adds |
| EAS Build | Free tier is workable (queued builds, monthly limits). `eas build --local` on your Mac is the escape hatch for both platforms. |
| Backend / DB / media | Unchanged — web file 38's AWS stack (one EC2 `t4g.small` behind Caddy, ~$13.73/month for both environments, production still being provisioned) serves the mobile app too, at no extra cost for a second client |

Mobile adds Apple's $99/year and Google's one-off $25 on top of the backend, and nothing else recurring.

---

## 16. Risks & mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| **Sign in with Apple missed until review** | Rejection, a lost submission cycle | Built in phase M06, before any UI depends on the sign-in shape. |
| **A native auth change reopens the admin-inheritance hole** | An admin's account taken over by a social sign-in | Account linking stays off (§7.3); M06 asserts it in a test; parent provisioning still refuses an `AdminUser`. |
| **Consent version bumped while old binaries are installed** | Those parents cannot record consent; children are locked out of progress writes | Consent text and version ship by EAS Update before the server bump (§7.6); old binaries show "update the app". |
| **Duplicate React in the Metro bundle** | Every hook throws — seen on web in `51eaae6` | Metro resolves React from `apps/mobile` only; shared packages stay React-free (M01). |
| **A native request that sends an `Origin` header** | 403 from `rejectCrossOriginWrites` | M04 verifies a write on a real device; never add an app origin to the allow-list to "fix" it without understanding which library set the header. |
| **Kids Category rejection** (analytics/ads/parental gate) | Weeks of delay | No third-party SDK on kid surfaces; no outbound links. If any external link or purchase ships, M30 adds the adult-verification challenge (§12.2); read guideline 1.3 and 5.1.4 before M30. |
| **New Play account 12-tester / 14-day rule** | Two extra weeks before production | Recruit testers during phase M8; start the closed test as soon as M31 produces a build. |
| **Gesture-driven activities feel worse than the web versions** | Core experience regression | Build M16 early on a real low-end Android; treat it as a spike whose result can change library choices. |
| **NativeWind version churn** | Rework | Pin v4.x. v5 is still a release candidate, Tailwind-v4-only — do not adopt on this project until it is `latest` and supports the chosen Expo SDK. |
| **`Intl` gaps for Bengali on Android** | Broken dates/numbers in one of two shipped languages | Verified in M03, polyfilled there if needed. |
| **pnpm + Metro resolution issues** | Confusing early-days breakage | Solved once in M01 with a monorepo Metro config; never worked around per-file. |
| **API not publicly deployed** | Cannot submit at all | Web 38 · provisioning (production not finished) is a stated prerequisite of M31. |
| **Cookie-session on native is subtly different from web** | Silent 401s | All requests go through one wrapper (M04); `getCookie()` is awaited; sign-out clears SecureStore. |
| **Content thinness on a device demo** | Looks unfinished | Independent of mobile: the admin CMS and AI pipeline (shipped) must have published enough Class 1–3 content in the new shape (explainer cards, tagged questions, hints). |
| **Building against contracts that are about to change** (web specs 42–49, 2026-12-16) | A mobile lesson player or profile form written to the old video step, the Nursery/KG grades or the 3–5-question quiz, then rewritten | Each affected mobile file lists its spec in *Depends on* (§3.3) and waits for it to merge; the shared Zod types make any drift a compile error rather than a silent mismatch. |
| **Diagrams render differently on web and native** | A number line or fraction bar that teaches something different per client | One `DiagramSpec` type and one set of pure layout functions (lifted from web in M15); only the SVG primitives differ. Snapshot the computed shapes, not the pixels. |
| **Kids Category band no longer fits when Class 4–5 ship** | A listing that undersells or mislabels the app | Listed in 6–8 at MVP; revisit when Class 4–5 content is published (§12.2, open question 8). |
| **Solo maintenance of two clients** | Sustained cost | The shared contract package is the lever — keep response types and platform-free logic in `packages/*`, never redeclared or copied per client. |

---

## 17. Open questions

1. **Guarded account linking** — let Google and Apple with the same verified email resolve to one
   parent, by allowing linking only when the target user has no `credential` account and no
   `AdminUser` row. Removes the `account_not_linked` dead end (§7.3); must not reopen admin
   inheritance. Decide before M31, when real parents meet it.
2. **In-app accessibility preferences** — web has high-contrast, dyslexia-font and reduced-motion
   toggles (`packages/ui/src/lib/a11y-prefs.ts`, `localStorage`-backed, NFR-A11Y-03..05). Port them at
   MVP, or rely on OS settings only (M05 does the latter)?
3. **Android minimum version** — API 24 or 26? Affects device reach and some libraries.
4. **Tablet layout ambition at MVP** — "works" versus "designed for".
5. **Push notifications** — post-launch feature or never? It changes the store
   declarations if it lands later.
6. **Bengali-first store listing** — is BN the primary market for the store metadata, or
   English with BN as secondary?
7. **Web "Sign in with Apple"** — a parent who signs up with Apple on iOS cannot sign in on the web
   today. Add Apple to the web dialog, or accept that Apple-only parents are app-only?
8. **Kids Category band after Class 4–5** — stay in 6–8, where the MVP's Class 1–3 children sit, or
   move to 9–11 once Class 4–5 content ships? Apple allows one band. Decide when Phase 2 content is
   published, not before (§12.2).
9. **Offline explainer cards** — card images and narration are small and fetched per step; is caching
   one lesson ahead worth doing on mobile data, given offline mode is out of scope (§3.2)? Measure in
   M29 before deciding.

---

## 18. Beginner orientation

You know React, TypeScript and Next.js. What is genuinely new, in the order you will meet
it — do not try to learn it all before M01:

1. **The dev loop.** Metro bundler, a development build installed on your phone, fast
   refresh, and reading a native crash log. Expect the first day to be tooling.
2. **There is no DOM.** `View`, `Text`, `Pressable`, `ScrollView`/`FlatList`. No CSS
   cascade, no `%` heights that behave like the web, flexbox with `flexDirection: column`
   as the default. This is the biggest mental shift, and NativeWind hides less of it than
   you would hope.
3. **`FlatList` over `.map()`** for any list that can grow — story library, activity feed.
4. **Gestures and Reanimated.** Worklets run on the UI thread and cannot touch React
   state directly. Learn this properly before M16; it is the difference between a tracing
   activity that feels native and one that stutters.
5. **App lifecycle.** `AppState`, backgrounding, and why your timers lie. Phase M24
   exists because of this.
6. **Native builds and signing.** Bundle IDs, provisioning profiles, keystores — EAS
   manages them, but you need to understand what it is managing.
7. **Store review as part of engineering.** Guideline 4.8 and the Kids Category rules
   changed §7 and §9 of this plan. On mobile, policy is an input to architecture.

Two habits that will save you the most time: test on a **real low-end Android phone**
from week one, not just a simulator; and when something behaves oddly, check whether it is
a React problem or a *native* problem before you start editing components.
