# KidLearn — Content Authoring Playbook (AI assistants over MCP)

How to fill KidLearn with lessons, quizzes and stories for **Class 1 to Class 5** (ages 6–10) on
the Bangladesh **NCTB** primary curriculum, using the **AI subscriptions you already pay for** —
Claude and Google (Gemini, NotebookLM) — through the MCP server from
[`implementation/41-mcp-content-authoring.md`](./implementation/41-mcp-content-authoring.md). No API key is needed for any of
them. It covers what to set up once, what to write, the prompts to paste, and how to review it.
The MVP is Class 1–3; Class 4–5 follow in phase 2 with the same prompts and a wider class table.

> **Status (2026-12-16).** This playbook describes the v2 content model: lesson step 2 is
> **3–6 explainer cards** (text plus a picture or a diagram), not a narrated video, and every quiz
> question carries a **difficulty tag** and **hints**. The MCP tools and authoring guide learn
> that shape in **spec 46** (on top of the types from specs 44 and 48). Phase A is in: a lesson has
> no narration script and is sent in both languages. Until Phase B ships, `submit_lesson_draft`
> refuses explainer cards, so add them in the lesson editor before the draft is approved.

**Who it is for:** an admin who writes content. An engineer changing the AI or MCP code wants
[`ai-integration-guide.md`](./ai-integration-guide.md) instead. Two terms used throughout:
**MCP** is the protocol that lets an AI assistant call KidLearn's tools at `/mcp`, and the
**AI Queue** (`/admin/ai-queue`) is the CMS screen where every AI-written draft waits for a human
to approve or reject it — nothing reaches a child without that.

Each tool does the job it is best at:

| Tool | Reaches `/mcp`? | Use it for |
| --- | --- | --- |
| **NotebookLM** | No | Research grounded in the NCTB textbook — a lesson brief per topic (§6.0) |
| **Claude Desktop** | Yes (§2.2) | Writing and submitting drafts — the best fit for lessons, explainer cards and stories |
| **Gemini CLI** | Yes (§2.3) | Writing and submitting drafts — same tools, same queue; quick for quizzes |
| **Gemini app** | No | Making the pictures (§6.7) |

The Gemini *app* and NotebookLM have no MCP client, so they never submit anything — their
output is pasted into Claude or Gemini CLI, which submit through the tools.

Upload this file to the Claude Project (§2.4) and the NotebookLM notebooks (§2.5) as a source,
so each tool can read the plan too. Gemini CLI reads it from `GEMINI.md` (§2.3).

---

## 1. What the assistant can and cannot do here

Read this before planning a week of work. It decides where your hours go.

| The assistant writes over MCP | You do by hand in the CMS |
| --- | --- |
| Lesson title, intro, learning objectives, **3–6 explainer cards** — text, diagrams, picture descriptions (en + bn) | Create **subjects and topics** the seed does not have — MCP cannot (§3) |
| A pool of quiz questions per lesson, each with a difficulty tag and 1–2 hints, or a quiz for an existing lesson | Replace **every audio and image placeholder** — approval is blocked until you do |
| Stories with character sheets and illustration prompts | Card and story pictures, narration audio where you record it yourself |
| Fixes to a rejected draft, using the reviewer's reason | Activities (drag-drop, trace, match, puzzle) — `ActivityEditor` |
| A production sheet: every recording and picture a draft needs | Approve / reject in the AI Queue |

**The asset bottleneck is smaller than it was, but it is still the bottleneck.** Children in
Class 1–5 read, so audio is no longer needed for every line:

- **Pictures.** Each explainer card needs a picture *or* a diagram, and `picture_select` options
  need images. **Diagrams cost you nothing** — a number line, ten-frame, fraction bar, labelled
  picture or bar chart is JSON the app draws itself. The prompts below tell the assistant to use a
  diagram whenever the idea is a quantity, which covers most maths cards.
- **Audio.** Read-aloud is on by default for Class 1–2 and off for Class 3–5 (FR-PROF-08). So
  Class 1–2 cards and questions need audio in both languages; Class 3 content may leave it out,
  and the read-aloud button simply hides (FR-QUIZ-05, once question audio is optional in the
  payload — spec 43).
