---
name: create-content
description: Use when making or changing any kidlearn learning content, even when the owner gives only a topic or a name — lessons from a textbook, continuing a book, a lesson with its cards, activity and quiz, a puzzle, or a story — for the local database, or when adding a subject or its home-page card. It chooses which content agents to use. Trigger on "create the content for this book", "continue the content", "make the next lesson", "what is done and what is next", "write a lesson", "make a quiz", "make it more fun", "new story", "Aesop's stories", "a story about honesty", "update the story", "change this lesson", "fix this question", "redraw the pictures", "new subject", "subject card", or when fixing a file that `pnpm content:load` refused. Never publishes and never sends anything to production.
---

# Create kidlearn content

You write one JSON file, load it into the **local** database as a draft, check it, and hand it to the owner. The whole
journey, and what happens after you, is in
[`document/content-authoring-playbook.md`](../../../document/content-authoring-playbook.md).

**Given a request, start with [`requests.md`](requests.md).** It says what kind of content a few words mean, which agent makes it,
and how to go from a topic such as "Aesop's stories" to a finished draft.

**Making content from a textbook, or asked to "continue" or "make the next lesson"? Follow
[`textbook-lessons.md`](textbook-lessons.md) first.** It finds what is already done and what comes next, across sessions.

**Changing a lesson or story that already exists? Follow [`update-content.md`](update-content.md) first.** It keeps the owner's
admin panel edits from being overwritten.

**A new subject, or a new class for one, starts with its cards:** follow [`subject-cards.md`](subject-cards.md) first.

**Changing the process itself** (a command, a step, who does what)? In the same change, update the owner's guide,
`apps/web/features/admin/guide/LocalContent.tsx` (shown at `/admin/guide`), and the playbook. Do it without being asked.

## Never

- **Never publish.** Do not change any `status`, in the admin panel, through the API or in the database. The one exception is
  `content:load --to-draft`, for content you were asked to change ([`update-content.md`](update-content.md)).
- **Never run `pnpm content:push --apply`,** and never ask for or handle the production database address.
- **Never add `--replace` without the owner's yes** unless you created that draft in this conversation, or were asked to
  change it and `pnpm content:diff` shows none of their edits would be lost.
- **Never run `pnpm content:publish`.** The owner runs it after checking the content; give them the command.
- Never write into the database directly. `content:load` is the only way in, because it is what checks the file.

## Steps

1. **Find the place.** For a textbook lesson it is in its book's plan, `content-doc/<book>/plan.md`. For
   anything else, the playbook's §3 lists every subject and topic slug, §4 the planned lessons, §5 the
   planned stories. If the request fits no topic, say so, suggest one, and wait for the owner's yes to it. Then create it yourself ("Create a topic", below). A textbook topic in an approved plan needs no second yes.
   If it needs a new subject, do [`subject-cards.md`](subject-cards.md) before any lesson.
2. **Read the class rules** in `apps/server/src/scripts/content/class-rules.ts`. A lesson for several classes is held to
   the youngest one's.
3. **Read the matching example:** [`examples/lesson.json`](examples/lesson.json) or
   [`examples/story.json`](examples/story.json). They show the format only. Do not load them, and do not copy their
   content.
4. **Write** `content/drafts/<slug>.json`.
5. **Load it:** `pnpm content:load content/drafts/<slug>.json`. It lists every problem at once; fix them all, then load
   again.
6. **Check it yourself** (below). Correct the file and reload with `--replace`; it is your own draft.
7. **Hand it over.** Give the owner the link the command printed, and show every question with its answer. Say what you
   are unsure of: a fact, a Bangla word, a method you could not check against the textbook. Say that nothing is
   published.

## Create a topic

You do this, not the owner (their rule, 2027-01-01), in the built-in browser, on the **local** site only:

1. Open `http://localhost:3000/admin/curriculum`, choose the class, then the subject, then **New** under Topics.
2. Fill in the slug from the plan, the internal name, the English name, the Bangla name and the classes. For a Bangla or English textbook, its one name
   goes in both name boxes.
