# KidLearn — Textbook Content Plan

Which textbooks to make, in which order, and the style every lesson follows. The method is in the
[`create-content` skill](../.claude/skills/create-content/textbook-lessons.md); the commands, review and push are in the
[content authoring playbook](./content-authoring-playbook.md).

**Goal:** a child enjoys studying their own textbook, meets a small challenge every day, and arrives at a competition
thinking "I know this game".

## Where are we?

```bash
node .claude/skills/create-content/status.mjs
```

It compares every book's plan with the local database and says what is published, what is a draft, what is missing and **what to
make next**. Progress is never written in this file: the database already knows it, and a second list would go stale.

The lessons are not listed here: each book has its own plan, `content-doc/<book>/plan.md`. The command reads the headings and tables under its `## Book:`. Keep their shape: a chapter heading ends with the
topic slug in backticks, and each row has the lesson slug in backticks in its second column. **Never change a slug once
its lesson exists.**

---

## Decisions already made

Do not ask the owner about these again.

| Decision | Since |
| --- | --- |
| Content is made on the owner's computer and pushed, never typed into the live admin panel | 2026-12-30 |
| One topic per book chapter, for that class only, in the book's order | 2026-12-30 |
| One new idea per lesson, even where the book pairs two | 2026-12-30 |
| Pictures come from the shared drawing kit. The first sheet of 38 objects is approved | 2026-12-30 |
| **"More and less" (`c1-more-and-less`) is the approved model** for length, tone, pictures and quiz | 2026-12-30 |
| Every quiz is challenging and funny: a child should enjoy playing while they learn. The joke never hides the maths | 2026-12-31 |
| Pictures teach and words help: every card and every picture answer is planned as a picture first | 2026-12-31 |
| A Bangla book's lessons are only in Bangla and an English book's only in English, in every class. No translation | 2027-01-01 |

---

## What makes it a game and not a test

Every lesson already has five steps: hello, cards, activity, quiz, reward. Each step gets a fixed job.

| Step | Job | Rule |
| --- | --- | --- |
| Hello | A small mission | "Tutu has two baskets. Which has more?" Never "Today we will learn…" |
| Cards (3–4) | Discover the idea | Real things, then a diagram, then numbers. At most 20 words a card |
| Activity | Do it by hand | Drag, match, trace or puzzle. No fail state |
| Quiz (5 served) | Use the idea | From a pool of 10: 3 easy, 4 medium, 3 hard |
| Reward | Praise the effort | "You kept trying!" matters more than "You are clever!" |

**The 10 questions** (Classes 1–3; Classes 4–5 have 12, four of each)

| Questions | Where they come from |
| --- | --- |
| 1–3, easy | The book's own exercise type, with new numbers and objects |
| 4–7, medium | The same idea in a new situation |
| 8–10, hard | Competition thinking, using only what the lesson taught |

The app already gives more hard questions to a child who is doing well, and more easy ones to a child who is struggling.

**Removing the fear**

- Call it **Puzzle Time / ধাঁধার আসর**, never "exam" or "test".
- No clock in Classes 1–3. An optional clock could come in Classes 4–5; the app has none today.
- A hint after a wrong answer points at the picture. It never gives the answer or scolds.
- Every puzzle lesson starts with one question every child can get.
- One question per puzzle lesson is a "silly mistake" to fix: *Moni says 5 is more than 7. Can you help her?* Finding
  someone else's mistake teaches that mistakes are normal.

---

## Competition readiness

The Math Kangaroo paper for Grades 1–2 has had 24 multiple-choice questions in 75 minutes, mostly puzzles and pictures
instead of plain sums. SASMO accepts pupils from Primary 1. I have not confirmed who runs either in Bangladesh; check
before you promise parents anything.

The book gives a strong base in numbers and has pattern and shape chapters. These skills need adding:

| Skill | Class 1 example | Fits after |
| --- | --- | --- |
| Reasoning from clues | I am more than 6 and less than 8. Who am I? | Ch 3 |
| Working backwards | Some birds sat. 2 flew off. 3 are left. How many sat? | Ch 5 |
| Finding every way | In how many ways can two friends share 5 mangoes? | Ch 3, 4 |
| Balance | 9 + 4 is the same as 8 + ? | Ch 7 |
| Seeing shapes | How many triangles are hidden here? | Ch 12 |
| Turning and folding | Which picture is the same, only turned? | Ch 12 |
| Two-rule patterns | Shape and size both change. What comes next? | Ch 13 |
| Odd one out | Three belong together. Which does not? | Ch 1, 12 |

