# Class 1 Maths: content plan

**Status:** approved 2026-12-30

**Book:** *Elementary Mathematics, Class One* and *প্রাথমিক গণিত, প্রথম শ্রেণি*, 2026 editions: 18 chapters and 114 pages each, in the same order. The
whole English edition has been read. The Bangla edition has been read with it for the chapter briefs.
`class-1-maths-english-2026.pdf` and `class-1-maths-bangla-2026.pdf` in this folder; PDF page = book page + 7.

**Pages to cover:** 1–114

**Makes:** 18 topics, 51 book lessons and 8 Puzzle Time lessons.

What is done and what is next: `PROGRESS.md` in this folder, made by `node .claude/skills/create-content/status.mjs --save`. Never write progress
here. The rules for every book are in `document/content-plan.md`; this page adds only what is special to this one.

Also in this folder: `visual-plan.md` (the story, the pictures and the activities of Chapters 3 to 18), `drawings.md` (every new drawing, by chapter),
and the sheets of new drawings. The chapter briefs are in `content/drafts/`, like every book's.

---

## Decisions already made

Do not ask the owner about these again.

| Decision | Since |
| --- | --- |
| Chapter 2 shows no written numerals; they begin in Chapter 3, as in the book | 2026-12-30 |

The old local lessons `count-1-to-5`, `count-6-to-10` and `add-up-to-5` sit under the wide topics and are replaced by the ones below. Ask the owner
to move each back to draft when its replacement is ready.

## To decide

Nothing now.

---

## The shape of a lesson

A real thing first (eggs in a tray), then its picture (the ten box), then the numbers. The model for length, tone, pictures and quiz is
"More and less" (`c1-more-and-less`).

### The eight number pictures

Class 1 maths uses the same few pictures all year, so a child who knows one can use it on a new idea. Each lesson goes from a
real thing (eggs in a tray), to the picture (the ten box), to the numbers. Later classes should build on these too.