3. Press **Create draft**, and check that the topic is in the list as a draft. It stays a draft: the owner publishes it.

If the site is not running, start it. If the admin sign-in is missing, ask the owner to sign in there; never type a password. Never create a topic
on the live site: `content:push` takes it there.

## The files

The Zod schemas in `packages/types/src/` are the format. Every text is `{ "en": "…", "bn": "…" }`, both required. In a Bangla or English
textbook lesson both hold the same text: see "Bangla and English books: one language".

**Lesson** (`"kind": "lesson"`)

| Part | Rules | Schema |
| --- | --- | --- |
| `subject`, `topic` | slugs that already exist; the topic and subject must include every class in `gradeLevels` | — |
| `slug`, `title`, `translations` | the slug is unique in its topic; `introScript` is what the mascot says | `admin-content.schema.ts` |
| `conceptsIntroduced` | `letter:…`, `word:…` or `number:…` | same |
| `explainer.cards` | count and words per card from the class rules; ids unique | `lesson/explainer.ts`, `lesson/diagram.ts` |
| `activity` | one of `drag_drop`, `trace`, `match`, `puzzle`, with an `instruction` | `activity/schemas.ts` |
| `quiz` | see "How many questions" below; each with 1–2 hints of 140 characters at most | `quiz/schemas.ts`, `quiz/pool.ts` |

**Story** (`"kind": "story"`): 6–8 `pages`, a `moral` in each language, a `cover` and a moving `picture` on every page, and a
`quiz` of 4 questions for Class 1 or 5 from Class 2 up, that show what the child learned ([`requests.md`](requests.md), "Did the child learn from it?"). Hints follow the
lesson rules, and the right answer moves about.

**How many questions.** A lesson for several classes follows its youngest. Easy ones come first and hard ones last.

| Youngest class | Questions | Easy, medium, hard |
| --- | --- | --- |
| 1, 2 or 3 | 10 | 3, 4, 3 |
| 4 or 5 | 12 | 4, 4, 4 |

An older lesson with more keeps them all: children's answers belong to them.

**Both languages** for every other subject, and for stories. `content:load` refuses a text that is missing or blank in one language, and one
language copied into the other.

### Bangla and English books: one language

**A Bangla textbook lesson is only in Bangla, and an English one only in English,** for every class. This wins over anything in
these skills and agents that says "both languages".

- It is every text: title, `introScript`, cards, activity, questions, choices, hints, and the `alt` of a picture. No translation or
  meaning in the other language, not even in brackets. The picture gives the meaning.
- The file's format does not change. Write the text once and put **the same text** in `en` and `bn`, so a child sees it whichever language
  their screens use: `"title": { "en": "A and B", "bn": "A and B" }`. Only the top-level `title`, the owner's own label, may be in English in a Bangla lesson.
- Numerals follow the book: ১, ২, ৩ in Bangla, 1, 2, 3 in English. Do not use an app diagram that prints digits: it follows the child's screens.
- `content:load` and `check.mts` refuse a difference in any lesson of subject `bangla` or `english` whose topic starts with `c1-` to `c5-`.
  Older lessons in the wide topics, such as `english-words`, stay as they are.
- An English lesson has no Bangla to lean on. Keep its sentences very short, repeat the same few instructions, and let the picture say the rest.
- Play it, check it and hand it over once, in its own language. Then open it once with the other screen language (`&lang=bn` or `&lang=en`):
  the lesson must read the same.

**Pictures.** Follow [`illustration-guide.md`](illustration-guide.md) for every picture in a lesson, activity, quiz or
story: one idea, a plain light background, dark line, strong natural colour on the main object, nothing decorative. **A story's pages are
whole scenes, gently animated (never video),** made with [`story-art/`](story-art/) as the guide's "Story pictures" says.
Prefer a diagram: it is drawn by the app and always exact. Otherwise give an image that was uploaded
before by its URL, or a picture file by its path, relative to the JSON file. Never invent a URL. If a picture is
needed and there is none, leave it out where the schema allows it and give the owner the guide's brief for it.

