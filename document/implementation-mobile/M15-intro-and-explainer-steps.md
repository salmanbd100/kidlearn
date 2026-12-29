# M15 — Intro & Explainer Steps

> **Estimated effort:** 3–4 hours
> **Depends on:** M14, web 44 (explainer cards replace video — `ExplainerCards`, `DiagramSpec`, `LessonStep.explain`)
> **Requirement IDs:** FR-LSN-01, FR-LSN-02, FR-PROF-08, NFR-PERF-02, NFR-A11Y-01, NFR-A11Y-04
> **Status tracking:** update `M00-progress-tracker.md` when starting/finishing

> **Renamed 2026-12-16** from `M15-intro-and-video-steps.md`. The lesson's second step is no longer a
> video (requirements v2.0, resolution 10): it is 3–6 explainer cards. `expo-video`, the
> fullscreen/orientation policy and the skip-after-threshold this file used to settle are gone with it.
> Do not start this file until web spec 44 has merged — the payload types below come from it.

## Goal

Replace the first two step placeholders with real content: the intro greeting (the subject's character, the lesson's localised intro text, read aloud on demand, one big "Let's go!") and the **Explain** step — a pager of explainer cards, each a short text with an `expo-image` illustration or a `react-native-svg` diagram drawn from the same `DiagramSpec` JSON the web renders, with narration and word highlighting on demand — and the next step's assets preloading while the child reads.

## Context & Current State

