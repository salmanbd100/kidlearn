---
name: plan-content
description: Use when a textbook, or a class and subject without a book, has no content plan yet, or when an existing plan must be changed — before any chapter brief or lesson. Trigger on "make a plan for this book", "plan the Class 2 English book", "same as the Class 1 Bangla plan", a textbook PDF given with no plan for it, "add a book", "split this chapter", "change the plan", or when the status command does not list the book. To make the briefs and lessons of a planned book, use create-content.
---

# Plan a book

Every book gets the same folder, the same `plan.md` and the same progress page, so the owner always knows where to look and the
status command can always read it. **You make the plan only: no brief, no lesson, no topic in the database.**

```
content-doc/class-1-bangla/        class-<1-5>-<subject>
  plan.md                          the map, from template.md
  PROGRESS.md                      made by the status command, never by hand
  class-1-bangla-2026.pdf          each edition of the book
```

`document/content-plan.md` holds the rules for every book and the order of the books. Never put a book's own lessons there.

## Steps

1. **Look first.** Run `node .claude/skills/create-content/status.mjs`. If the book is listed it has a plan: change that one.
   Read `document/content-plan.md` down to "Order of work": its decisions hold for every book.
2. **Make the folder** in the main checkout and copy every edition of the book into it. Git ignores the PDFs: they are copyrighted and the repository is public. If the
   owner gave one edition and another exists, plan from the one you have and ask for the other under "To decide".
3. **Read every page,** in each edition, by looking at it: these PDFs have no useful text layer, so use Read with
   page ranges, 20 pages at most at a time. Find the page offset. Note what
   each page teaches, what is wrong or unsuitable, and where editions differ. Never plan from the contents page or from memory.
4. **Write `plan.md`** by filling in [`template.md`](template.md). Keep every section and its order; where one is
   empty, write "Nothing now." in place of its table. The newest `content-doc/*/plan.md` is a full example.
5. **Check it** and fix all it lists:

   ```bash
   node .claude/skills/plan-content/check-plan.mjs content-doc/<class>-<subject>/plan.md
   ```

   It finds pages no lesson covers, slugs used twice, rows the status command cannot read, and wrong totals. It cannot judge the
   teaching: reread the map as a teacher would.
6. **Make the progress page:** `node .claude/skills/create-content/status.mjs --save`.
7. **Update "Order of work"** in `document/content-plan.md`: its rows are phases, so find the one that names this class and subject (split
   it if it names two) and add the folder's path and the totals.
8. **Hand over and stop.** Show the topics with their lesson counts, the "To decide" questions each with your recommendation. Ask for the owner's yes.

**When the owner says yes:** set the status line to `approved <date>`, move each answer from "To decide" to "Decisions already made",
and run steps 5 and 6 again. Then `create-content` takes over with the first chapter's brief.

## The map

- **A topic is a book chapter.** Where chapters are only a page or two, group neighbours, in the book's order.
- **One new idea in a lesson.** Where the book gives many small things at once, such as letters or
  numerals, three new ones at most.
- **Every page belongs to a lesson.** A page that teaches nothing new joins its neighbour's lesson, and lessons may share
  a page. Covers, contents and forewords do not count.
- **A Bangla or English book is planned in one language.** Its lessons have no translation (`create-content`'s `SKILL.md`, "Bangla and English
  books: one language"). A topic has one name, in the book's language, for both name boxes in the admin panel. In a Bangla plan
  the English names of topics and lessons are only labels for the owner. Say in "The shape of a lesson" how a
  child who cannot read yet will follow it without their other language.
- **Puzzle Time after every two or three chapters,** and after about ten lessons at most, last in its topic, using only what was taught before it.
- **Slugs:** topics `c1-bangla-03-vowels` (class, subject, two-digit chapter, name); lessons `c1-bn-…`, with the same two
  or three letters for the subject in every class (`bn` Bangla, `en` English, `ma` maths, `sc` science, `bgs`, `gk`); puzzles `c1-bangla-puzzle-2`. Never change a slug once its lesson exists.
- **No book?** Say so on the "Book" line, build the map from three to five things the child will know, from home and Bangladesh outwards.
  Check each fact in two reliable sources, and leave out facts that change often. Write
  `—` in every pages cell and after "Pages to cover:". Put what each lesson teaches in `lessons.md` beside the plan, as in `content-doc/class-1-general-knowledge/`.
- **Stories** are planned in `class-<1-5>-stories/`, with slugs `c1-st-…`. A "topic" there is only a shelf, never made in the admin panel, and
  `stories.md` beside the plan says what happens in each, so a story needs no brief.

## Look for these in every book

Put what you find in "Where to improve on the book", and anything only the owner can settle in "To decide".

| Look for | Because |
| --- | --- |
| Poems, songs and stories by a named writer | We may have no right to print them. Say "probably" unless you have checked |
| Anything frightening, religious or political | The child's pages have none |
| A page that asks for a child's name, family or address | We never collect it |
| Skills the app cannot teach: sound, handwriting, speaking | The owner must know before the lessons are made |
| The same skill in another planned book | One of them should do something new |
| A published lesson that will be repeated | Look in the admin panel under that class and subject: the status command shows planned lessons only. The owner takes the old one back to draft |

## Changing a plan

Edit `plan.md`, then steps 5 and 6. Adding, splitting or moving lessons is free until they exist; for one that exists, ask first.
A change to the shape of every plan is a change to `template.md`, `check-plan.mjs`, `status.mjs` and each `plan.md` together.