**A question about a thing shows that thing, large.** A child who cannot make out the picture cannot answer. In a quiz
`prompt`, write the question, a colon, **one** emoji, then its name, in both languages:

`"en": "What shape is this: 🚪 Door?"`, `"bn": "এটি কোন আকৃতির: 🚪 দরজা?"`

The app takes the emoji out and draws it big above the answers.

- For one thing: exactly one emoji, right after the colon (or first in the prompt), with its name after it. Inside a sentence
  ("Is a 🚪 door…") it stays as small as a letter.
- Choose an emoji that is plainly that thing and shows what is asked. If none does, or the detail matters, turn the
  question round: a `picture_select` with drawn pictures ("Which picture shows a door?").
- Never use an emoji as decoration, and never one that gives the answer away.
- Ask a real question ("What shape is this", "Where does it live"), not "Which one goes with this".
- Keep the words of the question under about 60 characters, and a match or drag label to one or two short words.

**A lesson card that shows things lists them; it never puts an emoji in a sentence.** The app turns such a list into big
coloured tiles, one picture and its word on each. An emoji anywhere else on a card is as small as a letter, and
`content:load` refuses it. Use `"layout": "example"` with no `image` or `diagram`, and write the `body` in one of these forms:

| To teach | `en` | `bn` |
| --- | --- | --- |
| A letter or sound | `A: 🍎 Apple. B: ⚽ Ball. C: 🐱 Cat.` | `A: 🍎 Apple। B: ⚽ Ball। C: 🐱 Cat।` |
| A thing and one fact | `🐦 Bird: nest. 🐝 Bee: hive.` | `🐦 পাখি: বাসা। 🐝 মৌমাছি: মৌচাক।` |
| A group and its example | `Circle: 🪙 Coin. Triangle: 🍕 Pizza slice.` | `বৃত্ত: 🪙 পয়সা। ত্রিভুজ: 🍕 পিৎজার টুকরা।` |
| A name alone | `Red: 🟥. Blue: 🟦.` | `লাল: 🟥। নীল: 🟦।` |

- **Three things on a card is best**, six is the most. More things need another card, not smaller tiles.
- One emoji for each thing, the same ones in the same order in both languages.
- **A thing with no emoji** (Jupiter, a root) is written with none, `Jupiter: the largest planet.`, and its drawing goes in the
  card's `"listImages": [{ "kind": "image", "url": "pictures/…/jupiter.png", "alt": {…} }]`: one for each such thing, in the
  body's order. Use the same drawing the activity and quiz use.
- One or two words for a name, and at most four for its fact, so the words stay large on a phone.
- Nothing else in the `body`: no opening sentence. What the child should do goes in the title or the card before.
- Never write sizes, colours or line breaks. The app chooses them.

**Every lesson has a thumbnail.** The app takes it from the cards: the first image or diagram, else the first emoji. A lesson
whose cards are only words has a blank tile on the subject page, and `content:load` refuses it. For such a lesson, give the first
card (`"layout": "example"`, plain words, no list) one `"emoji"`; the app draws it large above the words too:

`{ "id": "start", "layout": "example", "emoji": "🏙️", "title": {…}, "body": {…} }`

- Choose the one thing that says what the lesson is about, and not the same as another lesson's in that subject.
- If no emoji fits, give the first card an `image` instead.

**Every card in a set has a picture, or none has.** The set is all the options of one question, one side of a match, or
the items or targets of one activity. "🚪 Door", "🥚 Egg" and a bare "Carrom board" looks broken, and a child who cannot
read yet cannot use the third card. `content:load` refuses it.

- Choose the things **after** checking each one can be shown. Write the list, then its picture beside each.
- No emoji for one of them (carrom board, starfish, root, Jupiter)? In this order: use another thing that has one; draw
  it with the kit in `content/drafts/pictures/` and give the card an `image`; or take the pictures off the whole set.
- Never fill the gap with an emoji that is only close (🎲 for a carrom board), and never leave it for later.
- The emoji must not say the answer: ✋ beside "I want to speak" gives away "raise my hand".

**Mark the letter or word that matters.** In "Which word starts with E?" the child must see the E first. Put stars round it,
and the app draws it larger, on a yellow chip:

