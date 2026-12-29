# M14 — Audio Layer & Narration

> **Estimated effort:** 3–4 hours
> **Depends on:** M13, web 43 (per-child read-aloud preference)
> **Requirement IDs:** FR-PROF-08, FR-QUIZ-05, FR-I18N-05, NFR-A11Y-01, NFR-A11Y-04, NFR-PERF-02
> **Status tracking:** update `M00-progress-tracker.md` when starting/finishing

## Goal

Give the app a voice. One audio layer owning three jobs: **narration** (the localised voice that reads any text aloud on demand — and on its own for a child whose read-aloud setting is on), **UI sounds** (tap, page turn), and **feedback sounds** (correct, try again). Built on `expo-audio`, with a mute control, sensible interruption behaviour when another app's audio starts, and a read-aloud hook every screen from M10 onwards can adopt.

## Context & Current State

- **Read first, hear on demand** (2026-12-16 retarget to Class 1–5, ages 6–10; NFR-A11Y-01, FR-PROF-08). Kid text is primary; any instruction, card, question or story page can be read aloud from a speaker button. Each child carries a **read-aloud** preference (spec 43): on by default for Class 1–2, off for Class 3–5, changeable by the parent. With it **on**, a screen's or step's narration plays on arrival, as every screen did when the audience was 3–6; with it **off**, nothing plays until the child taps the speaker. The preference comes from M10's `useActiveChild().child`; this file never stores its own copy. This replaces design.md §10's old rule that kid copy "always pairs with a voice-over" — spec 43 revises design.md.
- FR-QUIZ-05: question audio is expected for Class 1–2 content and optional for Class 3–5. A missing clip is a normal content state: the speaker is hidden, the text still renders.
- FR-I18N-05: audio is per-language, in two shapes:
  - **Payload-embedded** `LocalizedAudioSchema` (`packages/types/src/primitives.ts`) = `{ en: AudioAssetRef, bn: AudioAssetRef }` — both locales required, each `{ kind: "audio", url, alt? }`. Used by activity `instructionAudio`, quiz `promptAudio` and quiz option `audio`.
  - **Server-resolved strings** — `LessonDetail.introAudioUrl`, story `pages[].narrationUrl`, `moralAudioUrl`, `titleAudioUrl`: the server has already picked the child's locale and fallen back to English (flagged in `LessonAssetFallbacksSchema` for the lesson). The client plays them as given.
  `NarrationTimingsSchema` / `NarrationSpanSchema` carry word-level sync for story pages (M23) and, after spec 44, explainer-card narration (M15).