Never copy past competition questions. Write new ones that use the same thinking.

**Growing by class**

| Class | Challenge style |
| --- | --- |
| 1 | Picture puzzles, one step |
| 2 | One or two steps, "which idea do I need?" |
| 3 | Two steps, explain why, odd and even, simple logic tables |
| 4 | Mixed-topic sets, optional clock |
| 5 | Full practice papers, optional clock, reviewing mistakes |

---

Every maths book builds on the same eight number pictures, such as the ten box and the number road, so a child who knows one can use it on a
new idea. They are in "The eight number pictures" in `content-doc/class-1-maths/plan.md`.

---

## Order of work

Phases 1 to 5 are Class 1 maths. Its plan is `content-doc/class-1-maths/plan.md`: 51 lessons and 8 Puzzle Times.

| Phase | What | Finished when |
| --- | --- | --- |
| 0. Prepare | The decisions in §1, chapter topics, the picture set | You approve one sheet of all the pictures |
| 1. Pilot | Chapters 1 and 2: 6 lessons and Puzzle Time 1 | 3–5 children have played them and you have fixed what confused them |
| 2. To ten | Chapters 3–5: 15 lessons, P2, P3 | Live on the site |
| 3. To twenty | Chapters 6–8: 9 lessons, P4 | Live |
| 4. To forty, shapes, patterns | Chapters 9–13: 10 lessons, P5, P6 | Live |
| 5. To a hundred, money | Chapters 14–18: 11 lessons, P7, P8 | Class 1 maths complete |
| 6. Class 1 Bangla | Its plan is `content-doc/class-1-bangla/plan.md`: 63 lessons and 7 Puzzle Times. Chapters 1–3 first, as its pilot | 3–5 children have played Chapters 1–3, then all of it is live |
| 6b. Class 1 English | Its plan is `content-doc/class-1-english/plan.md`: 40 lessons and 5 Puzzle Times. Chapters 1 and 2 first, as its pilot | 3–5 children have played Chapters 1 and 2, then all of it is live |
| 7. Class 1 General Knowledge | No book. Its plan is `content-doc/class-1-general-knowledge/plan.md`: 56 lessons and 6 Puzzle Times. Chapters 1 and 2 first, as its pilot | 3–5 children have played Chapters 1 and 2, then all of it is live |
| 7b. Class 1 Stories | No book. Its plan is `content-doc/class-1-stories/plan.md`: 24 stories on 6 shelves. Shelf 1 first, as its pilot | 3–5 children have read Shelf 1, then all of it is live |
| 8. Classes 2–5 | One class at a time; Science and Bangladesh studies start in Class 3 | |

Let real children play the pilot before phase 2. It is the cheapest time to change the style.

---

## Add a book

Every book has its own folder, `content-doc/<class>-<subject>/`, with its plan, its progress page and its PDFs.
The [`plan-content` skill](../.claude/skills/plan-content/SKILL.md) makes it, always in the same shape. The rules on this page hold for every book;
a book's `plan.md` adds its own decisions.

`content-doc/` is in git, except the PDFs: they are copyrighted and the repository is public. Back those up with the drafts
([playbook §7](./content-authoring-playbook.md#7-back-up-the-local-database)).

---

## App changes that would help

None has been made. The chapters are those of Class 1 maths. Each is its own piece of work, and only when the owner asks for it.

| Change | Why | When |
| --- | --- | --- |
| A picture in the quiz question | "How many?", "What comes next?" and "How many triangles?" need it. Until then only the answers can be pictures | Before Chapter 3 |
| A whole-and-two-parts diagram | Used from Chapter 3 to 10, with new numbers each time. The kit draws it, one picture at a time | Before Chapter 4 |
| `labelled-image` without its numbers | It could then be used in maths | Later |
| A hundred square | The kit's hundred lights cannot show which number a light is | Before Chapter 14 |
| A tens-and-ones block diagram | Chapters 9, 10 and 14–16 depend on it; ten-frames stop at 20 | Before Chapter 9 |
| Class 1 number range from 20 to 100 | The class rules say "up to 20"; the book goes to 100. Guidance only: it blocks nothing | Before Chapter 9 |
| A different tracing shape per language | A tracing activity holds one shape, so it cannot show 3 to one child and ৩ to another | Later; use match and drag |
