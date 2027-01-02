# kidlearn — Design System & Typography Guide

> **Single source of truth** for the visual language of kidlearn. Every component,
> page, and theme decision must trace back to this document. If something here is
> wrong, fix it here first — then change the code. Do not hard-code values that
> exist as tokens below.
>
> **Read it** before building or restyling any UI, and when reviewing a UI pull request (§11 is
> the checklist). The two surfaces it keeps referring to are the **kid** theme (the Student
> Portal and the public site) and the **parent** theme (the Parent Dashboard and the admin CMS).
>
> Companion docs: [`project-requirement-details.md`](./project-requirement-details.md) (what the
> product must do), [`standards/frontend.md`](./standards/frontend.md) (where components live and
> how they are written), [`.claude/skills/create-component`](../.claude/skills/create-component/SKILL.md)
> and [`.claude/skills/responsive-design`](../.claude/skills/responsive-design/SKILL.md) (step-by-step procedures).

---

## 0. Decisions of record

These are settled. Revisit only with a deliberate ADR-style note appended to this file.

| Decision | Choice | Why |
| --- | --- | --- |
| **Component foundation** | **shadcn/ui** (Radix primitives, copied into `packages/ui`) | You own the code — no upstream breaking changes, full a11y, Tailwind v4-native, zero lock-in. Best for long-term SaaS maintainability. |
| **Animation** | **Motion** (`motion`, formerly Framer Motion) | Declarative, spring-based, accessible (respects reduced-motion). Drives all micro-interactions and kid game feedback. |
| **Kid game widgets** | **Custom**, built on Tailwind + Motion | No library ships balloon-pop / tracing / drag-drop matching. Built in-house on the shared token contract. |
| **Theming model** | **One token contract, two themes** (`kid`, `parent`) | Shared primitives + components; only token *values* swap. Max consistency and reuse across the dual-portal product. |
| **Kid aesthetic** | **Bright & playful, rounded — pitched at ages 6–10** | High engagement for Class 1–5 readers (ages 6–10); clear tactile targets, lively but calmer motion than a toddler app, rounded display type. Revised 2026-12-16 from "ages 3–5" (requirements §12 resolution 9); sizes re-tuned by spec 43. |
| **Layout target** | **Mobile-first** — phones & tablets are primary, scaling up to desktop | Children use kidlearn mostly on small touch devices; desktop is the enhancement, not the baseline. See §6 + the `responsive-design` skill. |
| **Styling** | Tailwind CSS v4 (`@theme`, CSS variables) — no `tailwind.config` | Matches existing `apps/web` setup. Tokens live in CSS variables so themes swap at runtime. |

---

## 1. Design principles

1. **Read first, hear on demand.** The Student Portal is for Class 1–5 readers (ages 6–10).
   Short, plain text is the primary interface — written so a Class 1 reader can follow it —
   always paired with an icon or picture, and any text a child reads can be played aloud from a
   speaker control. Read-aloud is a per-child setting, on by default for Class 1–2 and off for
   Class 3–5 (FR-PROF-08, NFR-A11Y-01). *Revised 2026-12-16 — was "Visual-first, text-last" for
   pre-readers aged 3–5.*
2. **Big, forgiving, tactile.** Large hit areas, generous spacing, obvious affordances.
   A child mis-taps constantly — nothing destructive should be one easy tap away.
3. **One thing at a time.** Each kid screen has a single primary action. The
   chunked-learning flow (a few explainer cards → activity → quiz → reward) means no dense
   menus. There is no video in the flow (requirements §12 resolution 10).
4. **Motion is feedback, not decoration.** Every animation answers "what just happened?"
   or "what do I do next?". It celebrates, guides, or confirms — never just moves.
5. **Two voices, one system.** The kid surface is loud, round, and playful; the parent
   surface is calm, dense, and trustworthy. They share components and tokens — only the
   theme changes. A parent should *feel* the same product made both.
6. **Accessible by default.** WCAG 2.1 AA minimum. This is not optional for an
   education product used internationally and by parents on behalf of children.
7. **Internationalization-safe.** Layouts must absorb ±40% text-length swings (German,
   Bengali, etc.) and never bake text into images. Reserve space; never truncate meaning.

---

## 2. Color

Every value in §2–§5 is also [`packages/tokens/src/index.ts`](../packages/tokens/src/index.ts) — the
machine-readable copy that [`packages/ui/src/styles/tokens.css`](../packages/ui/src/styles/tokens.css) is
generated from and the mobile app reads directly. `packages/tokens/src/design.test.ts` fails when a
value this document states exactly (a hex, a radius, a duration) differs from it, so change both
together: edit the TypeScript, run `pnpm --filter @kidlearn/ui tokens:generate`, then update the
table here.

Colors are defined as CSS variables and consumed through the shadcn semantic contract
(`--primary`, `--background`, …) plus a kidlearn brand palette. **Both themes implement
the same variable names**, so any component built against the contract works in both.

### 2.1 Brand palette (raw)

The expressive primitives. Use these via semantic tokens (§2.2), not directly, except
for decorative/game art.