| `en` | `bn` |
| --- | --- |
| `Which word starts with *E*?` | `*E* দিয়ে কোন শব্দ শুরু?` |
| `What is the opposite of *big*?` | `*বড়* — এর বিপরীত শব্দ কোনটি?` |
| `How much is *25 + 17*?` | `*২৫ + ১৭* = কত?` |

- Do it in **every** quiz `prompt` and activity `instruction` that is about one letter, word, number or sum, and for a new
  word in a card's `title` or `body`. Not in a list card, an option, a hint or a story: `content:load` refuses it there.
- Mark one thing, two at most when the question compares them. If everything is marked, nothing stands out.
- Mark what the question is **about**, never the answer, and the same thing in both languages.
- A question that shows its thing as an emoji after the colon, or that marks nothing ("Match the pairs"), needs no stars.

**A sum told as a story shows its groups.** "2 birds sit in a tree. 3 more come. How many now?" asks a child to read,
imagine and add all at once. Draw the story, so they can see it and count. End the prompt with a colon, then one emoji
for each thing, with ` + ` between the groups and nothing after them but the question mark:

| | Prompt |
| --- | --- |
| Not this | `2 birds sit in a tree. 3 more come. How many now?` |
| `en` | `2 birds sit in a tree. 3 more come. How many now: 🐦🐦 + 🐦🐦🐦?` |
| `bn` | `গাছে ২টি পাখি। আরও ৩টি এল। এখন কয়টি: 🐦🐦 + 🐦🐦🐦?` |

The app shows the words, then two birds, a plus and three birds, large, above the answers.

- Do this for every counting or adding story in Class 1–2 with 10 things or fewer in all. Above that, use smaller numbers, or
  ask the bare sum.
- Each group has exactly the number its words say, in the same order, and the same in both languages. Count them twice.
- Plain counting is one group: `How many apples: 🍎🍎🍎🍎?`
- Taking away ("5 birds. 2 fly away.") shows only the group at the start, `🐦🐦🐦🐦🐦`. Never put ` + ` there.
- Never show the total as its own group, and never write the finished sum: that is the answer.

**Audio.** Leave it out. There is no narration for now.

## Writing for the child

- Teach what the NCTB book teaches, with its method and terms. If you have not seen the page, say so.
- Be correct. Work out every number, sum and answer twice. If you are not sure a fact is true, leave it out.
- Talk to one child, warmly and with respect: they are at school, not babies.
- One idea per card. Short sentences. A new word is introduced once, explained, then used again.
- Use what a child in Bangladesh sees every day: home, school, the market, mangoes, rickshaws, rivers, rain.
- Nothing scary, religious, political or branded. A wrong answer is never scolded.
- Bangla must read like a Bangladeshi teacher writing for a child, not a translation. Plain চলিত ভাষা, never সাধু ভাষা,
  and Bangla numerals in Bangla text.
- In a story, the characters solve the problem themselves. Show the moral; never say "you should".

## Check before handing over

- Every answer recomputed, and exactly one option correct.
- Every question answerable from the cards.
- No hint contains the answer. Put the correct option in different positions.
- Easy asks for the card's idea directly; hard asks the child to use it.
- Each diagram shows what its card says: a ten-frame for 7 has 7 counters.
- Go through every set of cards one by one: no card is bare beside cards with pictures, in both languages.
- Every counting or adding story shows its groups after the colon, and they match the words in both languages.
- Every question about a thing shows it with one emoji after the colon, or as a picture answer. Look at it on a phone width.
- Every question about one letter, word, number or sum has it marked with stars, the same in both languages.
- Every emoji on a lesson card is in a list and shows as a big tile. Look at each at phone width: the Next button is on the screen.
- The lesson has a thumbnail that says what it is about: open its subject page and look, once the owner has published it.
- Every picture passes the guide's check, and no quiz picture gives its answer away.
- Every story page has a colourful moving picture that shows what its words say, and gives nothing away early.
- English and Bangla say the same thing; in a Bangla or English textbook lesson, no word of the other language is anywhere.
