# Activity and reward feedback sounds

Every activity answers a child with a sound (FR-ACT-05) — see
`apps/web/features/activities/use-activity-feedback.ts`, which resolves most of
the filenames below. The two reward clips are resolved in
`apps/web/features/lesson/steps/RewardStep.tsx` (FR-LSN-05).

The files here are **wordless sounds drawn by
`apps/web/scripts/generate-sound-effects.py`** — original notes, nothing to license. Change a
sound there and run the script; do not edit an mp3 by hand.

The per-locale files are wordless too for now, the same in `en` and `bn`. Once a native speaker
has recorded the lines below, drop each one in under the same name and take it out of the script,
so the next run does not overwrite it.

Short effects that play *over* narration (taps, page turns, stars) live in `../sfx` and go through
`shared/components/SoundEffects.tsx`.

| File | Played when | What to record |
| --- | --- | --- |
| `cheer-{1,2,3}.mp3` | a correct drop | a short wordless cheer — chime, sparkle, small crowd |
| `retry-{en,bn}-{1,2,3}.mp3` | a wrong drop | warm encouragement: "Try again!", "Nearly!" |
| `oops-{en,bn}.mp3` | an activity that cannot be rendered | "This game is having a nap — let's go on!" |
| `coin-1.mp3` | the coin count-up starts on the reward screen | a short wordless clink or chime — one sound, not a loop |
| `unlock-1.mp3` | a badge or a character is revealed | a short wordless fanfare — a rising sparkle, one sound |
| `streak-{en,bn}.mp3` | a 3- or 7-day streak milestone is reached | warm spoken praise: "You learned three days in a row!" |
| `locked-{en,bn}.mp3` | a locked character is tapped in the avatar picker | gentle invitation, never a refusal: "Keep learning to unlock this friend!" |
| `celebration-{en,bn}.mp3` | the mascot's cheer at the end of a lesson | warm spoken praise: "You finished the whole lesson!" |

Three cheers and three encouragements per locale, picked at random per attempt:
a child who hears the same line six times in a row stops hearing it.

**Nothing is spoken in the cheers, the coin clink or the unlock fanfare.** They
are shared across locales precisely because they carry no words — only the
encouragement, `oops`, streak, locked and celebration clips are per-locale, and
those must be recorded by a native speaker for `bn`, never machine-translated
from the English line.

**`locked-*.mp3` must never sound like a refusal.** A locked character is not an
error a child made; it is something to look forward to. The line invites, and the
picker plays it instead of showing a message a four-year-old cannot read.

**One clink, not one per coin.** The audio channel is single-voice by design
(`AudioProvider`), so a sound per coin would only ever interrupt itself.