| Token | Name | Light value (oklch / hex) | Use |
| --- | --- | --- | --- |
| `--brand-sky` | Sky blue | `oklch(0.72 0.15 235)` · `#36B3F5` | Kid primary, links, focus |
| `--brand-grape` | Grape | `oklch(0.62 0.20 295)` · `#8B5CF6` | Secondary, accents |
| `--brand-sunshine` | Sunshine | `oklch(0.86 0.16 90)` · `#FFC93C` | Highlights, rewards, stars |
| `--brand-coral` | Coral | `oklch(0.70 0.18 25)` · `#FF6B6B` | Playful alerts, "pop" feedback |
| `--brand-mint` | Mint | `oklch(0.78 0.14 165)` · `#34D399` | Success, "correct!", growth |
| `--brand-blossom` | Blossom | `oklch(0.68 0.17 330)` · `#D16CC9` | Game art only — a pink-purple for the matched pairs |
| `--brand-cocoa` | Cocoa | `oklch(0.61 0.08 55)` · `#A9744F` | Game art only — the sixth matched-pair colour. Coral is never one: it is `--destructive`, so a right match would look wrong |
| `--brand-ink` | Ink | `oklch(0.27 0.05 280)` · `#2B2A4A` | Friendly near-black text |
| `--brand-cream` | Cream | `oklch(0.99 0.01 95)` · `#FFFDF7` | Warm kid background |

In CSS the brand hues are Tailwind colours named without the prefix — `--color-sky`, so
`bg-sky`, `text-grape`. There are no generated `-50` … `-900` scales; a tint is written with an
opacity modifier (`bg-sky/10`).

### 2.2 Semantic tokens (the contract every component uses)

| Variable | `kid` theme | `parent` theme | Meaning |
| --- | --- | --- | --- |
| `--background` | cream `#FFFDF7` | slate-50 `#F8FAFC` | App canvas |
| `--foreground` | ink `#2B2A4A` | slate-900 `#0F172A` | Primary text |
| `--card` | white `#FFFFFF` | white `#FFFFFF` | Surfaces / panels |
| `--card-foreground` | ink | slate-900 | Text on cards |
| `--popover` / `--popover-foreground` | white / ink | white / slate-900 | Menus, tooltips |
| `--primary` | sky `#36B3F5` | indigo-600 `#4F46E5` | Primary actions |
| `--primary-foreground` | ink | white | Text on primary (kid: white on sky is 2.35:1, so ink) |
| `--secondary` | grape `#8B5CF6` | slate-100 `#F1F5F9` | Secondary actions |
| `--secondary-foreground` | white | slate-900 | Text on secondary |
| `--accent` | sunshine `#FFC93C` | slate-100 `#F1F5F9` | Highlights / hover |
| `--accent-foreground` | ink | slate-900 | Text on accent |
| `--muted` | pale sky `#EAF7FE` | slate-100 `#F1F5F9` | Subdued surfaces |
| `--muted-foreground` | slate-600 `#475569` | slate-600 `#475569` | Captions, hints (slate-500 is 4.3:1 on `--muted`) |
| `--success` | mint `#34D399` (ink text) | emerald-700 `#047857` (white text) | Correct / done |
| `--warning` | sunshine `#FFC93C` (ink text) | amber-500 `#F59E0B` (slate-900 text) | Caution |
| `--destructive` | coral `#FF6B6B` (ink text) | red-600 `#DC2626` (white text) | Errors, delete |
| `--border` | light sky `#D6EEFC` | slate-200 `#E2E8F0` | Hairlines |
| `--input` | light sky `#D6EEFC` | slate-200 `#E2E8F0` | Field borders |
| `--ring` | sky `#36B3F5` | indigo-500 `#6366F1` | Focus ring |
| `--shine` | white 65% | white 55% | Decorative sweep across a surface (puzzle tile) |

`--success`, `--warning` and `--destructive` each have a `-foreground` partner holding the text
colour given in brackets.

> **Rule:** components reference semantic tokens (`bg-primary`, `text-foreground`,
> `border-border`). They must never reference brand or raw hues directly. Decorative
> game art is the only exception, and with it the coloured strips of the public site (`(site)`, 2027-01-02),
> which are art behind ink text.

### 2.3 Contrast & color rules

- Body text vs. background ≥ **4.5:1**; large text (≥24px or 18.66px bold) ≥ **3:1**.
- Never encode meaning in color alone — pair with icon, shape, label, or motion
  (color-blind safety; matters for "correct/incorrect" quiz feedback).
- Shapes that carry meaning on their own (status marks, progress dots, focus rings) need
  **3:1** against what they sit on. Kid `--success`, `--accent` and `--primary` fall below
  that on cream or white, so a kid "done" or "have another go" mark is an ink glyph on a
  filled disc (`StatusMark`), and a progress dot is ringed in ink or `--muted-foreground`.
  `tokens.test.ts` asserts the pairs these depend on.
- Feedback must survive reduced motion. A wrong attempt's shake is `motion-safe:` only, so
  every shake is paired with a static have-another-go mark that outlives it (1.2s) — never
  a ✗ (FR-ACT-05).
- **No dark mode ships**, on either theme — there is no dark token block. The kid theme stays
  light by design (predictable, print-bright); a parent dark theme would be a new block in
  `@kidlearn/tokens`, not a component change.
- **High contrast** (NFR-A11Y-03) is an in-app setting, not a theme: the `.high-contrast` class on
  `<html>` overrides every semantic colour with ≥7:1 pairs (`apps/web/app/globals.css`).

---

## 3. Typography

### 3.1 Font pairing

