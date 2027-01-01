---
name: review-content
description: Use when the owner wants existing kidlearn content reviewed or checked for mistakes and improvements — a lesson, a story, a quiz, or every lesson of a topic — given as a page link, a name, a slug or a topic. It reports problems with a recommendation for each, then fixes the ones the owner chooses in the same session. Trigger on "review this lesson", "review this content", "check this story", "is this quiz good", "find mistakes in", "how can I make this better", or a kidlearn lesson or story link sent with a request to look at it. For code, use code-review; to write new content, use create-content.
---

# Review kidlearn content

Look hard at content that already exists, tell the owner what is wrong and what would make it better, and fix what they choose.
**A review changes nothing.** Fixing starts only after they answer.

## 1. Find it

```bash
node .claude/skills/review-content/find.mjs <link, id, slug or words from the name>
```

- **One match** prints all of it, its draft file, where to open it and the other lessons in its topic.
- **Several** are listed. If the owner named a topic or subject, that is the review: do them all, up to six, and say which are left.
  Otherwise pick the plain meaning, or ask which one.
- **None:** say so. It may be only on the live site, which this cannot read.

It reads this computer's copy. A `kidlearn.net` link finds the same lesson here, but the live one may be older: say that once.

If there is a file, run `pnpm content:diff <file>`. Where they differ, the **database** is what children get: review that, and tell the
owner about the difference.

## 2. Look at it twice, in parallel

**A fresh reader.** Start one `content-reviewer` for each lesson or story. Give it the link or slug, the file, what the owner is worried
about, and nothing about what you think: a second opinion is worth having only if it is one.

**You, as the child.** Meanwhile open the preview at phone size (375 × 812) in a **front** browser tab and go through all of it, in English
and in Bangla (`&lang=bn`), with one wrong answer on purpose. Only this shows a cropped picture, a word off the screen, a small
picture, a button out of reach, or a moment where nothing tells the child what to do. (To answer a drag question or activity, tap the thing, then
the place it goes.) If the preview asks for the admin sign-in, ask the
owner to sign in. A story has no preview: read it in the local admin panel, under Stories, and look at its pictures there. If you cannot open it, say the review was from the files only.

**A lesson from a Bangla or English textbook is in that one language** (`create-content`'s `SKILL.md`, "Bangla and English books: one language").
Go through it once, and open it in the other screen language only to see that it reads the same. A missing translation is not a fault; a
word of the other language is. Recommend new words in its own language only.

**For a whole topic,** also look across the lessons yourself: the same joke, picture or question twice, a word used before it is taught,
a jump that is too big, an order that should change.

## 3. Check every finding yourself

The reviewer can be wrong. Before a finding reaches the owner, look at the words or the picture it names. Drop it if it is not true, if
it is only taste, or if "Decisions already made" in `document/content-plan.md` or the book's own `content-doc/<book>/plan.md` settles it. Do not make faults up to look thorough:
"this is good, leave it" is a useful review.

## 4. Tell the owner

Plain, short words. Start with the verdict: **ready**, **ready after small fixes**, or **needs work**, and one line why.

| | Meaning |
| --- | --- |
| **Must fix** | A child would learn something wrong, be marked wrong when right, or get stuck |
| **Should improve** | It works, but it confuses, bores, gives the answer away, or does not test the idea |
| **Nice to have** | A better joke, picture or word |

For each one: where it is, what is wrong and how you know, and **what you recommend**, with the new words in both languages when words
change. Number them, so the owner can answer "fix 1, 2 and 5". Then say what is good and should stay, which Bangla lines a native
reader should check, and what you did not check. If something needs a change to the app and not the content, say so apart.

Finish by asking which to fix. Recommend: normally all of "must fix" and "should improve".

## 5. Fix what they choose, in this session

Follow [`update-content.md`](../create-content/update-content.md) for how to change it safely, and
[`requests.md`](../create-content/requests.md) for who makes it: a word or one question you change yourself; a weak quiz goes to
`quiz-writer`, a weak activity to `challenge-maker`. Give them the findings the owner chose, and no others.

- Change only what they chose.
- Published content goes back to draft here until the owner publishes it again. Say so before you start. The live site does not change.
- Children's answers are never lost: a reworded question keeps its place and the answers given to its old wording. Never drop a question
  children have answered; reword it, or the load or the push refuses the lesson.
- No draft file, because it was made in the admin panel? Offer to write one from what `find.mjs` printed, or give the owner the new
  words to paste in there.
- Play the changed parts again, in both languages, and check that each finding is really gone.
- Say what changed, what was left, and the command to publish. **Never publish it, and never push it.**

If a finding would happen again in new content, add the rule to the `create-content` page or agent that should have stopped it, and tell
the owner.