- **Placeholders.** The assistant writes placeholder URLs
  (`https://placeholder.kidlearn.invalid/...`); the AI Queue refuses to approve a job while
  anything still points at one (`review/blockers.ts`). `request_narration` and
  `request_illustrations` run on the server's own keys (`GOOGLE_TTS_API_KEY`, and an image
  provider key — Gemini or OpenAI) — a Gemini app subscription is not one of them, so without
  those keys neither works. A generated quiz clip is stored on the question's translation and does
  not rewrite the placeholder URL inside the question, so that blocker still needs the URL
  replaced by hand.

So one Class 1 lesson is roughly **4 cards (2–3 pictures, the rest diagrams) + card and question
audio in two languages**; a Class 3 lesson is mostly pictures. Size the week for it:

- Record audio yourself (Voice Memos / QuickTime → `.m4a`, accepted), or use
  `request_narration` for card and story narration if the server has TTS — Google's Bangla voice
  is serviceable for reading-level text.
- Make pictures in the Gemini app (§6.7) and upload as **PNG** — the media library rejects SVG.
- **Reuse pictures.** Every prompt below tells the assistant to use one shared slug per object
  (`image/shared/mango.png`), so a mango is drawn and uploaded once and picked from the media
  library in every lesson after that.

---

## 2. One-time setup

### 2.1 Turn on MCP and get a token