| Role | Family | Token | Notes |
| --- | --- | --- | --- |
| **Kid display / headings** | **Baloo Da 2** (variable) | `--font-display` | Rounded, sturdy, and draws Bangla and English alike, so headings have one voice in both. Student Portal and public site. *Revised 2026-12-30 — was Fredoka.* |
| **Body (shared)** | **Nunito** (variable) | `--font-body` | Rounded humanist sans, excellent legibility, wide language coverage. Default for all reading text. |
| **UI / dense data (parent & admin)** | **Inter** (variable) | `--font-ui` | Tight, neutral, great at small sizes and in tables/forms. |
| **Mono** | **JetBrains Mono** | `--font-mono` | Code, IDs, debug surfaces. Loaded by the `(admin)` layout only; elsewhere `--font-mono` falls back to the system mono stack. |
| **Bangla (body, UI)** | **Noto Sans Bengali** | — | Nunito and Inter have no Bengali glyphs, so under `lang="bn"` both are prefixed with it (`globals.css`). |
| **Dyslexia-friendly** | **OpenDyslexic** | — | An in-app setting (NFR-A11Y-04): `.dyslexia-font` on `<html>` swaps the display, body and UI families. The font files go in `apps/web/public/fonts/`; until they are there, the chain falls through to Comic Sans MS. |

Load via `next/font` (self-hosted, no layout shift) in `apps/web/app/layout.tsx`. Always declare a
system fallback stack.

### 3.2 Type scale

Modular scale, ratio ~1.25 (major third). Sizes in `rem` (root = 16px).

Only `text-lg` is a token: it keeps Tailwind's 18px with a looser 1.5 leading, and is the kid
minimum as a single utility. The `text-display` and `text-h1`–`text-h3` rows are the **target sizes**, not
utilities that exist — write them with Tailwind's scale or `clamp()` (§6), and `text-base` /
`text-sm` / `text-xs` are Tailwind's own.

| Token | Size | Line height | Weight | Typical use |
| --- | --- | --- | --- | --- |
| `text-display` | 3.5rem / 56px | 1.05 | 700 | Kid hero, reward screens |
| `text-h1` | 2.5rem / 40px | 1.1 | 700 | Page title |
| `text-h2` | 2rem / 32px | 1.15 | 600 | Section |
| `text-h3` | 1.5rem / 24px | 1.2 | 600 | Subsection / card title |
| `text-lg` | 1.125rem / 18px | 1.5 | 500 | Lead, kid body |
| `text-base` | 1rem / 16px | 1.5 | 400 | Default body |
| `text-sm` | 0.875rem / 14px | 1.5 | 400 | Parent UI, captions |
| `text-xs` | 0.75rem / 12px | 1.4 | 500 | Labels, meta (parent only) |

> **Kid surfaces never go below `text-lg` (18px) for any text a child reads.** `text-sm`
> / `text-xs` are parent/admin only. For readers aged 6–10 a readable line length (§3.3) does
> the work that sheer size did for pre-readers; `packages/tokens/src/index.ts` and `tokens.test.ts`
> pin the value.

### 3.3 Typography rules

- Max line length **~66 characters** for paragraphs; on kid surfaces aim shorter (~45–60) — an
  explainer card body is ≤60 words.
- `font-display` is weight 700 by default (`globals.css`); a `font-*` utility overrides it.
- Headings use `--font-display` on kid surfaces, `--font-ui` (Inter) on parent surfaces.
- Letter-spacing: slightly tight on display (`-0.01em`), default on body.
- Never justify; left-align (or start-align for RTL locales).
- All-caps only for tiny parent labels, with `letter-spacing: 0.05em`.

---

## 4. Spacing, radius, elevation

### 4.1 Spacing — 4px base grid

Use Tailwind's spacing scale (`1` = 4px). Canonical steps: **4, 8, 12, 16, 24, 32, 48, 64, 96**.
Kid layouts breathe: prefer `gap-6`/`p-8`+ between interactive elements so mis-taps don't
hit the wrong target.

### 4.2 Radius

| Token | Value | Use |
| --- | --- | --- |
| `--radius-sm` | 8px | Parent inputs, chips |
| `--radius-md` | 12px | Parent cards, buttons (base shadcn `--radius`) |
| `--radius-lg` | 20px | Kid cards |
| `--radius-xl` | 28px | Kid panels, modals |
| `--radius-pill` | 9999px | Kid buttons (always fully rounded) |

Kid theme sets base `--radius` to `--radius-lg`; parent theme to `--radius-md`.

### 4.3 Elevation (shadows)