- M13 gives the shell: the lifted `lessonReducer`, the `{ lesson, onComplete(), locale, pendingWrites }` step prop contract, `StepShell` with the progress indicator and exit guard, and `StepPlaceholder` for the steps still to come. The shell reports the step; a step only calls `onComplete()`. After spec 44 the second entry of `LESSON_STEPS` is `explain` (renamed from `video` with `ALTER TYPE … RENAME VALUE`), still five steps, so the shell's order rules do not change.
- M14 gives `playNarration` (resolving `"ended" | "unplayed"`), `stopNarration`, `playSfx`, the read-aloud hook, mute, and the audio-session policy. Read-aloud is per child (FR-PROF-08, spec 43): on by default for Class 1–2, off for Class 3–5. When it is on, a step's narration plays on its own; when off, only on a tap of the speaker.
- **The payload (spec 44).** `LessonDetailResponse` (`packages/types/src/api/content.ts`) keeps `title`, `subject` (with a nullable `mascot`), `locale`, `introScript | null`, `introAudioUrl | null`, `assetFallbacks`, and nullable `activity` and `quiz`; the `videoUrl` / `videoPosterUrl` fields and their fallback flags go. In their place the lesson carries `Lesson.explainer` — one versioned `ExplainerCards` payload per lesson from `packages/types/src/lesson/`, **shared across languages** (not a per-language column on `LessonTranslation`): `{ version: 1, cards: [{ id, layout: "image-left" | "image-top" | "diagram" | "example", title: Localized, body: Localized (≤60 words), image?: MediaRef, diagram?: DiagramSpec, narration?: Localized<AudioRef> with word timings, keyTerm?: Localized }] }`, 3–6 cards. The text fields are `Localized` (`{ en, bn }`), like activity and quiz payloads, so the client resolves each to the child's locale with the shared `pickLocale` (English fallback) — the server does not pre-resolve them as it does `introScript`. Diagram labels inside a `DiagramSpec` are `Localized` the same way. Read the merged type, not this summary.
- **`DiagramSpec`** is a small declarative union — `number-line`, `ten-frame`, `fraction-bar`, `labelled-image`, `bar-chart` — so a diagram is data, not a drawn asset. Spec 44 renders it as inline SVG on web. Per spec 44 the geometry (`DiagramSpec` → a list of shapes, labels and coordinates in a unit box) should live in **pure layout functions**, separate from the SVG markup; if spec 44 kept them inside the web components, this file lifts them (see requirement 5). Only the drawing primitives differ between `<svg>` and `react-native-svg`.
- **Narration with word timings reuses the story pattern.** Card narration carries timings in the same `NarrationTimingsSchema` shape as story pages (`packages/types/src/api/stories.ts`). Web's `apps/web/features/stories/reader/NarratedText.tsx` exports `activeSpanIndex` and splits text by the spans' `start`/`end` offsets; M23 (story reader) planned to port it. M15 now comes first in the build order, so the timing helper and a native `NarratedText` are built here and M23 reuses them.
- `apps/web/features/lesson/steps/IntroStep.tsx` is the intro reference; the web `ExplainStep` from spec 44 is the card reference. `apps/web/features/lesson/use-preload-next-step.ts` is the preload precedent: once, it warms up to **8 image URLs** from `activity.definition` at low priority and skips audio URLs.
- `react-native-svg` is already a dependency by the time this lands (M17 tracing needs it; if M15 lands first, it installs it). `expo-image` is installed in M11.
- design.md §6: both orientations, never a dead end — cards reflow, nothing locks rotation. §7 as revised by spec 43: kid body text ≥18px, touch targets ≥48px (primary actions — next card, "Let's go!" — may stay larger). §10: short kid copy plus icon, read aloud on demand.
- Reduced motion (M05's `useReducedMotion`) applies to the mascot entrance and the card transition — a swipe still pages, but without the animated slide.

## Detailed Requirements

1. **Intro step** (`components/lesson/steps/IntroStep.tsx`) — full-bleed subject-coloured background, the subject's character (omitted when `subject.mascot` is `null`), `introScript` as readable text when present, and a single `BigButton` ("Let's go!"). With read-aloud **on**, `introAudioUrl` plays on mount via `playNarration` and the button pulses once it has ended; with read-aloud **off**, nothing plays and the button pulses at once. A speaker button (≥48px) plays or replays the clip in either mode, and is absent when there is no recording. `onComplete()` fires on the button. When `assetFallbacks.introAudioUrl` is `true`, log a dev-only warning as web does — the shell already reports the fallback on `step_complete`.
2. **Mascot entrance.** A short Reanimated spring on `transform`/`opacity` only, skipped entirely under reduced motion (a static mascot, not a shortened animation). No animation longer than the design.md §5.1 duration tokens.
3. **Explain step** (`components/lesson/steps/ExplainStep.tsx`) — a horizontal **card pager** over `explainer.cards`:
   - One card per page, laid out by `layout`: `image-top` / `image-left` (the latter only when the window is wide enough — a tablet or landscape phone; otherwise it falls back to `image-top`), `diagram`, `example`. Title, body and the optional `keyTerm` (visually distinct, announced as such to the screen reader).
   - Swipe **and** large next/back buttons (a child should not have to discover a gesture), and a page indicator by shape, not colour alone. Back on the first card does nothing rather than leaving the step — leaving is the shell's exit control.
   - Every `Localized` field (title, body, keyTerm, diagram labels, narration) is resolved once per card with `pickLocale(field, locale)`; a missing `bn` falls back to `en` and the step reports the locale fallback on `step_complete` like any other asset fallback (M13).
   - `image` renders through `expo-image` with `contentFit="contain"` and a placeholder while loading; its `alt` is the accessibility label. A failed image falls back to the card's text alone, never an empty frame.
   - `diagram` renders through `components/lesson/diagrams/Diagram.tsx` (requirement 5).
   - **Completion:** the step completes when the child reaches the last card and taps "next" there (FR-LSN-02) — not on a timer and not on narration ending. The server never required evidence for this step; do not invent any.
   - An empty or missing `explainer` (a content hole) renders a single "done" nudge, as web did for a missing video, so a bad lesson never traps a child.
4. **Narration on demand, with highlighting.** Each card with `narration` gets a speaker button. With read-aloud on, a card's narration plays when the card becomes current; with it off, only on the tap. Changing card mid-sentence calls `stopNarration()` explicitly. When the narration carries timings, the body renders through the shared `NarratedText`: split by the spans' character offsets, mark the active span (`activeSpanIndex`, the last span whose `tMs ≤ elapsed`) with a background **and** a heavier weight, not colour alone. Without timings, the body is plain text — never synthesise spans from duration ÷ word count. Narration never turns the card by itself: unlike a story, a card is something to look at, and the child decides when to move on.
5. **Diagrams on `react-native-svg`, one layout source.** `Diagram` switches on `DiagramSpec.kind` and draws the shapes a pure layout function returns. The layout functions (`layoutNumberLine`, `layoutTenFrame`, … — names per spec 44) live in `packages/types/src/lesson/diagram-layout.ts` (or wherever spec 44 put them) with their Vitest tests; if spec 44 left them inside `apps/web`, move them there in this file, re-point web in the same change and keep web's tests passing — the plan's lift-on-first-use rule (mobile-app-plan §4.2). The native renderer maps shapes to `Rect`, `Line`, `Circle`, `Text`, `G`; it computes no geometry of its own. A `labelled-image` draws its image with `expo-image` under an SVG overlay for the labels. Every diagram has an accessibility label built from the spec (e.g. "Number line from 0 to 10, 7 marked"), because a screen-reader user cannot see the shapes. An unknown `kind` (a newer payload than the app) renders nothing and logs in dev, never crashes.
6. **Text size and reflow.** Card body at the kid body size (≥18px, from `packages/tokens` after spec 43), honouring the OS font scale up to a cap that keeps a 60-word body on one phone screen with scrolling inside the card as the fallback. Bengali text gets the line height it needs (check conjuncts are not clipped). Both orientations work with the same pager; nothing locks rotation.
7. **Audio coordination.** Leaving the step or backgrounding the app stops narration (M14 handles backgrounding; the step still calls `stopNarration()` on unmount). App mute silences card narration like any other narration.
8. **Preload the next step (NFR-PERF-02).** Once, when the Explain step mounts, prefetch the activity's images exactly as `apps/web/features/lesson/use-preload-next-step.ts` selects them: walk `activity.definition` for `https://` strings, drop audio URLs (same regex), cap at 8. Also prefetch the remaining cards' images when the step mounts, so a swipe never shows a pop. Use `expo-image`'s `Image.prefetch`. Do not warm audio — narration streams through M14.
9. **Analytics-free.** No third-party SDK on these screens. This is a Kids Category app (plan §12) and a tracking SDK on a child's screen is a rejection.
10. **Tests** (`IntroStep.test.tsx`, `ExplainStep.test.tsx`, `Diagram.test.tsx`, `NarratedText.test.tsx`, the lifted layout tests under Vitest): the intro renders `introScript` and calls `onComplete()` on the button; read-aloud on plays the intro once on mount and not on re-render, read-aloud off plays nothing until the speaker is tapped; with no `introAudioUrl` there is no speaker; the mascot animation is skipped under reduced motion; the pager renders one card at a time, swipe and buttons both move it, and `onComplete()` fires only from "next" on the last card; an empty `explainer` renders the nudge; changing card stops narration; highlighting follows a fake clock and a card without timings renders plain text; each `DiagramSpec` kind renders the shapes its layout function returns, with an accessibility label; an unknown kind renders nothing; a failed image leaves the card's text; the preload fires once and takes at most 8 activity image URLs.

## Technical Approach & Suggestions

```
apps/mobile/components/lesson/steps/IntroStep.tsx
apps/mobile/components/lesson/steps/IntroStep.test.tsx
apps/mobile/components/lesson/steps/ExplainStep.tsx
apps/mobile/components/lesson/steps/ExplainStep.test.tsx
apps/mobile/components/lesson/ExplainerCard.tsx
apps/mobile/components/lesson/CardPager.tsx
apps/mobile/components/lesson/diagrams/Diagram.tsx
apps/mobile/components/lesson/diagrams/Diagram.test.tsx
apps/mobile/components/kid/NarratedText.tsx             # shared with the story reader (M23)
apps/mobile/components/kid/NarratedText.test.tsx
apps/mobile/lib/use-narration-clock.ts                  # elapsed-ms sampler, 100 ms like web
apps/mobile/lib/use-preload-next-step.ts                # port of the web hook
apps/mobile/lib/use-preload-next-step.test.ts
apps/mobile/components/student/Mascot.tsx
packages/types/src/lesson/diagram-layout.ts             # only if spec 44 did not already put it here
packages/types/src/domain/narration-timing.ts           # activeSpanIndex + segments, lifted from web
```

The diagram renderer draws, it does not compute:

```tsx
import Svg, { Circle, G, Line, Rect, Text as SvgText } from "react-native-svg";
import { layoutDiagram, type DiagramSpec } from "@kidlearn/types";

export function Diagram({ spec, width }: { spec: DiagramSpec; width: number }) {
  const layout = layoutDiagram(spec);          // pure, shared with web, unit-box coordinates
  if (layout === null) return null;            // unknown kind from a newer payload
  const scale = width / layout.width;
  return (
    <Svg width={width} height={layout.height * scale} accessibilityLabel={layout.label}>
      <G scale={scale}>
        {layout.shapes.map((shape) => <Shape key={shape.id} shape={shape} />)}
      </G>
    </Svg>
  );
}
```

The pager is a horizontal `FlatList` with `pagingEnabled` (or `react-native-pager-view` if `FlatList` snapping misbehaves on low-end Android — decide on the device, not in advance). Keep the card index in the step's own state; the lesson reducer only hears `onComplete()`.

Narration per card, honouring read-aloud:

```tsx
useEffect(() => {
  stopNarration();
  if (readAloud && card.narration) void playNarration(card.narration.url);
}, [card.id, readAloud]);
```

`NarratedText` and its timing helper move out of the story reader's path: lift `activeSpanIndex` (and the offset-splitting it relies on) from `apps/web/features/stories/reader/NarratedText.tsx` into `packages/types/src/domain/narration-timing.ts`, re-point web, and build the native component on top of it. M23 then imports both instead of building them.

## Step-by-Step Plan

1. Build `Mascot` and the intro step; wire the intro clip through `playNarration` behind the read-aloud setting, plus the speaker; test the script, the read-aloud on/off branches, the no-audio branch, completion and reduced motion. (~35 min)
2. Lift `activeSpanIndex` to `packages/types/src/domain/narration-timing.ts`, re-point web, run both suites; build native `NarratedText` + `use-narration-clock` and test against a fake clock. (~35 min)
3. Locate spec 44's diagram layout functions; lift them to `packages/types` if they are still in `apps/web` (re-point web, keep its tests). (~20 min)
4. Build `Diagram` on `react-native-svg` for all five kinds; test the shapes and labels per kind and the unknown-kind path; check a number line and a fraction bar side by side with the web on the same seeded lesson. (~45 min)
5. Build `ExplainerCard` (four layouts, image fallback, keyTerm) and `CardPager` (swipe, buttons, shape indicator, reduced-motion variant). (~40 min)
6. Wire `ExplainStep`: card narration on demand, explicit stop on card change, completion from the last card, empty-payload nudge. (~25 min)
7. Port `use-preload-next-step.ts` from the web app with its test, add the card-image prefetch, and confirm on device that the activity step's images appear without a pop. (~25 min)
8. Device pass: low-end Android, a tablet, portrait and landscape, OS font scale at its largest, Bengali cards, reduced motion on, TalkBack reading a card and a diagram. (~25 min)
9. `pnpm lint && pnpm typecheck && pnpm --filter mobile test`; commit; update the tracker. (~10 min)

## Acceptance Criteria

- [ ] The intro step shows the mascot and the localised `introScript`, plays `introAudioUrl` on mount only when the child's read-aloud setting is on, offers a speaker whenever a recording exists, and advances on one large button.
- [ ] The Explain step shows one card at a time; swipe and buttons both page; the step completes only from "next" on the last card.
- [ ] Every `DiagramSpec` kind renders on `react-native-svg` from the shared layout functions, matches the web rendering of the same seeded lesson, and carries a screen-reader label.
- [ ] Card narration plays on demand (automatically only with read-aloud on), stops on card change, and highlights words where timings exist; no synthesised timings.
- [ ] Card text, key terms, diagram labels and narration resolve from `Lesson.explainer`'s `Localized` fields with `pickLocale`, falling back to English.
- [ ] A lesson with no explainer cards shows the "done" nudge; a failed card image leaves the text readable.
- [ ] No orientation lock; cards reflow in both orientations and on a tablet.
- [ ] The mascot and card animations are skipped (not shortened) under reduced motion.
- [ ] Up to 8 activity-step images and the remaining card images are prefetched once, and the activity step appears without a visible image pop.
- [ ] No `expo-video` dependency and no third-party tracking SDK.
- [ ] Kid body text ≥18px and controls ≥48px (spec 43 tokens); TalkBack and VoiceOver read every card, key term and control.
- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm --filter mobile test` pass; the lifted layout and timing helpers keep their Vitest tests green.

## Out of Scope

- The activity, quiz and reward steps — M16, M19, M21.
- Offline caching of cards beyond the prefetch above — out of scope for the plan (§3.2).
- Authoring or generating cards, diagrams, illustrations or narration — the web admin CMS and the AI pipeline (specs 44 and 46) own that; the app runs no AI (FR-AI-16).
- New diagram kinds. A kind the app does not know renders nothing until a release adds it; adding one is a spec 44-style change to the shared type first.
- Lesson video in any form. Removed from the product on 2026-12-16.