1. API env: `MCP_ENABLED=true` (production: the SSM parameter — [`runbook.md` "AI assistants over MCP"](./runbook.md#ai-assistants-over-mcp-file-41)).
2. CMS → **AI assistants** → create one token per assistant, named after it
   (`Claude Desktop — <machine>`, `Gemini CLI — <machine>`), **30 days** (the maximum). It is
   shown once — copy it straight into the config below. Separate tokens let you revoke one
   assistant without breaking the other.
3. Note your daily cap on the same page (`MCP_DRAFTS_PER_DAY`, default 30). You will not get
   near it; your bottleneck is review and assets.

### 2.2 Connect Claude Desktop

Needs Node.js installed (`node -v`). Claude Desktop → **Settings → Developer → Edit Config**,
paste the snippet the AI assistants page shows for Claude Desktop (it uses `mcp-remote`),
save, **quit and reopen** Claude Desktop. In a new chat, the tools menu should list `kidlearn`
with its tools (12 today).

Test it: *"Call kidlearn get_authoring_guide and summarise the rules in five bullets."*

When the token expires, create a new one and replace it in the config. Revoke the old one.

### 2.3 Connect Gemini CLI

Gemini CLI runs on your Google account's Gemini plan — sign in with Google when it asks, and
do **not** set `GEMINI_API_KEY` in that terminal, or it bills the API key instead.

1. Install: `npm install -g @google/gemini-cli` (needs Node.js), then run `gemini` once and
   choose **Sign in with Google**.
2. Copy the **Gemini CLI** command from CMS → AI assistants and run it in a terminal. It has
   this shape:

   ```bash
   gemini mcp add --scope user --transport http \
     --header "Authorization: Bearer klat_YOUR_TOKEN" \
     kidlearn https://api.kidlearn.net/mcp
   ```

   `--scope user` writes it to `~/.gemini/settings.json`, so it loads in every directory. The
   result is the same as adding this by hand:

   ```json
   {
     "mcpServers": {
       "kidlearn": {
         "httpUrl": "https://api.kidlearn.net/mcp",
         "headers": { "Authorization": "Bearer klat_YOUR_TOKEN" }
       }
     }
   }
   ```

   `httpUrl`, not `url` — Gemini CLI reads `url` as an SSE endpoint, which `/mcp` is not.
   Leave `trust` off: Gemini CLI then asks before every tool call, which is your last look
   at a submission before it lands in the queue.
3. Check: `gemini mcp list` in the shell, or `/mcp` inside Gemini CLI — `kidlearn`, connected,
   with its tools listed.
4. Make a folder `~/kidlearn-content/`, put a copy of this file in it, and save §6.1 as
   `GEMINI.md` there. Gemini CLI loads `GEMINI.md` from the folder it starts in — that is its
   Claude Project. Always start it with `cd ~/kidlearn-content && gemini`.

Test it: *"Call kidlearn get_authoring_guide and summarise the rules in five bullets."*

Start a fresh session per lesson (`/clear`, or quit and restart), for the same reason as in
Claude.

### 2.4 Create a Claude Project

Create a Project called **KidLearn Content Studio**. Paste §6.1 into its instructions and upload
this file. Start **every** content chat inside this project — it keeps the rules loaded without
spending a message on them.

Start a **new chat per lesson or story**. Long chats use your plan's usage allowance much
faster, because every message re-reads the whole conversation.

### 2.5 Set up NotebookLM and a Gemini Gem

**NotebookLM — one notebook per subject** (Bangla, English, Mathematics, Primary Science,
Bangladesh & Global Studies). Add as sources: this file, and the **NCTB textbook for each class**
you are writing for — *Amar Bangla Boi*, *English for Today*, *Prathomik Gonit*, *Prathomik
Bigyan*, *Bangladesh o Bishwaparichay* — as the PDFs NCTB publishes, plus the teacher's guide
where there is one and any lesson notes of your own. NotebookLM answers only from its sources and
cites them, which is what keeps a lesson aligned with the book the child carries to school. Do not
use its Audio Overviews for children — they are a two-host podcast, not narration.

**Gemini app — a Gem called KidLearn Pictures.** Gemini → Gems → New Gem, and paste the style
block from §6.7 as its instructions, so every picture comes out in the same style.

### 2.6 Which assistant writes what

Both Claude and Gemini CLI submit into the same AI Queue, and each job records which assistant
sent it. The server's own pipeline routes lessons, explainer cards and stories to Claude and
quizzes to Gemini, because that is where each does best — a sensible default for you too. But
keep score: for the first two weeks, write a few lessons with each, note which drafts you reject
and what the **AI review report** (spec 47) on each job flagged, and then settle on one per
content type from what you saw, not from impressions.

---

## 3. Curriculum to create in the CMS first

MCP tools only *read* subjects and topics, they never create them. The seed (spec 42)
creates the five NCTB subjects for Class 1–5 and every topic below, published, from
`packages/db/prisma/curriculum.ts` — change a row here and there together. Create any further
topic in CMS → Curriculum before writing content for it, with its Bangla name and its classes.

**Topics are NCTB chapters.** The table is the phase 1 plan and groups chapters; before you
publish lessons under a topic, check its name and class against the current edition of that
class's NCTB textbook, and use the book's own chapter name in Bangla.

| Subject | World | Topic (en) | Topic (bn) | Slug | Classes |
| --- | --- | --- | --- | --- | --- |
| Bangla | Jungle | Letters and vowel signs | বর্ণ ও কার-চিহ্ন | `bangla-letters` | 1, 2, 3 |
| Bangla | Jungle | Words and meanings | শব্দ ও অর্থ | `bangla-words` | 1, 2, 3 |
| Bangla | Jungle | Reading and understanding | পড়ি ও বুঝি | `bangla-reading` | 1, 2, 3 |
| English | Jungle | Letters and sounds | বর্ণ ও ধ্বনি | `english-letters-sounds` | 1, 2, 3 |
| English | Jungle | Words | শব্দ | `english-words` | 1, 2, 3 |
| English | Jungle | Sentences | বাক্য | `english-sentences` | 1, 2, 3 |
| Mathematics | Ocean | Numbers | সংখ্যা | `math-numbers` | 1, 2, 3 |
| Mathematics | Ocean | Addition and subtraction | যোগ ও বিয়োগ | `math-add-subtract` | 1, 2, 3 |
| Mathematics | Ocean | Multiplication and division | গুণ ও ভাগ | `math-multiply-divide` | 2, 3 |
| Mathematics | Ocean | Shapes and measurement | আকৃতি ও পরিমাপ | `math-shapes-measure` | 1, 2, 3 |
| Primary Science | Space | Living and non-living things | জীব ও জড় | `science-living-things` | 3 |
| Primary Science | Space | Plants | উদ্ভিদ | `science-plants` | 3 |
| Primary Science | Space | Food, water and health | খাদ্য, পানি ও স্বাস্থ্য | `science-health` | 3 |
| Bangladesh & Global Studies | Jungle | Me and my family | আমি ও আমার পরিবার | `bgs-family` | 3 |
| Bangladesh & Global Studies | Jungle | Our school and its rules | আমাদের বিদ্যালয় | `bgs-school` | 3 |
| Bangladesh & Global Studies | Jungle | Our country | আমাদের দেশ | `bgs-our-country` | 3 |

Publish the topics (student queries show `published` only). Social Skills is no longer a subject:
sharing, respect, hygiene and safety live in Bangladesh & Global Studies and in story morals (§5).

---

## 4. The lesson plan — 35 lessons, phase 1

One lesson per topic per class. Each row is a ready **lesson focus** — paste it into §6.3.
The "then" column is how the topic continues once phase 1 is live and tested.

### How the classes differ

Put the matching column into every prompt; it is what makes a Class 1 lesson feel different from
a Class 3 one. Class 4–5 get their own columns in phase 2.

| | Class 1 (6–7) | Class 2 (7–8) | Class 3 (8–9) |
| --- | --- | --- | --- |
| One idea per lesson | 1 new thing | 1–2 related things | a small skill with a rule (carry, borrow, sort, explain why) |
| Sentence length (written) | ≤ 8 words, everyday words | ≤ 10 words | ≤ 14 words, one new term per card at most |
| Explainer cards | **3–4**, ≤ 30 words each | **4–5**, ≤ 45 words each | **5–6**, ≤ 60 words each |
| Card visuals | a picture or diagram on every card | same | a diagram or labelled picture wherever it explains better than words |
| Read-aloud | on by default — every card and question needs audio (en + bn) | on by default — same | off by default — audio optional |
| Quiz served to the child | **5** questions | **6** | **6–8** |
| Quiz pool to write | about 8, at least two of each difficulty | about 9 | about 10–12 |
| Hints | 1 per question, pointing at the picture or the card | 1–2 | 2: the first a nudge, the second shows the first step |
| Formats | `picture_select`, `mcq` with picture options, 3-pair `match_pair` | all four, 3–4 options | all four, `drag_answer` with full sentences, 4 options |
| Number range | to 20; add and take away within 10 | to 100; two-digit add and subtract; tables of 2, 5, 10 | to 1000; carrying and borrowing; × and ÷ facts to 10 |
| Bangla reading | letters, simple words | words with কার-চিহ্ন, short sentences | যুক্তবর্ণ, short passages |
| Joy | a "can you find…?" game, a silly mix-up to fix | a puzzle, a pattern to finish | a challenge, "be a detective", a surprising true fact |

The quiz pool exists because the server picks each child's mix from the difficulty tags and their
recent accuracy (FR-QUIZ-10); the final pool size is set in spec 48 — adjust the row when it is.

### Bangla (Jungle World)

| Topic | Class 1 | Class 2 | Class 3 | Then |
| --- | --- | --- | --- | --- |
| Letters and vowel signs | স্বরবর্ণ অ, আ, ই, ঈ — ছবি দিয়ে চেনা ও শব্দের শুরুতে খোঁজা | কার-চিহ্ন া, ি, ী দিয়ে শব্দ পড়া | যুক্তবর্ণ ক্ষ, ঙ্গ, ন্ত — ভেঙে পড়া ও শব্দ চেনা | C1 the remaining স্বরবর্ণ, then ব্যঞ্জনবর্ণ in groups; C2 the remaining কার-চিহ্ন; C3 more যুক্তবর্ণ |
| Words and meanings | পরিবারের মানুষদের নাম: মা, বাবা, ভাই, বোন | বিপরীত শব্দ: বড়–ছোট, দিন–রাত | সমার্থক শব্দ: সূর্য, রবি, দিবাকর | C1 colours and fruits; C2 action words; C3 one word, two meanings |
| Reading and understanding | ছোট বাক্য পড়া: "আমি স্কুলে যাই।" | ছোট অনুচ্ছেদ পড়ে প্রশ্নের উত্তর | একটি ছোট গল্প পড়ে মূল ভাব বলা | a short ছড়া each class |

### English (Jungle World)

| Topic | Class 1 | Class 2 | Class 3 | Then |
| --- | --- | --- | --- | --- |
| Letters and sounds | Capital and small letters A to E and their sounds | Short vowel sounds: cat, bed, pig, dog, sun | The sounds sh, ch and th | C1 F–Z in groups of five; C2 long vowels; C3 silent letters |
| Words | Colour words and number words one to ten | Action words: run, jump, read, eat | Describing words: big, small, happy, tired | C1 classroom things; C2 food words; C3 opposites |
| Sentences | "This is a …" and "I am …" | Asking with "What" and "Where" | Simple present: "I go to school every day." | C2 "Can you …?"; C3 a short letter to a friend |

### Mathematics (Ocean World)

| Topic | Class 1 | Class 2 | Class 3 | Then |
| --- | --- | --- | --- | --- |
| Numbers | Counting and writing numbers 1 to 20 | Numbers to 100: tens and ones | Numbers to 1000: place value | C1 to 50; C2 comparing with > and <; C3 odd and even |
| Addition and subtraction | Adding within 10 with objects | Adding two-digit numbers with carrying | Subtracting three-digit numbers with borrowing | C1 taking away within 10; C2 subtraction with borrowing; C3 word problems |
| Multiplication and division | — | Multiplication as equal groups: tables of 2, 5 and 10 | Division as sharing equally | C2 tables of 3 and 4; C3 the link between × and ÷ |
| Shapes and measurement | Circle, triangle, square and rectangle around us | Measuring length in centimetres | Telling the time to the hour and half hour | C1 longer and shorter; C2 Bangladeshi coins and notes; C3 days, weeks and months |

### Primary Science (Space World) — Class 3

| Topic | Class 3 | Then |
| --- | --- | --- |
| Living and non-living things | What makes something living: it grows, breathes, needs food | animals and their young |
| Plants | Parts of a plant and what each part does | what plants need to grow |
| Food, water and health | Healthy food and why we drink clean water | keeping our body clean |

### Bangladesh & Global Studies (Jungle World) — Class 3

| Topic | Class 3 | Then |
| --- | --- | --- |
| Me and my family | My family and the people who help us every day | families everywhere in the world |
| Our school and its rules | Rules at school and why we follow them | being a good friend |
| Our country | Our flag and national symbols: the water lily, the magpie robin, the jackfruit | Bangladesh's seasons and rivers |

**Order to write them in:** all Class 1 lessons first, then Class 2, then Class 3. Class 1
lessons create the most pictures that later classes reuse (fruit, family, everyday objects), so
you build the image library once, early.

---

## 5. Stories — 6, phase 1

Stories carry the morals that used to be Social Skills. Set them in the three worlds and **reuse
each world's existing characters** (`list_characters`) so the illustrations stay consistent. If a
world has no characters yet (Space is new), let the first story declare them and promote them to
character sheets from the job (AI Queue → job → promote characters).

| World | Theme (paste as `theme`) | Classes | Pages | Ties to |
| --- | --- | --- | --- | --- |
| Jungle | Taking turns on the swing makes playtime fun for everyone | 1, 2 | 6–8 | sharing |
| Jungle | Telling the truth after breaking a friend's clay pot | 2, 3 | 8–10 | honesty |
| Ocean | Counting shells with a friend and sharing them fairly | 1, 2 | 6–8 | Numbers, division |
| Ocean | Helping a lost little crab find its way home | 1, 2 | 6–8 | kindness |
| Space | A curious robot learns why plants need sunlight and water | 2, 3 | 8–10 | Plants |
| Space | Trying again after the model rocket falls over | 2, 3 | 8–10 | perseverance |

Class 1 pages carry 1–3 short sentences; Class 3 pages 3–5. One illustration per page. Keep it
to **one story per week** until the picture pipeline (§6.7) is comfortable.

---

## 6. The prompts

Replace `{{…}}`. Paste one prompt per new chat — inside the Claude Project, or in a fresh Gemini
CLI session started in `~/kidlearn-content/`. §6.1–6.6 work unchanged in either assistant.

### 6.0 Lesson brief (NotebookLM)

Optional, but it makes §6.3 far better. Run in the subject's notebook, then paste the answer
into §6.3's `Brief:` line.

```text
Write a short lesson brief for KidLearn, for Bangladeshi children in Class {{2}} (age {{7–8}}),
from these sources only — mainly the NCTB textbook for that class.

Subject: {{Mathematics}}
Topic (NCTB chapter): {{Addition and subtraction}}
Lesson focus: {{Adding two-digit numbers with carrying}}

Give me, in under 250 words:
- the one thing the child should be able to do after the lesson;
- how the NCTB book teaches it: the method, the order of steps, and the exact terms it uses,
  in English and Bangla;
- the words to teach, in English and Bangla, as the textbook and a Bangladeshi teacher say them;
- three everyday examples a child in Bangladesh sees at home, at school or at the market;
- one common mistake children this age make with it;
- which page or chapter of which source each point comes from.
```

### 6.1 Project instructions (paste once into the Claude Project, and save as `GEMINI.md`)

```text
You are the content writer for KidLearn, a learning app for Bangladeshi children in Class 1 to
Class 5 (ages 6–10), following the NCTB primary curriculum, in English and in Bangla. Children
read the text themselves; any card or question can also be read aloud to them.

Always work through the kidlearn MCP tools:
- Call get_authoring_guide at the start of every chat and follow it exactly.
- Find every id with list_curriculum or list_characters. Never invent an id.
- Before writing quiz questions, call get_quiz_format_schema for each format you will use.
- Submit with submit_lesson_draft, submit_story_draft or submit_quiz_questions. If the tool
  returns validation errors, fix only those fields and submit again.
- Always pass a clientRequestId in the form {{subject}}-{{topic-slug}}-c{{class}}-{{nn}}, e.g.
  math-add-subtract-c2-01. Reuse the same id when you retry the same piece of content.

What a lesson is:
- An intro: the mascot greets the child and says, in one or two sentences, what they will learn.
- 3–6 explainer cards that teach the idea step by step. Each card has a title, a short body
  (word limit from the class table), and EITHER a diagram OR a picture. Use a diagram
  (number-line, ten-frame, fraction-bar, labelled-image, bar-chart) whenever the idea is a
  quantity, an order or a part of something; use a picture for things and scenes. A card may
  name one keyTerm — the new word it teaches.
- A quiz pool: every question tagged easy, medium or hard, with 1–2 hints. A hint helps the child
  think — it points at a card, a picture or the first step. It never contains the answer.

How to write so children learn and enjoy it:
- Teach what the NCTB book teaches, with its method and its terms. If the brief says how the book
  does it, do it that way.
- Be correct. Check every number, sum, answer and fact twice. If you are not sure a fact is true,
  leave it out.
- Talk to one child, warmly and with respect — they are at school now, not babies.
- One idea per card. Short sentences. Everyday words; a new word is introduced once, explained,
  then used again.
- Use things a child in Bangladesh sees every day: home, school, the market, rice, mangoes,
  rickshaws, rivers, rain. No brands, no religious or political content, nothing scary.
- A wrong answer is "Let's look again!", never a scolding.
- Bangla must read like a Bangladeshi teacher writing for a child, not a translation. Use plain
  চলিত ভাষা, never সাধু ভাষা. For a Bangla or English subject lesson, the lesson teaches that
  language; follow the textbook's spelling.

Pictures and audio (very important — a person makes every one):
- Every image URL is https://placeholder.kidlearn.invalid/image/shared/<object>.png, where
  <object> is a short English noun for the picture: mango, plant-parts, rickshaw, three-shells.
  The same object always uses the same name, in every lesson, so one picture is reused.
- Every image needs alt text in both languages and a picture description saying exactly what to
  draw — the count, the colours and the labels matter.
- Audio: for Class 1 and 2 every card and question has audio in both languages, with URLs
  https://placeholder.kidlearn.invalid/audio/<en|bn>/<clientRequestId>-<card or q><n>.m4a
  For Class 3 to 5, leave audio out unless I ask for it.
- Use as few distinct pictures as the lesson allows. Prefer a diagram, then a picture already used.

Before you submit anything, check it against the class table I give you and tell me in one
line what you checked. After a successful submit, give me the jobId and a production sheet:
every audio clip (file name + the exact words to record, in each language) and every
picture (file name + what to draw).
```

### 6.2 Start of session — what exists

```text
List the KidLearn curriculum: every subject and topic with its id, its classes and how many
lessons it has, and the worlds. Then list my drafts that are awaiting review or were rejected.
Show it as one short table. Do not write anything yet.
```

### 6.3 One lesson (the prompt you will use most)

```text
Write one KidLearn lesson and submit it as a draft.

Subject: {{Mathematics}}
Topic: {{Addition and subtraction}}
Class: {{2}}
Lesson focus: {{Adding two-digit numbers with carrying}}
World: {{Ocean}} (use its characters as the mascot's friends where it fits)
Languages: en, bn
clientRequestId: {{math-add-subtract-c2-01}}
Brief: {{paste the §6.0 NotebookLM brief, or delete this line}}

Class rules for Class {{2}}:
{{paste the Class 2 column from §4 "How the classes differ"}}

Steps:
1. Call get_authoring_guide and list_curriculum, find the ids.
2. Call get_quiz_format_schema for each format you will use.
3. Show me the lesson in plain text first, in both languages:
   - the intro;
   - each explainer card: title, body, keyTerm if any, and its diagram (kind and values) or the
     picture description;
   - each question with its correct answer, difficulty and hints.
4. Check it: card count and word limits from the class rules; every answer recomputed; no hint
   gives the answer away; at least two questions of each difficulty; and "would a
   {{7}}-year-old understand every card on their own?". Improve anything that fails.
5. Submit with submit_lesson_draft. Fix any validation errors and resubmit.
6. Give me the jobId and the production sheet.
```

> Step 3 shows you the lesson before it is submitted. If something feels off, say so then — a
> fix before submitting costs one message; a reject costs a whole cycle.

### 6.4 Quiz for an existing lesson

Use when you authored a lesson by hand, or a lesson's quiz was too easy or too hard.

```text
Write a pool of {{9}} quiz questions for the existing lesson {{lesson title or id}}, Class {{2}},
and submit them with submit_quiz_questions. clientRequestId: {{english-words-c2-01-quiz}}.

1. Call get_lesson and read its explainer cards. Every question must be answerable from them.
2. Use at least three different formats. Fetch each format's schema first.
3. Tag every question easy, medium or hard — at least two of each. Easy checks the card's main
   idea directly; hard asks the child to use it in a new example.
4. Give every question {{1–2}} hints. The first points the child back to the right card or
   picture; a second may show the first step. No hint may contain the answer.
5. Show me the questions in plain text with difficulty and hints, then submit, then give me the
   production sheet.
```

### 6.5 One story

```text
Write one KidLearn story and submit it with submit_story_draft.

World: {{Space}}
Classes: {{CLASS_2, CLASS_3}}
Theme: {{A curious robot learns why plants need sunlight and water}}
Pages: {{9}}
Languages: en, bn
clientRequestId: {{story-space-plants-01}}

1. Call list_characters for this world. Use its existing characters, copying their
   visualDescription exactly, and add at most one new character.
2. Each page: {{2–4}} sentences at the youngest class's reading level. Give it a line the child
   will want to read aloud, repeated on at least three pages.
3. The problem appears by page 3, is solved by the characters themselves, and the story ends
   happily. Show the moral, never say "you should". If the story teaches a fact, the fact is true.
4. Every illustrationPrompt names the characters on the page, describes one clear scene, and
   ends with "clean children's book illustration, flat colours, full scene, no text".
5. Show me the story in plain text, then submit, then give me the production sheet: one row
   per page with the illustration prompt, and the narration text per language.
```

### 6.6 Fix a rejected draft

```text
Call get_draft_status for job {{jobId}}. Read the reviewer's rejection reason, then write a
corrected version that fixes exactly that and keeps everything else that was good. Show me
what you changed, then submit it with a new clientRequestId ({{old id}}-v2).
```

### 6.7 Make the pictures (PNG)

Use the **KidLearn Pictures** Gem in the Gemini app (§2.5). Its image model draws far better
illustrations than an assistant writing SVG by hand. Paste this block as the Gem's instructions
once:

```text
You draw pictures for KidLearn, a learning app for Bangladeshi children aged 6–10. Every
picture, so they all match: clean modern children's-book illustration, flat colours, clear
outlines, accurate proportions, friendly but not babyish — a ten-year-old should not feel talked
down to. Everyday Bangladeshi settings and people where there is a setting. Plain light
background, square. No text, letters or numbers unless the description asks for a label, and
then exactly that label, spelled exactly as given. Never scary, never branded, nothing religious
or political. Draw exactly what the description says — the count, the colours, the parts and
the labels are what the child is learning from.
```

Then, in the Gem, one message per picture, straight from the production sheet's picture rows:

```text
{{plant-parts}}: {{a young mango plant in soil, cut away to show the roots, with stem, leaves and one flower}}
```

Check each picture against its row before downloading — a card about the parts of a plant fails
if the roots are missing, and a counting picture fails if the count is wrong. Ask the Gem for
labels only when the card needs them, and check every label's spelling, in Bangla especially:
image models misspell. When the text matters, prefer an unlabelled picture and let the card's
`labelled-image` diagram put the labels on in the app. Download it, rename it to the sheet's file
name (`plant-parts.png`) and skip any name already uploaded. Before your first batch, check one
download for a visible Gemini watermark; if your plan adds one, crop it out or use the fallback
below.

**Fallback — Claude.** For simple shapes, letters, numbers and clock faces, where a vector drawing
is exact (`red-triangle`, `clock-half-past-three`), Claude can draw them: in the Claude Project,
with file creation turned on (Settings → Capabilities), ask it to draw each row as SVG in the
style above, convert each to a 1024×1024 PNG with code, and give you the files.

Upload the PNGs in CMS → Media, then pick them in the card and question editors.

Keep a running list of uploaded picture names (a note, or the media library's search) — it is
what keeps you from drawing a mango twice.

### 6.8 Record the audio

Only Class 1–2 content needs it by default, plus any Class 3 lesson where you chose to add it. No
prompt needed: read each line of the production sheet into Voice Memos, one file per line, named
as the sheet says. Quiet room, phone 20 cm away, read at a teacher's pace, not a toddler's.
Record all English lines, then all Bangla lines; it is faster than switching. Or, if the server
has TTS, ask the assistant to call `request_narration` for the draft and listen to every clip in
the AI Queue before approving.

---

## 7. Reviewing in the AI Queue

Open the job and check, in this order. Reject with a specific reason — the assistant reads it (§6.6).

1. **Read the AI review report first** (spec 47). It lists where a second model thinks the draft
   is wrong — wrong answer keys, unnatural Bangla, a card above the class level. Check every issue
   it raises, then review everything else anyway: a high score is not a check, and a report marked
   *skipped* means nobody but you has looked.
2. **Correct.** Recompute every answer and every number on every card. Check science and BGS facts
   against the NCTB book, not memory.
3. **NCTB fit.** Does it teach what the chapter teaches, the way the book teaches it, with the
   book's terms? A different method confuses a child who learns the book's way in class.
4. **Class fit.** Card count, words per card, sentence length, number range and question count
   match §4. Read one card as a child of that age would — can they understand it without help?
5. **Bangla.** Natural চলিত, the way a teacher writes for a child, spelled as the textbook spells.
   Not a word-for-word copy of the English.
6. **Cards.** Each card's picture or diagram shows exactly what its text says; diagram values are
   right (a ten-frame for 7 has 7 counters); the cards build in order.
7. **Hints and difficulty.** No hint gives the answer away. Easy is genuinely easy, hard genuinely
   asks for more; at least two of each.
8. **Safety.** Nothing scary, sad, dangerous, religious, political or branded.
9. **Joy.** Is there one moment a child would enjoy — a surprising fact, a puzzle, a mix-up to
   fix? If not, reject with "needs one playful moment — a puzzle, a fun fact or a mix-up to fix".
10. **Assets.** Replace every placeholder in the card and question editors (pictures; audio for
    Class 1–2). Approve stays blocked until the last one is gone.
11. **Activity.** Add one in the lesson editor if the lesson needs a hands-on step: `trace` for
    Bangla and English letters and numbers, `drag_drop` for sorting and place value, `match` for
    words and pictures, `puzzle` for shapes.
12. **Approve**, then play it on a phone or tablet as a child would — once with read-aloud on.

---

## 8. Weekly rhythm

| Week | Write | Assets | Goal |
| --- | --- | --- | --- |
| 1 — pilot | 3 Class 1 lessons (Bangla, English, Mathematics) + 1 story | everything, to learn the pipeline | Play them with a real Class 1 child. Fix the §6.1 instructions from what you see |
| 2 | remaining Class 1 lessons | builds most of the shared picture library; most audio | Class 1 complete (9 lessons) |
| 3 | 10 Class 2 lessons + 1 story | mostly reused pictures, new audio | Class 2 complete |
| 4 | Class 3 Bangla, English, Mathematics (10) + 1 story | pictures only — Class 3 audio is optional | |
| 5 | Class 3 Science and BGS (6) + 1 story | new pictures for Space World | Class 3 complete — 35 lessons, phase 1 done |
| 6+ | the "Then" column, 2–3 stories a week; Class 4–5 when phase 2 opens | | |

A sustainable day: **3 lessons written, reviewed and asset-complete.** Writing takes minutes;
checking answers against the textbook and making the pictures take the hour.

Claude and Gemini plans both have usage allowances that reset over time. If you hit one,
switch to the other assistant — the prompts are the same — or to recording and uploading
assets, which uses neither.

### Watch for after launch

- A lesson children skip or fail repeatedly (CMS → Analytics) — rewrite its cards first, then its
  quiz with §6.4. If children often need the second hint, the card did not teach it.
- Questions every child gets right, or wrong — their difficulty tag is probably wrong; retag them.
- A topic finished fast — write its "Then" lessons next.
- A picture used in five or more lessons — it is your mascot material; make it beautiful.