Soft, colored shadows on kid surfaces (tinted with the element's hue at low alpha);
neutral gray shadows on parent surfaces.

| Token | Use |
| --- | --- |
| `--shadow-sm` | Resting cards |
| `--shadow-md` | Buttons, raised cards |
| `--shadow-lg` | Modals, popovers |
| `--shadow-pop` | Kid press/celebrate (larger, softer, hue-tinted) |

---

## 5. Motion

Powered by **Motion**. Motion always communicates state; it is never idle decoration.

### 5.1 Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Most transitions |
| `--ease-bounce` | spring `{ stiffness: 400, damping: 15 }` | Kid press, reward pops. A Motion `transition`, not a CSS variable — written inline as `{ type: "spring", stiffness: 400, damping: 15 }` |
| `--dur-fast` | 120ms | Hover, focus, taps |
| `--dur-base` | 220ms | Enter/exit, page chrome |
| `--dur-slow` | 400ms | Celebrations, scene transitions |

### 5.2 Rules

- **Always honor `prefers-reduced-motion`.** Provide a non-animated equivalent; replace
  large movement with a fade/opacity change. Use `useIsMotionReduced()` from `@kidlearn/ui` —
  it combines the OS preference with the in-app reduced-motion setting, which Motion's own
  `useReducedMotion()` cannot see.
- Kid feedback uses `--ease-bounce` (springy, alive). Parent UI uses `--ease-standard`
  (crisp, professional).
- Reward/celebration animations cap at `--dur-slow` and must be skippable (a tap dismisses).
- Never animate `width`/`height`/`top`/`left` — animate `transform` and `opacity` only.
- **Public homepage exception (2026-10-07):** its decorative SVG pictures may play a one-time
  entrance when scrolled into view and react to a tap, to show how the app works. They still never
  loop, and render settled under reduced motion. A picture may also animate an SVG stroke's
  `pathLength`, a one-off draw-in on a small path (the traced letter, the quiz tick, the puzzle's pairs). Covers `features/site/home/` only.
- **Story picture exception (2026-12-30):** a story page's picture may loop quietly (blinking, breathing, a wave, a
  swing), because seeing the action helps a child follow the story. It is an animated WebP, never a video: no sound, no
  controls, no scene change. Under reduced motion the reader shows its first frame. Covers story pages only; story
  covers, lessons, activities and quizzes stay still.

### 5.3 Sound (Student Portal only)

Sound makes the child's surface playful (FR-ACT-05). It always accompanies something visible and never
carries meaning alone.

- **Two layers.** `AudioProvider` is one voice: narration, cheers and encouragement, each replacing the
  last. `SoundEffects` plays short wordless effects over it — a tap, a page turn, a star landing, a
  fanfare — so an effect never cuts off a sentence.
- **A wrong answer is a soft wooden note, never a buzzer.** There is no fail state to announce.
- **Taps are automatic.** `TapSounds` in the `(student)` layout pops on every button. A control with a
  sound of its own (`ReadAloudButton`, a button that turns a page) passes `hasOwnSound`.
- **Story pages turn silently.** Nothing plays over the child's reading; a lesson card still has its page-turn sound.
- **Always silenceable.** `SoundToggle` on home, in the lesson header and in the story reader mutes both
  layers, and the choice is remembered on the device.
- The clips come from `apps/web/scripts/generate-sound-effects.py`; tuned ones share C major because
  they may overlap.

---

## 6. Layout & responsiveness

> **Primary devices are phones and tablets.** Children use kidlearn mostly on small
> touch screens. Build **mobile-first** and treat phone/tablet as the default case —
> desktop is the enhancement, not the baseline. Full responsive procedure lives in the
> [`responsive-design`](../.claude/skills/responsive-design/SKILL.md) skill.

- **Mobile-first.** Author base styles for the smallest phone (~360px portrait), then scale
  up with `sm:`/`md:`/`lg:`. Breakpoints follow Tailwind defaults (`sm` 640, `md` 768,
  `lg` 1024, `xl` 1280). Kid Student Portal targets **base → lg**; parent dashboard **base → xl**
  (parents must fully manage their account on a phone).
- **Both orientations.** Phones are usually portrait, tablets often landscape. Every kid screen
  works in both — adapt the layout (stack where there is height, side by side on a sideways phone) rather than
  locking. If a game truly needs landscape, show a friendly animated "rotate" prompt, never a dead end.
- **Real device chrome.** Use `min-h-dvh` (not `100vh`) and `env(safe-area-inset-*)` padding so
  controls clear notches and home indicators. Set the viewport meta with `viewport-fit=cover`.
  Apply them **once**, at the route-group layout: a screen inside it fills the space with
  `flex-1`, because repeating them doubles the insets and overflows the viewport by their
  height. `app/(student)/viewport-chrome.test.ts` enforces this for the Student Portal.
- **Fluid sizing.** Prefer `clamp()` for display type and large spacing so they scale smoothly
  across phone→tablet. Kid text stays **≥18px** and touch targets **≥48px** at every width; a
  child's primary action (next, an answer option) stays **≥64px**.
  **Engineering-guide diagram exception (2026-10-07):** labels inside the three SVG diagrams on
  `/guide/engineering` scale with the figure and fall to about 11–13px on a phone. The page is for an
  adult reader; each diagram has a 20px caption and an accessible name and sits in a section whose
  text explains it; and a three-column diagram cannot carry 20px labels at 360px. Covers
  `features/site/guide/diagrams/` only.
- Kid screens are **full-bleed and immersive** — no traditional nav chrome; navigation is
  large illustrated waypoints, placed in the thumb zone (lower/center), not top corners. The one
  standing exception is the **parent corner**: a small adult-only control pinned to a top corner,
  deliberately outside the thumb zone. It is the parent's round photo (initials when there is none),
  with their name beside it on `/select-profile` only — see
  `user-journey-manual.md §4.2` for the reasoning. To its left is the language switch, a 48px
  kid control: the other language's name, or its first letter below `sm`. Both are absent from the lesson player and the
  story reader, whose own exit control occupies that corner; an open lesson (`/try`) has the switch in its own header.
- Parent dashboard uses a **persistent top bar**: wordmark, section links, a *Back to kid mode*
  button, language switch (it also sets every child's language; a profile edit can then differ), and an
  account menu (identity, settings, sign out). The kid-mode button is the
  one kid-themed control on the surface (`ThemeScope theme="kid"`, sunshine pill) so it never blends into
  the parent controls; it always shows its label, on a full-width row of its own below `sm`. Section links
  take a full-width last row below `lg` and sit inline from `lg` up. Data tables collapse to stacked cards on small screens.

  > **Decision, 2026-09-06 — a top bar, not a drawer-and-sidebar shell.** This bullet previously
  > specified "drawer nav on phones, sidebar + content from `lg`". The parent area has **two**
  > destinations (three until the weekly report went on 2026-12-30). A drawer that hides short labels behind a tap costs a tap and buys nothing,
  > and a `lg` sidebar spends horizontal space that a phone — the primary device, per the heading of
  > this section — does not have. The pattern is reserved for the `(admin)` CMS, which has seven
  > sections in three groups and is desktop-first by design; `AdminSidebar` is where it lives.
  >
  > Recorded after the fact: `ParentTopBar` shipped before this paragraph was written, against this
  > document's own "fix this file first" rule. The order was wrong; the decision stands.
- No horizontal scroll except intentional carousels.
- **Three extra variants for kid screens** (`apps/web/app/globals.css`), because width alone cannot tell a
  sideways phone from a tablet: `short:` is a landscape phone (height ≤ 500px), where the main action must
  still fit without scrolling; `compact:` is a small phone held upright (height ≤ 36rem), where the reward
  screen tightens to keep its button in view; and `roomy:` is a tablet either way up, where game pieces grow.

---

## 7. Accessibility (non-negotiable)

- **Touch targets:** kid ≥ **48×48px** (`size="kid"`, `IconControl`); a child's primary action —
  `BigButton`, a quiz answer option — ≥ **64×64px** (`size="kidPrimary"`); parent ≥ **44×44px**
  (WCAG 2.5.5).
- **Read-aloud control.** Every block of text a child reads — an explainer card, a quiz
  question, a story page, an instruction — has a speaker button that plays its narration on demand
  (FR-PROF-08, FR-QUIZ-05). When the content has no audio, the control is hidden rather than
  disabled. With the child's read-aloud setting on, narration starts automatically.
- Visible focus ring (`--ring`, 2px offset) on every interactive element. Never remove outlines.
  On the public site's strips (`SiteBand`) `--ring` is the ink colour, because the sky ring disappears on sky.
  The exception is a non-interactive `tabIndex={-1}` landing spot (a quiz prompt, a story
  page) — it is where focus goes, not something to press.
- Full keyboard operability on parent/admin surfaces; logical tab order; trapped focus in modals.
- **Every drag has a tap path.** Tap a card, then tap where it goes — every drop target is a
  button. That is also the keyboard and VoiceOver path, so kid activities mount no dnd-kit
  `KeyboardSensor` (`useTapToPlace`, `useActivitySensors`).
- **Focus is never dropped.** When a transition removes the focused control, focus moves to
  the new step's heading, question or page (`useFocusWhenDropped`) — never back to `<body>`.
- Semantic HTML + ARIA only where semantics fall short. Radix (via shadcn) gives correct roles —
  don't override them.
- Decorative images `alt=""`; meaningful images get real localized alt text.
- Respect `prefers-reduced-motion`. The in-app accessibility settings — high contrast, dyslexia
  font, reduced motion — are classes on `<html>` written by `@kidlearn/ui`'s `a11y-prefs` store.

> **Closed 2026-12-17 — lesson video is removed** (requirements §12 resolution 10, spec 44), and
> the exception below lapsed when `VideoStep` was deleted. Explainer cards carry their words as
> text, which is the caption. Kept for history.
>
> **Recorded exception — lesson videos have no captions.** *Recorded 2026-10-05.* WCAG 1.2.2 (Captions, prerecorded) is Level A, so the AA target in §1 requires
> them, and `VideoStep` ships none — file 17 put captions out of scope and the master spec does
> not ask for them. The decision is to defer, not to drop: the audience is three to five and
> mostly cannot read a caption, but a deaf or hard-of-hearing child still gets no way into the
> video's words, and a parent watching along gets none either. What it takes: a
> `captionsAssetId` per `LessonTranslation` (a WebVTT `MediaAsset`), a `<track kind="captions">`
> in `VideoStep`. **Exit condition:** that work lands, or
> the product owner rules the AA claim in §1 does not cover video — either way, this note and the
> `biome-ignore` in `VideoStep.tsx` change with it.

---

## 8. Component architecture

```
packages/ui/src/             # @kidlearn/ui — theme-agnostic, app-agnostic
├── primitives/              # shadcn/ui components (button, dialog, input, …) — you own these
├── hooks/                   # useIsMotionReduced
├── lib/                     # cn(), the a11y preference store
└── styles/                  # tokens.css (the variables in this doc), themes

apps/web/
├── features/<domain>/       # surface components one feature renders (game widgets, stat cards, …)
└── shared/components/
    ├── kid/                 # kid-surface components two or more features render
    └── …                    # the same, elsewhere
```

- **`primitives/`** — unstyled-but-tokenized shadcn components. Both themes, no surface
  assumptions. This is the foundation; everything composes from here.
- **Surface components live in the app that renders them** and compose primitives. One is
  promoted into `packages/ui` only when a second surface needs it *and* it depends on nothing
  app-owned. There is no `kid/` or `parent/` layer in `packages/ui`, by decision —
  `standards/frontend.md §1` records why and has the full placement table.
- Theme is applied by `<ThemeScope theme="kid" | "parent">` on a layout boundary, which sets
  `data-theme` and makes dialogs and menus portal inside it rather than into `<body>`; token
  values cascade. Components never branch on theme in JS — they read tokens.
- Quiz and activity engines (`apps/web/features/quiz/`, `features/activities/`) map JSON payloads
  to components — the content-as-data principle in
  [`project-requirement-details.md §7.3`](./project-requirement-details.md#73-architectural-principles).

### Variants & styling

- Use **`class-variance-authority` (cva)** for variant APIs (`variant`, `size`, `tone`),
  the shadcn-standard pattern. Merge classes with `cn()` (clsx + tailwind-merge).
- A component's public API is **props**, not class overrides. Expose `variant`/`size`/`tone`;
  don't make callers pass long `className` strings to restyle.

### Removing and deleting

- Every remove and delete asks first, in a dialog that names the thing, says what is
  lost and whether it can be undone, and puts focus on Cancel. In the CMS use `ConfirmButton`
  (`apps/web/features/admin/ui/`), or `DeleteContentButton` (`features/admin/review/`) for a whole
  row: it also says how many children lose progress. Deleting a child or a parent account also asks for typed text.

### Explainer card (spec 44)

Lesson step 2, **Explain**, is 3–6 explainer cards (FR-LSN-02) — the replacement for the lesson
video. The cards are a versioned JSON payload validated by a shared Zod schema in
`packages/types/src/lesson/`, rendered by a generic engine the same way activities and quizzes are.
Built in spec 44: `features/lesson/steps/ExplainStep.tsx` pages the deck, `features/lesson/explainer/`
holds `ExplainerCard` and the diagram renderers, and the CMS edits and previews the same component in
`features/admin/editors/ExplainerEditor.tsx`.

- **Anatomy:** an optional `keyTerm` chip, a `title` (`--font-display`, `text-h3` target), a
  `body` of ≤60 words (`--font-body`, kid body size), and one visual — an `image` (a `MediaAsset`
  ref, served from Cloudinary) or a `diagram` (below). Kid card surface: `bg-card` with a 2px
  `--border` edge, `--radius-xl`, `--shadow-md`. Title, body and key term are centred under or
  beside the visual, and the card fills the step, so every card in a lesson is the same size.
- **Layouts:** `image-left`, `image-top`, `diagram` and `example`. Mobile-first: every layout
  stacks visual-over-text in portrait below `md`; `image-left` sits side-by-side from `md` or in
  landscape. Text never overlaps the image, and the layout reserves height for +40% text (§1, principle 7).
- **A list of things is drawn large.** A body such as "A: 🍎 Apple. B: ⚽ Ball." becomes one tile for each thing
  (`PictureList`, parsed by `readPictureList` in `@kidlearn/types`): letter, picture (60px on a phone, 96px on a tablet)
  and word, on a pale wash of the pair palette. Tiles are rows on a phone and columns when the card is wide. Where names carry
  a fact, a phone's tiles are smaller so Next stays on the screen. High contrast drops the wash. A thing with no emoji shows the card's
  own drawing (`listImages`) at the same size. `content:load` refuses an emoji anywhere else on a card. A card of words may carry one `emoji`, drawn above them at up to 128px. A card with words alone sets them larger, up to `text-6xl` and `text-4xl`.
- **Narration:** optional per locale, with word timings, so the card reuses the story reader's
  pattern — `StoryPageView` + `NarratedText` word highlighting. The read-aloud control (§7) sits
  in the card's thumb zone; the highlight is a background tint, not motion, so it survives
  reduced motion unchanged.
- **Navigation:** one card at a time with a single primary "next" action (principle 3), its arrow
  after the word, and a white 64px round "back" (`IconControl tone="raised"`) to its left; the speaker
  sits to its right. Next stays centred, except on a phone, where an empty side slot gives it the width.
  Progress is a row of ringed bars (§2.3), so it is not mistaken for the lesson's own dots above. The step completes when the child
  reaches the last card — there is nothing to fail.
- **Motion:** card-to-card is a short slide-and-fade (`--dur-base`, transform/opacity); under
  reduced motion it is a cross-fade. Nothing on a card loops.
- **Focus:** a new card moves focus to its title (`useFocusWhenDropped`, §7).

### Top of home

- A full-width scene of sky and hills (`HomeScenery`, game art) behind the greeting, the rewards and the next lesson.
  It is still, and high contrast removes it.
- **The next lesson is one button:** its picture in an ink frame, its title, and a sunshine Play pill (≥64px) that
  takes the whole width on a phone. The subjects come below, as the second choice.

### Quiz questions and activities

- **The question and its answers are one group.** The instruction sits right above the cards, in the same centred column,
  and spare height never goes between them. On a phone it goes below; on a tablet or computer (`roomy`) the quiz's question
  and answers are centred together, with the fruit strip still at the top. Only a sideways phone (`short`) puts them side by side.
- **What the question is about is drawn large.** "Which one goes with this: 🚪 Door" shows the words, then the door
  (80px on a phone, 128px on a tablet) with its name on a pale panel (`QuestionPrompt`). A sum told as a
  story shows its groups, "🐦🐦 + 🐦🐦🐦", each on its own panel in rows of five; the total is never shown or read out.
- **The key letter or word stands out.** The part an author marks, `*E*`, sits on an `--accent` chip with an ink edge, a
  quarter larger than the words round it (`KeyText`). In a question or instruction with no marks, a letter standing alone or
  the words after a colon are found by themselves (`splitKeyText`). One chip, two at most. Card titles and bodies take marks too.
  The chip leaves room above or below for Bangla signs, so the word sits in its middle. Punctuation after it stays on its line.
- The cards of one set all have a picture, or none does; `content:load` refuses a mix (`picture-rules.ts`).
- **Answers are big enough to see across a table:** picture 48px and word 30px on a phone, side by side in a full-width card;
  96px and 36px on a tablet or computer, picture above word. Letters and numbers are larger still. The words of one set share one
  size, taken from the longest (`labelSizeOf`): a short word drawn bigger looks like the answer.
- Three answers sit in one row in landscape, and on any screen when they are as short as a number; four do on a computer. Match cards are wider than tall on a phone, so a long word fits.
- **A match board with pictures uses the whole phone.** Its cards take the width of the board, and are 112px tall where the
  screen is at least 800px, so four pairs still fit without scrolling. The picture fills what the label leaves: a row of ten
  things is counted from it (`match-picture.ts`).

### Subject card (home)

- A tile in a pale wash of the subject's own colour (28% in white, `subjectTileStyle`): a drawing made for the child's
  class, the subject's name, and its progress. *Revised 2026-12-30 — was a white card.*
- **Progress:** one mark per lesson, ticked when finished, or a bar beyond six; always with "2 of 5 done" in words.
- **The tile lays itself out by its own width** (container query): picture on top when narrow, beside the words when wide.
- High contrast drops the wash for a plain card with a border.
- **Every class has its own place, shared by all its subjects,** as a pale one-colour backdrop: Class 1 a village home,
  Class 2 a market stall, Class 3 a river, Class 4 a fair, Class 5 a city. In front of it stands one idea from the
  subject, in ink, white and the subject's own colour softened to one accent. No two cards in the app are alike. The
  drawings are SVG in `apps/web/features/content/subject-art/`.
- **Not drawn yet:** the class's place with the subject's plain icon on a disc, so a new subject is never blank. How to
  draw one: `.claude/skills/create-content/subject-cards.md`.
- Three across; two on a phone, where a last odd card takes the whole row. Four subjects stay two by two.
  On a phone held sideways (`short`) four take one row, so a card never fills the screen.
- **Finished:** the `--success` edge and tick of a finished lesson card. **Empty:** the same
  drawing, no shadow, "Coming soon" under the name, and not a button. *Revised 2026-12-29 — was drained of colour.*

### Lesson card (subject screen)

- 160–200px wide, two across on a phone. Picture (4:3), title, then a status row every card reserves.
- **Picture:** the lesson's first explainer picture or diagram, else the first emoji on its cards, drawn at half the tile's
  width, else the subject's character. `content:load` refuses a lesson with no picture on any card. It is decorative
  and hidden from screen readers, so a diagram's numerals may fall below the 18px kid floor here: the
  title carries the meaning, and the same diagram is shown full size inside the lesson.
- **Finished:** `--success` edge, a tick and the word "Done!". **Next:** `--primary` edge and an
  `--accent` "Play" label that hops four times and rests. Nothing on a card loops, and no lesson is locked.

### Diagrams (spec 44)

A `DiagramSpec` is a small declarative description of a teaching graphic that the engine draws as
inline SVG. It gives lessons real graphics without hand-drawn assets, and it is safe for any
author to write because it is data checked against a schema, never markup. The family is closed —
a new kind is a schema and renderer change, not content:

| Kind | Draws | Typical use |
| --- | --- | --- |
| `number-line` | A line with ticks, a range, labelled points and optional hop arrows | Counting on, addition/subtraction, ordering |
| `ten-frame` | One or two 2×5 frames with filled and empty counters | Number bonds to 10, place value (Class 1–2) |
| `fraction-bar` | A bar split into equal parts with some shaded | Halves, quarters, comparing fractions |
| `labelled-image` | A `MediaAsset` image with numbered callouts and a label list | Parts of a plant, the body, a map |
| `bar-chart` | Up to ~6 bars with category labels and a value axis | Reading data, tallies (Class 3–5) |

Rules every diagram renderer follows:

- **SVG from JSON only.** The payload carries numbers, labels and asset refs; it never carries
  SVG, paths or styles. The renderer owns all geometry.
- **Token colours only.** Strokes, fills and text read semantic tokens via `currentColor` and
  CSS variables (`--foreground`, `--primary`, `--accent`, `--muted`, …). A diagram works in the
  kid theme and under high contrast without changes. Shading always pairs with a pattern, count
  or label, so meaning is never colour-only (§2.3).
- **Reduced-motion aware.** A diagram may animate once on entry (a hop along the number line, a
  counter dropping into a frame) with transform/opacity or a small `pathLength`; under
  `useIsMotionReduced()` it renders in its final state.
- **i18n-safe labels.** Every label in the payload is `Localised` and is rendered as SVG
  `<text>`, never baked into an image. Numerals follow the locale (Bangla digits under `bn`).
  Label boxes absorb +40% length and wrap rather than truncate; the kid text floor applies to
  labels (unlike the engineering-guide exception in §6).
- **Accessible.** The `<svg>` has `role="img"` and a localised accessible name generated from the
  spec (for example "Number line from 0 to 10, a hop from 3 to 7"); the card body explains what
  the diagram shows.
- **Scales with its box.** `viewBox` + `preserveAspectRatio`; no fixed pixel sizes, no horizontal
  scroll at 360px.

---

## 9. Iconography & illustration

- **Icons:** [Lucide](https://lucide.dev) (ships with shadcn) for parent/UI. Consistent
  stroke width, sized via `size` prop, colored via `currentColor`.
- **Kid illustrations & mascot:** uploaded in the CMS form that uses them, or by `content:load`;
  served optimised from Cloudinary.
- **Illustration style for ages 6–10:** clear, clean and meaningful. One idea per picture, one to three large objects in
  **full, flat, natural colour**, an even dark outline, and a plain background lighter than the objects: cream, or a pale
  sky and green ground. Two to four colours in a picture. Every class uses the same colours, and each character keeps its own
  in lessons and stories. No gradients, shadows, sparkles, or faces on objects. Friendly, not babyish: familiar Bangladeshi things and settings, children of school age.
- **Stories are whole scenes, and gently moving** (§5.2), in the same colours and with the same dark outline.
- **A picture must help the child understand;** one that only decorates is left out. In a quiz, all options share one
  size and style, and neither colour nor detail gives the answer away.
- No text, numerals or letters inside an uploaded image — labels belong in a `labelled-image` diagram so they can be
  translated (§1, principle 7). Where a precise picture matters (a count, a fraction, a chart), use a diagram.
- How to apply this to lessons, activities, quizzes and stories: `.claude/skills/create-content/illustration-guide.md`.
  *Revised 2027-01-02 — was "one soft accent colour" on a pale picture, which looked washed out on a phone. Older pictures stay
  until they are replaced.*
- **Subject-card drawings** take their ink and backdrop tones from fixed values in `subject-art/`, not tokens, because
  they are pictures and not interface; their accent comes from the subject's palette. They may show a letter or a very
  short word the subject itself teaches (অ, Bb, "cat").
- Never mix icon families on one surface.

### 9.1 Brand logo

The brand has two marks, and both are artwork. They are outlined paths, never set in a font, and
they are never translated.

- **Wordmark:** "KidLearn" in Fredoka SemiBold, ink, with a two-stroke sunshine underline.
  Source: `apps/web/public/logo.svg`. In the app it is the `Logo` component
  (`apps/web/shared/components/Logo.tsx`); `Logo.test.tsx` fails if the two drift apart. Use it
  wherever there is room for the full name: headers, banners, link previews.
- **Brand avatar:** the wordmark's K and its underline, in ink and sunshine, on a cream disc. The
  disc sits on a full-bleed sky square, with coral, sunshine, mint and grape dots around the K.
  This is **the** square logo. Use it for the website favicon, profile pictures and anywhere the
  logo has to fit a square or a circle. Keep every element inside the inscribed circle, because
  social platforms crop profile pictures to a circle.
- **Website icons** are all the brand avatar: `apps/web/app/icon.svg`, `favicon.ico`
  (16, 32 and 48px) and `apple-icon.png` (180px). Next.js serves them from those file names.
- **Social and marketing exports** live in
  [`assets/branding/`](./assets/branding/README.md), one folder per platform, each as a PNG with
  its SVG source.
- Don't recolour, stretch, rotate or outline either mark. Don't put the ink wordmark on a dark
  background; use `general/wordmark-cream-transparent` there.

---

## 10. Content & voice

- **Kid copy:** short, plain and encouraging, written for a Class 1 reader — interface labels
  1–4 words ("Let's go!", "You did it!"), instructions one short sentence. Always pairs with an
  icon, and can be read aloud on demand (§7). Teaching text (explainer cards, questions, hints)
  follows the class: Class 1–2 short sentences and common words, Class 3–5 fuller sentences and
  the NCTB textbook's own terms. Praise effort, not speed; a hint says what to look at, never
  gives the answer away. *Revised 2026-12-16 — kid copy previously assumed a non-reader and
  always paired with voice-over.*
- **Parent copy:** clear, calm, professional. No jargon, no dark patterns around the child's data.
- All user-facing strings flow through i18next — **no hard-coded text in components.**

---

## 11. Quick checklist (paste into PRs)

- [ ] Uses semantic tokens, no raw hex / brand hues in component code
- [ ] Works in both `kid` and `parent` themes (or is correctly scoped to one)
- [ ] Type sizes legal for surface (kid ≥ 18px)
- [ ] Touch targets met (kid 48px, kid primary action 64px / parent 44px)
- [ ] Every text a child reads has a read-aloud control (hidden when there is no audio)
- [ ] Diagrams: SVG from JSON, token colours, localised labels and accessible name, settles under reduced motion
- [ ] Visible focus ring; keyboard operable (parent)
- [ ] Contrast ≥ AA; meaning not color-only
- [ ] Motion respects `prefers-reduced-motion`; transforms/opacity only
- [ ] Responsive: verified at 360 / 768 / 1024 in both orientations, no horizontal scroll, `dvh` + safe-area insets (mobile-first)
- [ ] All strings via i18next; layout survives +40% text length
- [ ] Composes shadcn primitives + `cn()` + `cva`; no ad-hoc one-offs

---

_Design system v1 — anchored to the kidlearn product brief. Update this file first, code second._