| Picture | What it makes clear | First used | Drawn by |
| --- | --- | --- | --- |
| Pairing rows | More, less, how many more | Ch 1 | Kit |
| Ten box: an egg tray, then the ten-frame | Five and some more; how many to ten | Ch 2, 3 | Kit; the app |
| Whole and two parts | Breaking, adding, the missing number | Ch 3 | Kit |
| Number road: houses, then the number line | Order, and jumps to add or take away | Ch 3 | Kit; the app |
| Block train and tower | Greater, smaller, the difference | Ch 3 | Kit; the app's bar chart |
| Bundle of ten sticks | Tens and ones | Ch 3 | Kit |
| Balance (Bholu's seesaw) | Both sides are the same | Ch 1, 7 | Kit |
| A hundred lights | Ten tens | Ch 14 | Kit |

- **No digits or words inside a picture.** One picture serves both languages.
- **Never the `labelled-image` diagram in maths:** it puts its own 1, 2, 3 on the picture.
- **More than five things stand as five and the rest,** so a child sees "five and two" and not a crowd.
- **At 40px (a thing to drag), five things at most.** For more, use a match, or write the number.
- **Two groups differ by shape or by thing,** never only by colour.

## Puzzle Time

It sits last in its topic and uses only what has been taught so far.

| No. | Kind of thinking |
| --- | --- |
| 1 | Which one is different? |
| 2 | Who am I? Clues to a number |
| 3 | Working backwards |
| 4 | Balance the two sides |
| 5 | Number detective |
| 6 | Hidden shapes, two-rule patterns |
| 7 | Big-number puzzles |
| 8 | The little shop |

## Where to improve on the book

| Page | Issue | What we do |
| --- | --- | --- |
| 55, English | Says "1 ten 16" up to "1 ten 19". The Bangla edition is right: ১ দশ ৬ | Teach "1 ten 6" |
| 102, no. 16, both | Asks for a story with 35 − 17, which needs borrowing. Class 1 does not teach borrowing | Leave it out |
| 84 | Puts the square under "rectangular shape" (চারকোনা আকৃতি) | Correct. Keep it, and say a square is a special one |
| 105–108 | Shows older notes. A new series has been released in stages since June 2025, and both are in use | Check today's notes; draw simple ones marked only by value |
| 9–21 | Many pages of the same counting exercise | Fewer questions, more kinds of thinking |

---

## Book: Class 1 Mathematics

### Ch 1. Comparison / তুলনা করি · pages 1–4 · `c1-math-01-comparison`

| Lesson | Slug | Pages |
| --- | --- | --- |
| More and less | `c1-more-and-less` | 1 |
| Small and large, short and tall | `c1-small-large-short-tall` | 2 |
| Near and far | `c1-near-and-far` | 3 |
| Light and heavy | `c1-light-and-heavy` | 4 |

### Ch 2. Counting / গণনা · pages 5–8 · `c1-math-02-counting`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Count to five | `c1-count-to-five` | 5–6 |
| Count six to ten | `c1-count-six-to-ten` | 7–8 |
| Puzzle Time 1: Which one is different? | `c1-math-puzzle-1` | — |

### Ch 3. Numbers 1 to 10 / সংখ্যা (১ থেকে ১০) · pages 9–28 · `c1-math-03-numbers-1-to-10`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Numbers 1 to 5 | `c1-numbers-1-to-5` | 9–14 |
| Numbers 6 to 10 | `c1-numbers-6-to-10` | 15–19, 21 |
| Zero | `c1-zero` | 20 |
| Break a number into two parts | `c1-break-a-number` | 22 |
| Ways to make 10 | `c1-ways-to-make-10` | 23 |
| Which number is greater? | `c1-which-is-greater` | 24 |
| Numbers in order: before, after, between | `c1-before-after-between` | 25–28 |
| Puzzle Time 2: Who am I? | `c1-math-puzzle-2` | — |

### Ch 4. Concept of Addition / যোগের ধারণা · pages 29–42 · `c1-math-04-addition-concept`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Put together | `c1-put-together` | 29–32 |
| Some more come | `c1-some-more-come` | 33–36 |
| Adding zero | `c1-adding-zero` | 37 |
| Find the 10 | `c1-find-the-10` | 38–42 |

### Ch 5. Concept of Subtraction / বিয়োগের ধারণা · pages 43–53 · `c1-math-05-subtraction-concept`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Take away | `c1-take-away` | 43–45, 49 |
| How many more? | `c1-how-many-more` | 46–48 |
| Subtracting zero | `c1-subtracting-zero` | 50 |
| The missing number | `c1-missing-number` | 51–53 |
| Puzzle Time 3: Working backwards | `c1-math-puzzle-3` | — |

### Ch 6. Numbers 11 to 20 / সংখ্যা : ১১ থেকে ২০ · pages 54–57 · `c1-math-06-numbers-11-to-20`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Ten and some more: 11 to 15 | `c1-numbers-11-to-15` | 54 |
| 16 to 20, in order | `c1-numbers-16-to-20` | 55–57 |

### Ch 7. Addition 11 to 20 / যোগ (১১ থেকে ২০) · pages 58–65 · `c1-math-07-addition-11-to-20`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Adding to a teen number | `c1-add-to-a-teen` | 58 |
| Make ten first: 9 + 4 | `c1-make-ten-first` | 59–61 |
| Start with the bigger number | `c1-start-with-the-bigger` | 62–63 |
| Same total, number pyramids | `c1-number-pyramids` | 64–65 |

### Ch 8. Subtraction 11 to 20 / বিয়োগ (১১ থেকে ২০) · pages 66–68 · `c1-math-08-subtraction-11-to-20`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Take away and reach 10 | `c1-take-away-to-ten` | 66 |
| Take away past 10: 13 − 9 | `c1-take-away-past-ten` | 67 |
| How many more, and missing numbers | `c1-how-many-more-teens` | 68 |
| Puzzle Time 4: Balance the two sides | `c1-math-puzzle-4` | — |

### Ch 9. Numbers 21 to 40 / সংখ্যা (২১ থেকে ৪০) · pages 69–73 · `c1-math-09-numbers-21-to-40`

| Lesson | Slug | Pages |
| --- | --- | --- |
| 21 to 30 | `c1-numbers-21-to-30` | 69, 71 |
| 31 to 40 | `c1-numbers-31-to-40` | 70–71 |
| Number words: one to ten | `c1-number-words-1-to-10` | 72–73 |

### Ch 10. Place Value / স্থানীয় মান · pages 74–78 · `c1-math-10-place-value`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Tens and ones | `c1-tens-and-ones` | 74–76 |
| Compare and order | `c1-compare-and-order` | 77–78 |

### Ch 11. Let us do (1) / নিজে করি (১) · pages 79–81 · `c1-math-11-review-1`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Jump on the number line (review) | `c1-jump-on-the-line` | 79–81 |
| Puzzle Time 5: Number detective | `c1-math-puzzle-5` | — |

### Ch 12. Geometry / জ্যামিতি · pages 82–85 · `c1-math-12-geometry`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Shapes around us | `c1-shapes-around-us` | 82–83 |
| Sort shapes, build with shapes | `c1-sort-and-build-shapes` | 84–85 |

### Ch 13. Pattern / প্যাটার্ন · pages 86–91 · `c1-math-13-pattern`

| Lesson | Slug | Pages |
| --- | --- | --- |
| What comes next? | `c1-what-comes-next` | 86–87 |
| Longer patterns, number patterns | `c1-longer-patterns` | 88–91 |
| Puzzle Time 6: Hidden shapes, two-rule patterns | `c1-math-puzzle-6` | — |

### Ch 14. Numbers 41 to 100 / সংখ্যা (৪১ থেকে ১০০) · pages 92–96 · `c1-math-14-numbers-41-to-100`

| Lesson | Slug | Pages |
| --- | --- | --- |
| 41 to 70 | `c1-numbers-41-to-70` | 92–94 |
| 71 to 100 | `c1-numbers-71-to-100` | 92–94 |
| Number words: eleven to twenty | `c1-number-words-11-to-20` | 95–96 |

### Ch 15. Addition / যোগ · pages 97–100 · `c1-math-15-addition`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Tens and tens | `c1-add-tens` | 97 |
| Two-digit and two-digit | `c1-add-two-digit` | 98, 100 |
| Two-digit and one-digit, with stories | `c1-add-two-and-one-digit` | 99–100 |

### Ch 16. Subtraction / বিয়োগ · pages 101–104 · `c1-math-16-subtraction`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Tens and ones apart | `c1-subtract-tens-and-ones` | 101–102, 104 |
| How many more? Stories | `c1-how-many-more-stories` | 101, 103–104 |
| Puzzle Time 7: Big-number puzzles | `c1-math-puzzle-7` | — |

### Ch 17. Bangladeshi Currency / বাংলাদেশি মুদ্রা · pages 105–108 · `c1-math-17-currency`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Know our coins and notes | `c1-coins-and-notes` | 105–107 |
| Pay the right amount | `c1-pay-the-right-amount` | 108 |
| Puzzle Time 8: The little shop | `c1-math-puzzle-8` | — |

### Ch 18. Let us do (2) / নিজে করি (২) · pages 109–114 · `c1-math-18-review-2`

| Lesson | Slug | Pages |
| --- | --- | --- |
| The big review | `c1-the-big-review` | 109–114 |
