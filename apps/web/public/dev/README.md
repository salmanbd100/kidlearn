# Local development media

Placeholder assets for the seeded lessons and stories. **Not committed and not
deployed** — everything in this directory except this README is gitignored,
because real media arrives by admin upload (file 33) and the AI pipeline
(file 36), not from the repository.

## Regenerating

```bash
brew install lame                      # once — the only thing not already on macOS
bash apps/web/scripts/generate-dev-media.sh
```

The script writes every file the seed references, so `pnpm --filter @kidlearn/db
db:seed` followed by the command above leaves no broken url anywhere in the
student journey. It needs macOS (`say` for speech, `qlmanage` + `sips` for
rasterising SVG) and `lame` to encode the narration as real `.mp3`.

Without these files the players exercise their missing-asset paths — the
silent-but-walkable intro, a story page
with no voice. Those are correct code paths, but they are not the ones you want
to look at when checking whether the player works.

Every url here is a relative path on purpose. A remote origin would have to be
listed in `MEDIA_ASSET_HOSTS` before `next/image` would load it, and an
unconfigured host is a **thrown error**, not a broken image.

## What the script produces

| File | Used by |
|---|---|
| `mascot-jungle-monkey.png` | Bangla, English and Bangladesh & Global Studies character (lesson intro and reward) |
| `mascot-ocean-dolphin.png` | Mathematics character |
| `mascot-space-rocket.png` | Primary Science character |
| `letter-a-intro.en.mp3` | `letter-a-sounds` intro narration |
| `{trace-letter-a,meet-the-dolphin,count-the-fish}-intro.{en,bn}.mp3` | intro narration |
| `story-sharing-monkey.png` | story cover in the library grid |
| `story-sharing-monkey.p{1..5}.png` | its five page illustrations |
| `story-sharing-monkey.title.{en,bn}.mp3` | cover tapped once — title read aloud |
| `story-sharing-monkey.{1..5}.{en,bn}.mp3` | page narration, every page, both locales |
| `story-sharing-monkey.moral.{en,bn}.mp3` | the finish screen's moral |
| `story-dot-counts-the-fish.png` | second story cover |
| `story-dot-counts-the-fish.p{1..5}.png` | its five page illustrations |
| `story-dot-counts-the-fish.{title,1,moral}.en.mp3` | English only — see below |

Lessons have no video (spec 44). If an older checkout left `letter-a.{en,bn}.mp4`
or the four `*.en.jpg` posters here, nothing references them any more — delete
them.

## The gaps are deliberate

Two fallbacks are worth keeping exercised, so the script does **not** fill them:

- **No Bangla intro narration on `letter-a-sounds`.** A `bn` child there hears
  the English voice — the `assetFallbacks` flag the player reports (FR-I18N-01).
- **One explainer card narrated, in English only.** `letter-a-sounds` and
  `letter-a-practice` open on a card whose English clip is on the silent
  `cdn.kidlearn.test` (see below); in Bangla its speaker is hidden.
- **`dot-counts-the-fish` has narration on page 1 only**, no Bangla title audio
  and no Bangla moral. A `bn` child reads Bangla text while hearing the English
  recording (FR-STORY-05), and pages 2–5 are silent — the state the reader has to
  work without.

## What the script cannot fix

Activity, quiz and explainer-card images live *inside* the JSONB payload, where
`ImageAssetRefSchema` requires an `https://` url — a relative `/dev/` path does
not parse. Those point at `placehold.co`, allowed by default outside production
in `apps/web/next.config.ts`. Payload **audio** (an activity's `instructionAudio`,
a question's `promptAudio`, a card's narration) has the same constraint and no free public host, so
it stays on the unresolvable `cdn.kidlearn.test` and is silent until a real CDN
is configured. Every other voice in the journey is local and works.
