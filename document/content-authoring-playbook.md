# KidLearn — Content Authoring Playbook

How to fill KidLearn with lessons, quizzes and stories for **Class 1 to Class 5** (ages 6–10) on the Bangladesh
**NCTB** primary curriculum. Content is written on your own computer with Claude Code, tested against your local
database, and then sent to production. The website itself runs no AI and needs no AI key
([spec 50](./implementation/50-remove-ai-local-content-flow.md)).

```
Claude Code ──► content/drafts/*.json ──► pnpm content:load ──► local database (draft)
                                                                      │
                                         read, edit, play and publish in the local admin panel
                                                                      │
production ◄── pnpm content:push --apply ◄── pnpm content:push (preview)
```

**The local database is the source.** Edit content locally and push it. An edit made in the production admin panel is
marked in the next preview and then overwritten. The files in `content/drafts/` are not in git, so your local database
is the only full copy of unpublished work: back it up ([§7](#7-back-up-the-local-database)).

---

## 1. Write a lesson or story

Start the site (`docker compose up -d postgres`, then `pnpm dev`), open Claude Code in the repository, and ask:

> Use the create-content skill. Write a Class 2 maths lesson on adding two-digit numbers with carrying.

The [`create-content` skill](../.claude/skills/create-content/SKILL.md) holds the file format, the class rules and two
complete examples. Claude writes `content/drafts/<slug>.json` and loads it:

```bash
pnpm content:load content/drafts/<slug>.json
```

- Every problem is listed with its place in the file, and nothing is saved until there are none.
- What is saved is always a **draft**.
- A file whose slug is already here is refused. Add `--replace` to overwrite that draft, **including edits you made to
  it in the admin panel**. One that is published must go back to draft first.
- A picture can be a file on your computer. It is uploaded to the Cloudinary account your local server uses and added to
  the media library, once per picture however often you load. Pictures are pushed as links, not copied, so
  **use the production Cloudinary account locally for content you will push**.
- It refuses any database that is not on this computer.

Better input makes a better lesson: name the chapter, and paste what the NCTB book says — its method, its terms in
English and Bangla — if you have it to hand.

**No narration for now.** Nothing generates audio, and the read-aloud button hides where there is no clip. A clip you
upload by hand in the admin panel works and is pushed.

---

## 2. Review, then publish locally

Nobody but you checks this content, and Claude never publishes it. In the local admin panel:

1. **Correct.** Recompute every answer and every number on every card. Check science and BGS facts against the book.
2. **NCTB fit.** Does it teach what the chapter teaches, the way the book teaches it, with the book's terms?
3. **Class fit.** Read one card as a child of that age would. Can they understand it without help?
4. **Bangla.** Natural চলিত, the way a teacher writes for a child, spelled as the textbook spells.
5. **Cards.** Each picture or diagram shows exactly what its text says, and the cards build in order. New pictures follow
   `.claude/skills/create-content/illustration-guide.md`: one idea, one soft accent colour, nothing decorative.
6. **Hints and difficulty.** No hint gives the answer away. Easy is easy; hard asks for more.
7. **Safety.** Nothing scary, dangerous, religious, political or branded.
8. **Play it** at phone size, in both languages: **Curriculum** → the lesson → **Preview**.

Then move the lesson, its activity and its quiz to **Published** (a story: **Stories** → open it → move it on). Its
subject and topic must be published too. Children see `published` content only, locally and in production.

---

## 3. Subjects and topics

A lesson file names its subject and topic by slug; `content:load` never creates them. The seed (spec 42)
creates the five NCTB subjects, KidLearn's own General Knowledge, and every topic below, published, from
`packages/db/prisma/curriculum.ts` — change a row here and there together. Create any further
topic in CMS → Curriculum before writing content for it, with its Bangla name and its classes. A new **subject** also
needs a home-page card drawn for each of its classes: `.claude/skills/create-content/subject-cards.md`.

**Topics are NCTB chapters**, except in General Knowledge, which is not an NCTB subject. The table is the phase 1 plan and groups chapters; before you
publish lessons under a topic, check its name and class against the current edition of that
class's NCTB textbook, and use the book's own chapter name in Bangla.

| Subject | Topic (en) | Topic (bn) | Slug | Classes |
| --- | --- | --- | --- | --- |
| Bangla | Letters and vowel signs | বর্ণ ও কার-চিহ্ন | `bangla-letters` | 1, 2, 3 |
| Bangla | Words and meanings | শব্দ ও অর্থ | `bangla-words` | 1, 2, 3 |
| Bangla | Reading and understanding | পড়ি ও বুঝি | `bangla-reading` | 1, 2, 3 |
| English | Letters and sounds | বর্ণ ও ধ্বনি | `english-letters-sounds` | 1, 2, 3 |
| English | Words | শব্দ | `english-words` | 1, 2, 3 |
| English | Sentences | বাক্য | `english-sentences` | 1, 2, 3 |
| Mathematics | Numbers | সংখ্যা | `math-numbers` | 1, 2, 3 |
| Mathematics | Addition and subtraction | যোগ ও বিয়োগ | `math-add-subtract` | 1, 2, 3 |
| Mathematics | Multiplication and division | গুণ ও ভাগ | `math-multiply-divide` | 2, 3 |
| Mathematics | Shapes and measurement | আকৃতি ও পরিমাপ | `math-shapes-measure` | 1, 2, 3 |
| Primary Science | Living and non-living things | জীব ও জড় | `science-living-things` | 3 |
| Primary Science | Plants | উদ্ভিদ | `science-plants` | 3 |
| Primary Science | Food, water and health | খাদ্য, পানি ও স্বাস্থ্য | `science-health` | 3 |
| Bangladesh & Global Studies | Me and my family | আমি ও আমার পরিবার | `bgs-family` | 3 |
| Bangladesh & Global Studies | Our school and its rules | আমাদের বিদ্যালয় | `bgs-school` | 3 |
| Bangladesh & Global Studies | Our country | আমাদের দেশ | `bgs-our-country` | 3 |
| General Knowledge | Things around us | আমাদের চারপাশ | `gk-around-us` | 1, 2, 3 |
| General Knowledge | Animals and birds | পশুপাখি | `gk-animals-birds` | 1, 2, 3 |
| General Knowledge | Know Bangladesh | বাংলাদেশকে জানি | `gk-bangladesh` | 1, 2, 3 |
| General Knowledge | Our world | আমাদের পৃথিবী | `gk-our-world` | 2, 3 |

Publish the topics (student queries show `published` only). Social Skills is no longer a subject:
sharing, respect, hygiene and safety live in Bangladesh & Global Studies and in story morals (§5).

---

## 4. The lesson plan — 35 lessons, phase 1

One lesson per topic per class. Each row is a ready **lesson focus** — give it to Claude Code as the focus.
The "then" column is how the topic continues once phase 1 is live and tested.

### How the classes differ

The numbers `content:load` enforces are the card count and words per card in `CLASS_RULES`
(`apps/server/src/scripts/content/class-rules.ts`) and the quiz sizes in `packages/types`; the rest of this table is
judgement. Class 4–5 already have their numbers there and get their own columns in phase 2.

| | Class 1 (6–7) | Class 2 (7–8) | Class 3 (8–9) |
| --- | --- | --- | --- |
| One idea per lesson | 1 new thing | 1–2 related things | a small skill with a rule (carry, borrow, sort, explain why) |
| Sentence length (written) | ≤ 8 words, everyday words | ≤ 10 words | ≤ 12 words, one new term per card at most |
| Explainer cards | **3–4**, ≤ 20 words each | **3–4**, ≤ 30 words each | **3–5**, ≤ 40 words each |
| Card visuals | a picture or diagram on every card | same | a diagram or labelled picture wherever it explains better than words |
| Quiz served to the child | **5** questions | **6** | **6–8** |
| Quiz pool to write | 8–12, at least two of each difficulty | 9–12, at least two of each | 10–12, at least two of each |
| Hints | 1 per question, pointing at the picture or the card | 1–2 | 2: the first a nudge, the second shows the first step |
| Formats | `picture_select`, `mcq` with picture options, 3-pair `match_pair` | all four, 3–4 options | all four, `drag_answer` with full sentences, 4 options |
| Number range | to 20; add and take away within 10 | to 100; two-digit add and subtract; tables of 2, 5, 10 | to 1000; carrying and borrowing; × and ÷ facts to 10 |
| Bangla reading | letters, simple words | words with কার-চিহ্ন, short sentences | যুক্তবর্ণ, short passages |
| Joy | a "can you find…?" game, a silly mix-up to fix | a puzzle, a pattern to finish | a challenge, "be a detective", a surprising true fact |

The quiz pool exists because the server picks each child's mix from the difficulty tags and their
recent accuracy (FR-QUIZ-10).

### Bangla

| Topic | Class 1 | Class 2 | Class 3 | Then |
| --- | --- | --- | --- | --- |
| Letters and vowel signs | স্বরবর্ণ অ, আ, ই, ঈ — ছবি দিয়ে চেনা ও শব্দের শুরুতে খোঁজা | কার-চিহ্ন া, ি, ী দিয়ে শব্দ পড়া | যুক্তবর্ণ ক্ষ, ঙ্গ, ন্ত — ভেঙে পড়া ও শব্দ চেনা | C1 the remaining স্বরবর্ণ, then ব্যঞ্জনবর্ণ in groups; C2 the remaining কার-চিহ্ন; C3 more যুক্তবর্ণ |
| Words and meanings | পরিবারের মানুষদের নাম: মা, বাবা, ভাই, বোন | বিপরীত শব্দ: বড়–ছোট, দিন–রাত | সমার্থক শব্দ: সূর্য, রবি, দিবাকর | C1 colours and fruits; C2 action words; C3 one word, two meanings |
| Reading and understanding | ছোট বাক্য পড়া: "আমি স্কুলে যাই।" | ছোট অনুচ্ছেদ পড়ে প্রশ্নের উত্তর | একটি ছোট গল্প পড়ে মূল ভাব বলা | a short ছড়া each class |

### English

| Topic | Class 1 | Class 2 | Class 3 | Then |
| --- | --- | --- | --- | --- |
| Letters and sounds | Capital and small letters A to E and their sounds | Short vowel sounds: cat, bed, pig, dog, sun | The sounds sh, ch and th | C1 F–Z in groups of five; C2 long vowels; C3 silent letters |
| Words | Colour words and number words one to ten | Action words: run, jump, read, eat | Describing words: big, small, happy, tired | C1 classroom things; C2 food words; C3 opposites |
| Sentences | "This is a …" and "I am …" | Asking with "What" and "Where" | Simple present: "I go to school every day." | C2 "Can you …?"; C3 a short letter to a friend |

### Mathematics

| Topic | Class 1 | Class 2 | Class 3 | Then |
| --- | --- | --- | --- | --- |
| Numbers | Counting and writing numbers 1 to 20 | Numbers to 100: tens and ones | Numbers to 1000: place value | C1 to 50; C2 comparing with > and <; C3 odd and even |
| Addition and subtraction | Adding within 10 with objects | Adding two-digit numbers with carrying | Subtracting three-digit numbers with borrowing | C1 taking away within 10; C2 subtraction with borrowing; C3 word problems |
| Multiplication and division | — | Multiplication as equal groups: tables of 2, 5 and 10 | Division as sharing equally | C2 tables of 3 and 4; C3 the link between × and ÷ |
| Shapes and measurement | Circle, triangle, square and rectangle around us | Measuring length in centimetres | Telling the time to the hour and half hour | C1 longer and shorter; C2 Bangladeshi coins and notes; C3 days, weeks and months |

### Primary Science — Class 3

| Topic | Class 3 | Then |
| --- | --- | --- |
| Living and non-living things | What makes something living: it grows, breathes, needs food | animals and their young |
| Plants | Parts of a plant and what each part does | what plants need to grow |
| Food, water and health | Healthy food and why we drink clean water | keeping our body clean |

### Bangladesh & Global Studies — Class 3

| Topic | Class 3 | Then |
| --- | --- | --- |
| Me and my family | My family and the people who help us every day | families everywhere in the world |
| Our school and its rules | Rules at school and why we follow them | being a good friend |
| Our country | Our flag and national symbols: the water lily, the magpie robin, the jackfruit | Bangladesh's seasons and rivers |

General Knowledge has topics but no planned lessons yet; its card says "Coming soon" until one is published.

**Order to write them in:** all Class 1 lessons first, then Class 2, then Class 3. Class 1
lessons create the most pictures that later classes reuse (fruit, family, everyday objects), so
you build the image library once, early.

---

## 5. Stories — 6, phase 1

Stories carry the morals that used to be Social Skills. A story belongs to no subject. Reuse the
familiar jungle, ocean and space characters across stories.

| Setting | Theme | Classes | Pages | Ties to |
| --- | --- | --- | --- | --- |
| Jungle | Taking turns on the swing makes playtime fun for everyone | 1, 2 | 6–8 | sharing |
| Jungle | Telling the truth after breaking a friend's clay pot | 2, 3 | 6–8 | honesty |
| Ocean | Counting shells with a friend and sharing them fairly | 1, 2 | 6–8 | Numbers, division |
| Ocean | Helping a lost little crab find its way home | 1, 2 | 6–8 | kindness |
| Space | A curious robot learns why plants need sunlight and water | 2, 3 | 6–8 | Plants |
| Space | Trying again after the model rocket falls over | 2, 3 | 6–8 | perseverance |

Class 1 pages carry 1–3 short sentences; Class 3 pages 3–5. One illustration per page.

---

## 6. Send it to production

Deploy first if the code has new migrations: the push refuses while the two databases differ.

```bash
pnpm content:push
```

It asks for the production database address (hidden as you paste it, never saved) and prints a **preview**: what is new
(`+`), what changes (`~`), and what is skipped and why. Nothing is changed. Give it the
`DIRECT_URL` address — the Supabase session pooler, port 5432. When the preview is right:

```bash
pnpm content:push --apply
```

It shows the preview again and asks you to type the database host name. Everything is written in one transaction, so a
failure leaves production as it was.

| What | How the push treats it |
| --- | --- |
| Published here | Sent, with its subject, topic, activity, quiz and media |
| Draft here | Not sent. If it is already live, the live version stays |
| Only in production, or deleted here | Listed and left alone |
| Edited in the production admin panel | Marked `(!)`, then overwritten |
| A question you removed that children have answered | That lesson is skipped. Reword the question instead |
| The same address, but a different lesson or story | Skipped. Rename or delete one of them |
| A picture that is not on our Cloudinary | That lesson or story is skipped. A subject keeps the character production has |
| Children, parents, progress, badges, characters | Never touched |

The `(!)` mark can miss an edit to a story, activity or quiz if you have since edited the same one locally, and it never
sees an edit to a single quiz question. The preview still lists that they differ.

**To take something down,** use the production admin panel: **Back to draft** hides it, **Delete** removes it for good.
Then do the same here, or the next push publishes it again.

---

## 7. Back up the local database

💻 Before and after a long writing session:

```bash
docker exec kidlearn-postgres pg_dump -U postgres -Fc kidlearn > ~/kidlearn-local-$(date +%F).dump
```

Keep the file outside the repository. Everything already pushed is also in production, and in its nightly backup.

---

## 8. Watch for after launch

- A lesson children skip or fail repeatedly (admin panel → Analytics): rewrite its cards first, then its quiz.
- Questions every child gets right, or wrong: their difficulty tag is probably wrong.
- A topic finished fast: write its "Then" lessons next.
