# 52 — Lesson Cards on the World Page

> **Status:** design approved 2026-12-29.
> **Requirement IDs:** FR-CURR-01, FR-WORLD-05, NFR-A11Y-01.

## Why

Every lesson on `/world/[worldId]` was a large box with the same icon. The owner wants a child to see what each
lesson is about, which ones are finished and what to play next.

**Non-goals:** locking lessons, uploaded thumbnails, new database columns.

## Approaches

| | Trade-off | |
| --- | --- | --- |
| **A. Picture taken from the lesson's explainer, sent with the lesson list** | One request, and every lesson with an illustrated card has a picture without authoring | **Chosen by the owner** |
| B. An uploaded thumbnail per lesson | Custom art, but needs a migration and a picture for each lesson | Rejected |
| C. The page fetches each lesson for its picture | No API change, but one request per card | Rejected |

## What changes

- `GET /api/content/worlds/{id}/lessons`: each lesson gains `thumbnail`, an `image`, a `diagram` or `null`. It is
  the first explainer card that shows something. A `labelled-image` is sent as its plain image.
- **Lesson card:** 160–200px wide with the picture, the title and a status row. Look and rules are in
  `design.md` "Lesson card (world screen)".
- **Finished** uses the existing `completed` flag, so a replay never removes the mark.
- **Next** is the first unfinished lesson in page order. There is none once every lesson is finished.
- **Banner:** adds "2 of 3 done", in the child's own numerals.
- Against an API that sends no `thumbnail`, the card shows the world's mascot.
