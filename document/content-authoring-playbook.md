# KidLearn — Content Authoring Playbook

How to fill KidLearn with lessons, quizzes and stories for **Class 1 to Class 5** (ages 6–10) on the Bangladesh
**NCTB** primary curriculum. Content is written on your own computer with Claude Code, tested against your local
database, and then sent to production. The website itself runs no AI and needs no AI key
([spec 50](./implementation/50-remove-ai-local-content-flow.md)).

The short version is the guide in the admin panel, `/admin/guide`. A change to this process updates both.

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

**A new textbook** needs a plan first. Attach the book (both editions if you have them) and say:

> Use the plan-content skill. Make a plan for this Class 2 English book.

Claude reads every page and makes the book's folder, such as `content-doc/class-1-bangla/`: `plan.md` with every topic and lesson,
`PROGRESS.md`, and the book itself. Every plan has the same shape, and a command checks it. You answer its questions and approve it;
no lesson is written before that.

**From a planned textbook,** say:

> Use the create-content skill. Continue the Class 1 maths book.

A book takes many sessions. Claude first runs `node .claude/skills/create-content/status.mjs`, which compares
the plans with your local database, tells you what is done, and makes what comes next. You can
run it too; with `--save` it also writes each book's `PROGRESS.md`. You approve each chapter's brief and any new drawings. Claude then creates the chapter's topic as a draft in your local admin panel, and you publish it with the lessons.

**Anything else:**

Start the site (`docker compose up -d postgres`, then `pnpm dev`), open Claude Code in the repository, and ask:

> Use the create-content skill. Write a Class 2 maths lesson on adding two-digit numbers with carrying.

The [`create-content` skill](../.claude/skills/create-content/SKILL.md) holds the file format, the class rules and two
complete examples. Claude writes `content/drafts/<slug>.json` and loads it:

```bash
pnpm content:load content/drafts/<slug>.json
```

- Every problem is listed with its place in the file, and nothing is saved until there are none.
- Every text needs English and Bangla. One that is missing, blank or copied from the other language is refused.
- **A lesson from a Bangla or English textbook is in that language only,** whatever language the child's screens use. Its file holds the same text
  for both, and a translation is refused. Older lessons in the wide topics of §3 keep theirs, and may show the words they teach
  unchanged in both.
- What is saved is always a **draft**.
- A file whose slug is already here is refused. Add `--replace` to overwrite that draft, **including edits you made to
  it in the admin panel**. To see those edits first, run `pnpm content:diff content/drafts/<slug>.json`: it lists what differs
  between the file and the database, and changes nothing. One that is published is refused too:
  add `--to-draft` to take it back to draft and load the file in one step. If the load fails, it stays published. Until you
  publish it again, no child sees it here: check it, then run `pnpm content:publish`, which publishes everything
  `--to-draft` took back. To publish other drafts, name their files: `pnpm content:publish content/drafts/<slug>.json`. It
  runs the admin panel's own checks, works only on this computer's database, and **you run it, never Claude**. Its
  activity and quiz each have their own status: a published one may stay as it is while the file does not change it.
- A picture can be a file on your computer. It is uploaded to the Cloudinary account your local server uses and added to
  the media library, once per picture however often you load. Pictures are pushed as links, not copied, so
  **use the production Cloudinary account locally for content you will push**.
- It refuses any database that is not on this computer.

**A story can also be written or corrected by hand:** local admin panel → **Stories** → **New story**, or open a draft →
**Edit**. It has the text in both languages, the cover, a picture for each page, buttons to add, remove and move pages,
and the quiz asked after the last page. Every picture is uploaded in the form where it is used and shown there at once. A draft can be saved with fewer than 6 pages or 3 questions, but not published; a story with no quiz can be. An edit made there is not
copied back to the story's file.

**Only a topic is enough.** For example:

> Use the create-content skill. Make an Aesop story for Class 2.

Claude decides what kind of content it is and which agents make it ([`requests.md`](../.claude/skills/create-content/requests.md)).
For a story it searches for the best one for that class, tells you which it chose and why, and writes it as a draft. The agents are
in `.claude/agents/`, each with a fresh start and one job: `story-finder`, `story-writer`, `lesson-writer`, `challenge-maker`,
`quiz-writer` and `content-reviewer`. They only write files, search or report. Claude loads and checks the result, and you still publish it.

**To have content reviewed,** send its link, or the name of a lesson, story or topic:

> Review this lesson: http://localhost:3000/lesson/…

The [`review-content` skill](../.claude/skills/review-content/SKILL.md) plays it, gets a second opinion from a fresh agent, and lists what
to fix or improve, with a recommendation for each. Nothing changes until you say which ones to fix. Claude then fixes them in the
same session, and you publish again. It reviews the copy on this computer, not the live site.

Better input makes a better lesson: name the chapter, and paste what the NCTB book says — its method, its terms in
English and Bangla — if you have it to hand.

**No narration for now.** Nothing generates audio, and the read-aloud button hides where there is no clip. A clip you
upload by hand in the admin panel works and is pushed. It belongs to its words: when you load a file again, a clip follows
its text to another page, and is removed when the text itself changed. The command names each one it removed.
The admin panel does the same when you edit a story or a lesson's intro. A card, question or activity shows its clip beside
the text, so replace that one yourself.

---

## 2. Review, then publish locally

Nobody but you checks this content, and Claude never publishes it. In the local admin panel:

1. **Correct.** Recompute every answer and every number on every card. Check science and BGS facts against the book.
2. **NCTB fit.** Does it teach what the chapter teaches, the way the book teaches it, with the book's terms?
3. **Class fit.** Read one card as a child of that age would. Can they understand it without help?
4. **Bangla.** Natural চলিত, the way a teacher writes for a child, spelled as the textbook spells.
5. **Cards.** Each picture or diagram shows exactly what its text says, and the cards build in order. New pictures follow
   `.claude/skills/create-content/illustration-guide.md`: one idea, strong natural colour on the main object, a plain
   light background, nothing decorative. Story pages are whole scenes, gently animated (WebP, never video).
6. **Hints and difficulty.** No hint gives the answer away. Easy is easy; hard asks for more.
7. **Safety.** Nothing scary, dangerous, religious, political or branded.
8. **Play it** at phone size, in both languages (a Bangla or English textbook lesson: in its own): **Curriculum** → the lesson → **Preview**.

Then move the lesson, its activity and its quiz to **Published** (a story: **Stories** → open it → move it on). Its
subject and topic must be published too. Children see `published` content only, locally and in production.

The first two published lessons of each class and subject, in book order, are also open to everyone on the homepage without
signing in. Nobody switches this on, so make sure those two are the best introduction to the subject.

---

## 3. Subjects and topics

A lesson file names its subject and topic by slug; `content:load` never creates them. The seed (spec 42)
creates the five NCTB subjects, KidLearn's own General Knowledge, and every topic below, published, from
`packages/db/prisma/curriculum.ts` — change a row here and there together. Claude creates any further
topic you have approved, as a draft in your local CMS → Curriculum, with its Bangla name and its classes. For a Bangla or English textbook, type the book's one name in both name boxes. A new **subject** also
needs a home-page card drawn for each of its classes: `.claude/skills/create-content/subject-cards.md`.

**A class and subject with a planned book (a folder in `content-doc/`) uses that plan's topics instead**, one per
chapter, and not the wide topics below. Class 1 Mathematics, Class 1 Bangla, Class 1 English and Class 1 General Knowledge have one.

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

**Where the class and subject have a planned book (§3), follow that and skip the row here.**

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

## 5. Stories — 15, three per class

**Class 1 has its own plan of 24 stories,** `content-doc/class-1-stories/plan.md`: follow that, and use the table below for the other classes.

Stories carry the morals that used to be Social Skills. A story belongs to no subject. Most are shared with the class
above, so Class 1 sees three stories and every other class six. Reuse the familiar jungle, ocean and space characters
across stories.

| Story | What happens | Theme | Classes |
| --- | --- | --- | --- |
| The vine swing | Moni the monkey learns to share her swing with Tutu the squirrel | taking turns | 1, 2 |
| The lost little crab | Doli the dolphin and Tuki the turtle follow clues to Kuti the crab's home | kindness | 1, 2 |
| Ten shells | Tuki and Kuti work out how to split ten shells fairly | fair sharing, counting | 1, 2 |
| The broken clay pot | Bholu the bear cub breaks Moni's pot, hides it, then owns up | honesty | 2, 3 |
| The new girl | Runa, a shy new pupil, is left out until Shimu asks her to play | welcoming others | 2, 3 |
| The rocket that fell over | Nila and Bip the robot's model rocket keeps falling, and each fall teaches something | trying again | 2, 3 |
| The robot and the sad plant | Bip the robot tests why a plant is wilting | curiosity, plants | 3, 4 |
| The kite in the tall tree | Friends find a safe way to get a kite down | safety, asking for help | 3, 4 |
| Tuntuni | A gentle version of the Bengali folk tale about a clever little bird | wit over strength | 3, 4 |
| The honest woodcutter | The classic tale, retold beside a Bangladeshi river | honesty when it costs you | 4, 5 |
| The missing library book | The class blames one boy until two friends check the facts | fairness, evidence | 4, 5 |
| The green pond | Children find out why their pond turned green | clean water, teamwork | 4, 5 |
| Rokeya by candlelight | Begum Rokeya learns in secret, then opens a school | perseverance | 5 |
| The man who listened to plants | Jagadish Chandra Bose shows that plants respond to the world | scientific curiosity | 5 |
| The school fair stall | Friends plan costs, prices and profit for a stall | planning, money | 5 |

Every story has 6–8 pages, one colourful, gently animated illustration per page, and is written for the youngest class it is shown to. Class 1
pages carry 1–3 short sentences; Class 3 pages 3–5; Class 5 pages about 35 words, so the text and picture fit a phone.
Check every fact in a story about a real person against two sources.

**Order to write them in:** finish Class 1 with its pictures first, then go up a class at a time.

---

## 6. Send it to production

If the code has new migrations, merge it into `dev` first and wait for the `deploy` job: the push refuses while the two
databases differ. Merging sends code and schema, never lessons — this push is still the only way content gets there.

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
| A subject or topic whose slug changed here | Renamed there too. A badge rule that names the old slug is changed by hand; the preview says so |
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

Keep the file outside the repository. Copy `content/drafts/` (the chapter briefs, the lesson files and the drawing kit) the textbook PDFs in
`content-doc/` there too: they are not in git, and the next session needs them. Everything already pushed is also in production, and in its nightly backup.

---

## 8. Watch for after launch

- A lesson children skip or fail repeatedly (admin panel → Analytics): rewrite its cards first, then its quiz.
- Questions every child gets right, or wrong: their difficulty tag is probably wrong.
- A topic finished fast: write its "Then" lessons next.
