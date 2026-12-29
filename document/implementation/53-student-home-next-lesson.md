# 53 — A Home Page That Says What to Do Next

> **Status:** design approved 2026-12-29.
> **Requirement IDs:** FR-WORLD-05, FR-GAM-06, NFR-A11Y-01.

## Why

`/home` looked friendly but did not guide a child. Reaching a lesson took three choices, a world with no lessons
for the child's class looked playable, and progress was not shown.

**Non-goals:** locking worlds, new database columns, changing the Stories page.

## Approaches

| | Trade-off | |
| --- | --- | --- |
| **A. The server adds counts and the next lesson to the worlds list** | One request, no migration | **Chosen by the owner** |
| B. The browser works it out from each world's lessons | No API change, but one more request per world | Rejected |

## What changes

- `GET /api/content/worlds` adds `lessonsTotal` and `lessonsDone` to each world, plus `nextLesson` and `hasStories`.
  Counts use `visibleLessonWhere`, so they match what the world page lists.
- **Next lesson:** the first unfinished lesson of the world the child played last, then of the other worlds in
  screen order. When everything is finished, it is the lesson played longest ago, offered as a replay. Going by
  the completion date would offer the same one for ever, since a replay does not change it.
- **Header:** the child's picture, greeting, rewards and sound; one row from 1024px, and below that the rewards and
  sound take a second row so a long name keeps its width. The picture opens the profile picker.
- **World card:** shows "2 of 5 done". A finished world gets the green edge and tick a finished lesson has.
- **Coming soon:** a world with no lessons for the class, and Story Time with no stories, are drawn quietly and are
  not buttons. They open once something is published. When no world has a lesson for the
  class, "New worlds are coming soon!" replaces "Pick a world!".
- **Story Time** moves below the worlds, so the next lesson and the worlds come first.
- Against an API that sends none of this, every world and Story Time open as before, with no next-lesson card.
