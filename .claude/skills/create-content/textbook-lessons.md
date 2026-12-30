# Lessons from a textbook

The owner gives a book, usually in an English and a Bangla edition, and says "create the content". A book takes many
sessions, so **find out what is done before you make anything**. Never ask the owner where they stopped; the command knows.

## 1. Find where we are

```bash
node .claude/skills/create-content/status.mjs
```

It compares [`document/content-plan.md`](../../../document/content-plan.md) with the local database and prints the next lesson,
whether its chapter has a brief, and whether its topic exists. Then read that plan's "Decisions already made" and the
book's section.

| What it shows | Do this |
| --- | --- |
| The book is not listed | "Add a book" in the plan. Get the owner's yes to the map first |
| Next lesson has no brief | Write the chapter brief (step 2) and stop for approval |
| Next lesson has a brief | Make the lesson (steps 3–6) |
| Topic is missing | Make everything else first, then ask the owner to create it. Give the English name, Bangla name, slug and class |
| File only | It was written but not loaded. Check it again, then load it |
| Lessons still in draft | Finished work waiting for the owner. Mention them once; do not remake or replace them |

Tell the owner in two or three lines: what is done, what is next, and how much you will make now. Then start. Unless they
name an amount, make one chapter's remaining lessons, and finish each lesson completely before starting the next, so a
session that stops early leaves nothing half made.

`content/drafts/` is not in git, so work in the main checkout: a worktree has neither the briefs nor the drawing kit.

## 2. The chapter brief

One file, `content/drafts/brief-<class>-<subject>-ch<NN>-<NN>.md`, for example `brief-c1-math-ch01-02.md`. The command finds it by that
name. Read the chapter's pages in **both** editions; the PDFs may have no text layer, so render the pages and look at them.
If you no longer have the book, ask for it: never write from memory. If you cannot read something, say so.

It holds: the key terms exactly as each edition uses them, what we change from the book and why, each lesson (mission,
cards in both languages, activity, what each quiz level asks with an example), and the pictures needed.

## 3. The pictures

The book shows **what** to teach. Never trace, crop or copy its pictures, sentences or characters: its rights are reserved.

`content/drafts/pictures/` holds the drawing kit, so the same mango looks the same in every lesson and counts are exact.

- `kit.py`: the characters (Moni, Tutu, Bholu, Kuti and others), trees, books. `things.py`: food, animals, everyday things,
  and `group(mango, 7)`. **Look there before drawing anything.**
- Add a missing object to `things.py` in the same style. Show the owner new objects on **one** sheet and wait for their
  yes; objects already in the kit are approved.
- One script per lesson, like `more_less.py`, writing to its own folder. In that folder: `python3 more_less.py`, then
  `node render.mjs <folder for the contact sheet> c1-more-less`.
- Look at every picture large, and again at the size the child sees it: about 130px for a quiz option, **40px for a
  drag item**.

## 4. The lesson

**Copy the approved model:** `content/drafts/c1-more-and-less.json`. Follow its length, tone, structure and kinds of question.

- **Hello:** a small mission in `introScript`, with the characters. Never "Today we will learn".
- **Cards:** one step each, building to a surprise ("Do not be tricked!").
- **Activity:** the idea done by hand. It cannot be failed.
- **Quiz, 10 questions:** 3 easy (as the card showed it), 4 medium (a new situation), 3 hard (competition thinking that uses
  only what was taught). Every question tests this lesson's idea, never reading or luck.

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

Load it (`SKILL.md` step 5), then open the printed preview link in the browser and play the **whole** lesson in English and in
Bangla (`&lang=bn`), with one wrong answer on purpose. The checks cannot see a cropped picture or a sentence that makes no
sense; playing does. The preview shows all the questions, a child gets five. It needs the owner's admin sign-in: if it is
missing, ask them to sign in.

Fix what you find and reload with `--replace`, but only a draft you made in this conversation.

## 6. Hand over

- The English and Bangla preview links, and every question with its answer.
- What to check by eye: phone size, and the Bangla lines you are least sure of.
- That it is a draft and nothing is published.
- What comes next, from running the command again.

When the owner decides something that holds for later lessons, add it to "Decisions already made" in the plan. When they
correct a lesson, add what it teaches to the list in step 4, so the next session does not repeat it.
