# Lessons from a textbook

The owner gives a book, usually in an English and a Bangla edition, and says "create the content". A book takes many
sessions, so **find out what is done before you make anything**. Never ask the owner where they stopped; the command knows.

## 1. Find where we are

```bash
node .claude/skills/create-content/status.mjs
```

It compares every `content-doc/<book>/plan.md` with the local database and prints
each book's next lesson, whether its chapter has a brief, and whether its topic exists. Then read "Decisions already made" in
[`document/content-plan.md`](../../../document/content-plan.md), which holds for every book, and the whole `plan.md` of the book you are making.

| What it shows | Do this |
| --- | --- |
| The book is not listed | Use the [`plan-content`](../plan-content/SKILL.md) skill. Get the owner's yes to the map first |
| Its plan is waiting for approval | Ask for the owner's yes. Write no brief and no lesson |
| Next lesson has no brief | Write the chapter brief (step 2) and stop for approval |
| Its brief is waiting for approval | Ask for the owner's yes. Make none of its lessons |
| Its brief is approved | Make the lesson (steps 3–6) |
| Topic is missing | Once the brief is approved, create it yourself: [`SKILL.md`](SKILL.md), "Create a topic" |
| File only | It was written but not loaded. Check it again, then load it |
| Lessons still in draft | Finished work waiting for the owner. Mention them once; do not remake or replace them |

Tell the owner in two or three lines: what is done, what is next, and how much you will make now. Then start. Unless they
name an amount, make one chapter's remaining lessons, and finish each lesson completely before starting the next, so a
session that stops early leaves nothing half made.

`content/drafts/` is not in git, so work in the main checkout: a worktree has neither the briefs nor the drawing kit.

`content-doc/` is in git, except its PDFs: they are copyrighted and the repository is public, so never commit one. When a book is finished delete only its PDFs; the rest is still needed. Each book has a folder there, such as
`content-doc/class-1-bangla/`, with its `plan.md`, its PDFs, the sheets of new drawings, and `PROGRESS.md` for the owner. Never edit a progress page: run the command again with
`--save` after loading a lesson or getting a yes to a brief.

**A Bangla or English book is made in its own language only.** Wherever this page says both languages, read [`SKILL.md`](SKILL.md), "Bangla and English books: one language".

## 2. The chapter brief

One file, `content/drafts/brief-<class>-<subject>-ch<NN>-<NN>.md`, for example `brief-c1-math-ch01-02.md`. The command finds it by that
name. Read the chapter's pages in **both** editions; the PDFs may have no text layer, so render the pages and look at them.
If you no longer have the book, ask for it: never write from memory. If you cannot read something, say so.

Copy the shape of `brief-c1-math-ch03.md`. Its status line says `waiting for approval`; when the owner says yes, change it to
`approved <year-month-day>`.

| Part | What it holds |
| --- | --- |
| Top | The chapter's job in the story, where it leads, what the owner must decide |
| Words | The key terms exactly as each edition prints them, and the one we use |
| Changes | What we change from the book, page by page, and why |
| Each lesson | One idea, what it builds on, where it comes back, a mission, 3–4 cards in both languages (one, for a Bangla or English book), the activity |
| **Picture plan** | For every card and choice, what the picture shows and what it teaches that the words do not |
| Quiz | Every question with choices and answer, and the real mistake behind each wrong choice |
| End | New drawings against the kit, the size a child sees, and the lines you are unsure of |

## 3. The pictures

The book shows **what** to teach. Never trace, crop or copy its pictures, sentences or characters: its rights are reserved.

`content/drafts/pictures/` holds the drawing kit, so the same mango looks the same in every lesson and counts are exact.

- `kit.py`: the characters (Moni, Tutu, Bholu, Kuti and others), trees, books. `things.py`: food, animals, everyday things,
  and `group(mango, 7)`. **Look there before drawing anything.**
