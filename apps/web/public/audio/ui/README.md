# UI narration placeholders

A student screen speaks its prompt on arrival when the child's read-aloud is on — see
`apps/web/shared/hooks/use-screen-narration.ts`, which resolves `{key}.{locale}.mp3` from
this directory. Its test fails if a key has no file.

The files here are **one second of silence**, not recordings. They exist so the
screens are wired to the right filenames now and so a child's device is not
issuing a 404 on every navigation in the meantime.

Replacing one is a data change: drop in a real clip under the same name.

| Key | Screen | English line to record |
| --- | --- | --- |
| `selectProfile` | `/select-profile` | "Who's learning today?" |
| `home` | `/home` | "Pick a subject!" |
| `subject` | `/subject/[subjectId]` | "Pick something to play!" |
| `stories` | `/stories` | "Pick a story!" |
| `exitConfirm` | leaving a lesson | "Leave the lesson? We saved your place." |

Each key needs one file per locale (`en`, `bn`).