- Web precedent: `apps/web/shared/components/AudioProvider.tsx` is the single owner (`play(url, { interrupt, onFinished })` resolving `"ended" | "unplayed"`, `stop`, `muted`, persisted in `localStorage` under `kidlearn_audio_muted`) — deliberately **single-voice**, so a feedback clip interrupts narration. `apps/web/shared/hooks/use-screen-narration.ts` plays `/audio/ui/{key}.{locale}.mp3` once per screen (keys `selectProfile`, `home`, `subject`, `stories`), and `apps/web/shared/components/kid/feedback-audio.ts` picks one of three cheers / per-locale retries at random. The browser needs a user gesture before audio; native does not, which simplifies the native version.
- `apps/web/public/audio/feedback/` (`cheer-{1,2,3}`, `coin-1`, `unlock-1`, and per-locale `celebration`, `oops`, `locked`, `streak`, `retry-{1,2,3}`) and `audio/ui/` (`{selectProfile,home,subject}.{en,bn}.mp3`) are **all one-second-of-silence placeholders** awaiting the voice pipeline (web file 36 — see each folder's README); `stories.{en,bn}.mp3` does not exist yet although the web hook requests it. Mobile bundles the same files and swaps them in when real clips land — short sounds must **not** be streamed from Cloudinary on every tap.
- Narration for lesson and story content comes from the content payload (Cloudinary URLs). UI and feedback sounds ship **in the app bundle** so they are instant and work offline.
- `expo-av` is deprecated; `expo-audio` is the current API. Do not start on `expo-av`.
- M03 gives the active locale; M13 gives the step shell whose steps will request narration.
- NFR-PERF-02 cares about media weight; bundled sounds must stay small (a few tens of KB each), and narration is streamed, not preloaded wholesale.

## Detailed Requirements

1. **`lib/audio.ts` — one owner.** Exports `playNarration(source)`, `stopNarration()`, `playSfx(name)`, `setMuted(muted)`, `isMuted()`. No component creates its own player. This matters on native: two `expo-audio` players fighting over the same output produce overlapping voices, and a child cannot tell which one to follow.
2. **Two players, deliberately.** One long-form player for narration (interruptible, one at a time — a new narration stops the previous), and one short-sound player pool for SFX (overlap is fine and desirable: a tap sound must not cut off "well done"). Keep the split inside `lib/audio.ts`. This diverges from web's single-voice `AudioProvider` on purpose — native players are cheap and overlap is no longer a browser autoplay risk; note it in a comment. `playNarration` resolves `"ended" | "unplayed"` like web's `play`, because the story reader (M23) only auto-turns a page after a clip was actually heard.
3. **Bundled SFX.** `assets/audio/ui/*` and `assets/audio/feedback/*`, ported from `apps/web/public/audio/` (transcode the `.mp3` files only if size or latency demands it), addressed by a typed name derived from the web filenames (feedback: `cheer` (random of three), `coin`, `unlock`, plus the per-locale `celebration`, `oops`, `locked`, `streak`, `retry` (random of three); there is no web `tap` or `pageTurn` asset, so add those as new files if wanted), preloaded once at app start. Add the missing `stories` UI prompt as a silent placeholder so the library screen does not request a file that is not there. A typo in a sound name must be a type error, not silence.
4. **Localised narration resolution.** `lib/narration.ts` exporting `resolveNarration(audio: LocalizedAudio | undefined, locale: Locale): string | undefined` for the payload-embedded shape — `audio[locale].url`, falling back to `audio.en.url`, and `undefined` when neither exists (the schema requires both; the guard is for a lenient read of an older payload). Server-resolved URLs (`introAudioUrl`, `narrationUrl`) are already resolved and only need the `null` check. A missing narration degrades to "no voice-over", never to a crash.
5. **`useScreenNarration(key | source)`** — when the active child's read-aloud is **on**, plays a screen's narration once when it mounts and the screen is focused; when it is **off**, plays nothing on its own. Either way it stops on blur or unmount and returns `{ play, isPlaying, hasAudio }` for the screen's speaker button. Uses `useFocusEffect` from expo-router, because a screen pushed on top must silence the one beneath it. Respects mute. Never replays on re-render — the web hook's semantics, ported, plus the read-aloud gate.
5a. **`useReadAloud()`** — returns the active child's read-aloud preference (from M10), `false` when no child is active (the parent surface never auto-plays). Every step and screen that auto-plays narration asks this hook; none reads the profile directly.
6. **Mute control.** Persisted in AsyncStorage (a preference, not a secret) under `kidlearn.muted`, exposed through a small provider so both the student surface's mute button and the parent settings screen read the same value. Muting silences narration and SFX, including narration the child asks for — a parent muting the room means silence. Mute and read-aloud are different settings: read-aloud decides whether narration starts on its own, mute whether anything is heard at all.
7. **Interruption and focus.** Configure the audio session so: narration pauses when another app takes the audio session; the app respects the device silent switch for SFX but **not** for narration explicitly triggered by a tap (a muted phone is common, and a child who pressed the speaker expects to hear it — so honour the app's own mute, and document the choice — note that `expo-audio`'s `playsInSilentMode` is a session-wide `setAudioModeAsync` setting, not per player, so a split policy has to switch the mode around narration rather than configure the two players differently); and audio stops when the app backgrounds (`AppState`), because a phone in a pocket must not keep talking.
8. **Step narration in the player.** Each step plays its own narration through this module, as on web (`IntroStep` plays `introAudioUrl`, `ExplainStep` each card's narration, `ActivityEngine` the `instructionAudio`, `QuizEngine` each `promptAudio`) — on arrival only when `useReadAloud()` is true, otherwise from the speaker; `StepShell` (M13) stays a frame. The player's only audio duty is to `stopNarration()` when it unmounts, so leaving mid-sentence does not keep talking over the subject screen (web's `LessonPlayer` does the same).
9. **Read-aloud affordance.** Every kid screen or step with narration gets M05's `ReadAloudButton` (≥48px, thumb zone) that plays or replays the current narration, hidden when there is no clip. This is the primary way a Class 3–5 child hears anything, so it is never tucked away; a child who missed a clip must not have to leave and re-enter the screen.
10. **No autoplay of anything loud on first launch.** The very first narration plays after the child's first tap (the profile picker's tile), not on app open — a phone that starts talking on the home screen while a parent is in a meeting is a one-star review.
11. **Tests** (`lib/audio.test.ts`, `lib/narration.test.ts`, `lib/use-screen-narration.test.tsx`) with `expo-audio` mocked: a new narration stops the previous one; SFX overlap narration; mute silences both and persists; `resolveNarration` returns the locale URL, falls back to `en`, and returns `undefined` when absent; `useScreenNarration` plays once on focus with read-aloud on, plays nothing with it off until `play()` is called, does not replay on re-render, and stops on blur; `useReadAloud` is `false` with no active child; backgrounding stops narration.

## Technical Approach & Suggestions

```
apps/mobile/lib/audio.ts                       # the single audio owner
apps/mobile/lib/audio.test.ts
apps/mobile/lib/narration.ts                   # locale resolution
apps/mobile/lib/narration.test.ts
apps/mobile/lib/use-screen-narration.ts
apps/mobile/lib/use-screen-narration.test.tsx
apps/mobile/lib/mute.tsx                       # provider + persisted preference
apps/mobile/lib/use-read-aloud.ts
apps/mobile/assets/audio/ui/*                  # ported from apps/web/public/audio/ui
apps/mobile/assets/audio/feedback/*            # ported from apps/web/public/audio/feedback
```

Locale resolution, defensive because content is authored by a pipeline:

```ts
// apps/mobile/lib/narration.ts
import type { Locale, LocalizedAudio } from "@kidlearn/types";

/**
 * English is the fallback, as it is server-side for intro and story narration;
 * a missing clip in both degrades to silence, because the icon and the demo
 * still carry the meaning.
 */
export function resolveNarration(audio: LocalizedAudio | undefined, locale: Locale): string | undefined {
  return audio?.[locale]?.url ?? audio?.en?.url;
}
```

The single-owner shape, with the two-player split visible:

```ts
// apps/mobile/lib/audio.ts
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";

const SFX = {
  cheer: [
    require("../assets/audio/feedback/cheer-1.mp3"),
    require("../assets/audio/feedback/cheer-2.mp3"),
    require("../assets/audio/feedback/cheer-3.mp3"),
  ],
  coin: [require("../assets/audio/feedback/coin-1.mp3")],
  unlock: [require("../assets/audio/feedback/unlock-1.mp3")],
} as const;   // per-locale clips (retry, oops, streak, …) keyed by locale alongside

export type SfxName = keyof typeof SFX;

// One narration voice at a time: two overlapping voices are unusable for a
// young child, who cannot choose which to follow.
let narrationPlayer: ReturnType<typeof createAudioPlayer> | undefined;

export async function playNarration(uri: string): Promise<void> {
  if (muted) return;
  narrationPlayer?.remove();
  narrationPlayer = createAudioPlayer({ uri });
  narrationPlayer.play();
}

export function playSfx(name: SfxName): void {
  if (muted) return;
  // Short sounds may overlap narration on purpose — a tap must not cut off praise.
  const variants = SFX[name];
  const player = createAudioPlayer(variants[Math.floor(Math.random() * variants.length)]);
  player.play();
}
```

Stop on background, in one place rather than per screen:

```ts
AppState.addEventListener("change", (next) => {
  if (next !== "active") void stopNarration();
});
```

The focus-aware hook — the detail that stops a pushed screen and the screen beneath it talking over each other:

```ts
export function useScreenNarration(source: string | undefined) {
  const readAloud = useReadAloud();
  useFocusEffect(
    useCallback(() => {
      if (source && readAloud) void playNarration(source);
      return () => void stopNarration();
    }, [source, readAloud]),
  );
  return { play: () => source && playNarration(source), hasAudio: source !== undefined };
}
```

Convert the web's audio assets rather than re-sourcing them: they are already tuned and the two clients must sound identical. Check the format `expo-audio` handles best on both platforms (m4a/AAC is the safe pick) and keep each file under ~50KB.

## Step-by-Step Plan

1. Install `expo-audio`; port the UI and feedback sounds from `apps/web/public/audio/` into `assets/audio/`, converting format if needed and checking file sizes. (~30 min)
2. Write `lib/narration.ts` + tests (exact locale, `en` fallback, absent). (~20 min)
3. Write the failing `lib/audio.ts` tests (single narration, overlapping SFX, mute, background stop), then implement the module with the two-player split. (~50 min)
4. Build `lib/mute.tsx` (provider + AsyncStorage persistence) and wire the mute control into the student surface and parent settings. (~25 min)
5. Write `useReadAloud` and `useScreenNarration` + their tests (auto-plays once on focus only with read-aloud on, silent on re-render, stops on blur, `play()` works with it off). (~35 min)
6. Wire M05's `ReadAloudButton` (≥48px, thumb zone) into the profile picker and home screen; wire their narration keys from M10/M11. (~25 min)
7. Add the player's stop-on-unmount (M13) and confirm leaving mid-narration silences it. (~15 min)
8. Configure the audio session: ducking, silent-switch policy (document the choice in a comment), and background stop. Verify on a **physical device** with the ringer off and with another app playing music. (~35 min)
9. Device pass with a Class 1 child (read-aloud on) and a Class 4 child (off): no autoplay on launch; auto-play only for the first; the speaker works for both; narration stops when a screen is pushed; mute persists across restart; SFX are instant with no perceptible delay on a low-end Android. (~25 min)
10. `pnpm lint && pnpm typecheck && pnpm --filter mobile test`; commit; update the tracker. (~15 min)

## Acceptance Criteria

- [ ] `lib/audio.ts` is the only module that creates an audio player; no component instantiates one.
- [ ] Starting a new narration stops the previous one; SFX may overlap narration.
- [ ] UI and feedback sounds are bundled, play with no perceptible delay on a low-end Android device, and work with the network off.
- [ ] Payload narration resolves to the active locale, falls back to English, and degrades to silence when neither exists — never to a crash; server-resolved URLs are played as given.
- [ ] Mute silences narration and SFX, persists across app restarts, and is reachable from both the student surface and parent settings.
- [ ] Audio stops when the app is backgrounded, and yields appropriately when another app takes the session.
- [ ] Narration starts on its own only when the active child's read-aloud preference is on; with it off, nothing plays until the speaker is tapped. The preference is read from the active child, never stored here.
- [ ] Nothing plays automatically on app launch; the first sound follows the child's first tap.
- [ ] Every narrated kid screen has a ≥48px read-aloud button in the thumb zone, hidden when there is no clip.
- [ ] The silent-switch policy is implemented and its rationale documented in a comment.
- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm --filter mobile test` pass.

## Out of Scope

- Word-level narration highlighting — built in M15 for explainer cards and reused by the story reader in M23 (both consume `NarrationTimingsSchema`; this file only plays the audio).
- Changing the read-aloud preference — the parent sets it on the child profile (M09); there is no child-side toggle beyond tapping the speaker.
- Text-to-speech generation, on device or live. Narration is pre-generated, human-approved content (the web-only AI pipeline; FR-AI-16 forbids anything generated while a child plays); the client only plays URLs.
- Downloading narration for offline use — out of scope for the plan (§3.2).
- Background audio playback. A learning app that keeps talking with the screen off is a support ticket, not a feature.