- `number_models.py`: the number pictures of Class 1 (egg tray, two parts, bead string, blocks, bundle of ten). Use these before
  inventing a new way to show a number. "The eight number pictures" in `content-doc/class-1-maths/plan.md` says what each one makes clear.
- Add a missing object to `things.py` in the same style. Show the owner new objects on **one** sheet and wait for their
  yes; objects already in the kit are approved.
- One script per lesson, like `more_less.py`, writing to its own folder. In that folder: `python3 more_less.py`, then
  `node render.mjs <folder for the contact sheet> c1-more-less`.
- Look at every picture large, and again at the size the child sees it: about 130px for a quiz option, **40px for a
  drag item**.

## 4. The lesson

Once the brief is approved and its new drawings are in the kit, start one `lesson-writer` for each lesson, and `challenge-maker` for
the Puzzle Time lesson. Several can run at once, never two on one file. Give each the slug, the brief, the books and what its
neighbours use. Then review each result yourself. All the agents, and when to use each, are in [`requests.md`](requests.md).

**Copy the approved model:** `content/drafts/c1-more-and-less.json`. Follow its length, tone, structure and kinds of question.

- **Hello:** a small mission in `introScript`, with the characters. Never "Today we will learn".
- **Cards:** one step each, building to a surprise ("Do not be tricked!").
- **Activity:** the idea done by hand. It cannot be failed.
- **Quiz** (`SKILL.md`, "How many questions"; 10 for Class 1): easy (as the card showed it), medium (a new situation), hard (competition thinking that uses
  only what was taught). Every question tests this lesson's idea, never reading or luck. **Challenging and funny:** at least half have
  a small funny situation, and the joke never hides the maths.

What the first lesson taught us:

- **Read each line against its picture.** "One plate for each mango. One mango is left" contradicts itself.
- **Pick objects that cannot be confused.** Our cup has a saucer, so "more cups than plates" had two answers.
- **"Less" is for things you do not count:** water, rice. For things you count, ask for "more" or "the same".
- **The right answer must not stand out** by being fullest, biggest or always in one place.
- A quiz question can show one emoji large, but not a drawn picture; only its answers can. For a drawn one, ask "Which
  picture shows…?" A sum told as a story shows its groups the same way (`🐦🐦 + 🐦🐦🐦`). How to write them: `SKILL.md`,
  "A question about a thing shows that thing, large" and "A sum told as a story shows its groups".
- **No card without its picture.** One bare "Carrom board" beside a door and an egg reached children. The rule is in
  `SKILL.md`: every card in a set has a picture, or none has.
- **A card that shows things is a list, not a sentence.** "A: 🍎 Apple. B: ⚽ Ball." was once drawn at the size of a
  letter; the app now makes each a big tile, but only in the forms in `SKILL.md`, "A lesson card that shows things".
- Use the book's own spelling in Bangla: বড়ো, ভারি.

## 5. Load and play

Writers may work at the same time, but load a topic's lessons **one after another, in the plan's order**, because a new lesson goes
last. Play in a **front** browser tab: animations stop in a background one.

Load it (`SKILL.md` step 5), then open the printed preview link in the browser and play the **whole** lesson in English and in
Bangla (`&lang=bn`), with one wrong answer on purpose. A Bangla or English book's lesson is played in full once, then opened in the other screen language to see that it reads the same. The checks cannot see a cropped picture or a sentence that makes no
sense; playing does. The preview shows all the questions, a child gets five. It needs the owner's admin sign-in: if it is
missing, ask them to sign in.

Fix what you find and reload with `--replace`, but only a draft you made in this conversation.

## 6. Hand over

- The English and Bangla preview links (one link for a Bangla or English book), and every question with its answer.
- What to check by eye: phone size, and the Bangla lines you are least sure of.
- That it is a draft and nothing is published.
- What comes next, from running the command again.

When the owner decides something that holds for later lessons, add it to "Decisions already made" in the plan. When they
correct a lesson, add what it teaches to the list in step 4, so the next session does not repeat it.
