# Class 1 Bangla: content plan

**Status:** approved 2027-01-01

**Book:** *আমার বাংলা বই, প্রথম শ্রেণি*, 2026 school year, Bangla only. 54 short পাঠ on 80 pages, all read.
`class-1-bangla-2026.pdf` in this folder; PDF page = book page + 9.

**Pages to cover:** 1–80

**Makes:** 13 topics, 63 book lessons and 7 Puzzle Time lessons.

What is done and what is next: `PROGRESS.md` in this folder, made by `node .claude/skills/create-content/status.mjs --save`. Never write progress
here. The rules for every book are in `document/content-plan.md`; this page adds only what is special to this one.

---

## Decisions already made

Do not ask the owner about these again.

| Decision | Since |
| --- | --- |
| A topic is a group of neighbouring পাঠ, in the book's order, because a পাঠ is often one page | 2027-01-01 |
| Three new letters in a lesson at most. The book gives up to five at once | 2027-01-01 |
| About 60 short sound clips are wanted (50 letters, 10 signs), recorded by the owner. Until a letter has one, its lesson asks the child to say it with a grown-up | 2027-01-01 |
| No lines from the poems of Sufia Kamal, Shamsur Rahman, Jasimuddin or Nazrul: they are probably still in copyright. The child reads the page in their own book, and we play with its words in sentences of our own. The folk rhyme on page 11 and Rabindranath's *ছুটি* may be quoted | 2027-01-01 |
| The Liberation War is told calmly: the two dates, what মুক্তিযোদ্ধা and শহিদ mean, the flag, the Shaheed Minar. No guns, attack or burning. The owner reads that lesson line by line | 2027-01-01 |
| Bangla only. No English anywhere in these lessons, titles and hints included. The English names below are labels for the owner | 2027-01-01 |
| `demo-vowels` goes back to draft when Chapter 3 is live. The owner does it | 2027-01-01 |

## To decide

Nothing now.

---

## The shape of a lesson

A letter lesson:

| Step | What it does |
| --- | --- |
| Hello | A friend has lost a letter, or found a thing whose name starts with it |
| Cards | One letter a card: the letter large, its picture and word. The last card puts the letters side by side |
| Activity | **Trace** one letter, in the stroke order the book prints. A trace holds one shape, so the other letters get a match or a drag |
| Quiz, easy | Which picture starts with this letter? Which one is this letter? |
| Quiz, medium | The letter in a new word, or in the middle or at the end of one |
| Quiz, hard | Its look-alike, the odd one out, or a silly mistake to fix |

- **Ask only for what has been taught.** The book's words use signs long before it teaches them (ঠোঙা on page 32, ো on page
  44). Until a sign is taught, its word always has a picture, and a question asks only about the letter.
- **Count what can be read.** From Chapter 9 a child reads whole words, so every word they must read uses only the letters and
  signs so far. Joined letters wait for Chapter 11.
- **Look-alikes come back on purpose:** ব র, ড ড়, ঢ ঢ়, য য় ষ, ঘ ধ, খ থ, ত ৎ, ই ঈ, উ ঊ.
- **The same sound, another letter** (শ ষ স, ন ণ, জ য, ই ঈ): never ask a child to choose by sound. Show the word.
- **Only Bangla,** instructions too, whatever language the child's screens use.
- **Our friends, not the book's.** Moni, Tutu, Bholu and Kuti, never Tuli, Rafi, Mili and Avi.

## Puzzle Time

| No. | Kind of thinking |
| --- | --- |
| 1 | Put pictures in order, odd one out. No letters yet |
| 2 | Clues to a vowel, the vowel missing from a row |
| 3 | The letter or sign missing from a word |
| 4 | One sign changes a word into another |
| 5 | Unscramble a word; find the letter that is not its twin |
| 6 | ধাঁধা: who am I? Written new, answered from words already read |
| 7 | Word chains, hidden words, and everything once more |

## Where to improve on the book

| Page | Issue | What we do |
| --- | --- | --- |
| 14 | The tiger carries the boy off and he is never found | He climbs a tree and is safe; the cows have run away. He says sorry. The lesson about lying stays |
| 67 | A man aims an arrow at the dove | A net, and the ant's bite makes him drop it |
| 16, 46 | The book writes both বড় and বড়ো | বড়ো, and ছোটো as on pages 34 and 67. The maths book prints ছোট |
| 17, 28, 29, 40, 42 | Words few children know: ঊর্মি, ছন, ছই, ঘৃত, যব | Keep the book's word, and put one they know beside it, such as ছাতা for ছ |
| 26, 28, 29 | Both জল and পানি | পানি in our sentences. জল only as the book's word for জ |
| 72 | Teaches ন্দ with আনন্দ, which is not in the passage | সুন্দর, which is |
| 73 | The first exercise gives three fish and no question | Ask it: which is our national fish? |
| 78 | Explains শহিদ with religion too | Only those who gave their lives for the country |
| 1, 80 | Asks for the child's name, parents and address | Never collect these. Fill in Moni's made-up address; the child does their own on paper |
| 74–76 | The maths book counts to 20 too | Here only the spelling. No counting questions |

---

## Book: Class 1 Bangla

### Ch 1. Me and my friends / আমি ও আমার সহপাঠীরা · পাঠ 1–7 · pages 1–10 · `c1-bangla-01-me-and-my-friends`

| Lesson | Slug | Pages |
| --- | --- | --- |
| What is your name? | `c1-bn-what-is-your-name` | 1, 3–5 |
| Lines that make letters | `c1-bn-lines-that-make-letters` | 2, 6–7, 9–10 |
| What we do every day | `c1-bn-what-we-do` | 8 |

### Ch 2. A rhyme and a tale / ছড়া ও গল্প · পাঠ 8–9 · pages 11–14 · `c1-bangla-02-rhyme-and-tale`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Words that rhyme | `c1-bn-words-that-rhyme` | 11 |
| The tiger and the cowherd | `c1-bn-tiger-and-cowherd` | 12–14 |
| Puzzle Time 1: What happened first? | `c1-bangla-puzzle-1` | — |

### Ch 3. Vowels / স্বরবর্ণ · পাঠ 10–16 · pages 15–23 · `c1-bangla-03-vowels`

| Lesson | Slug | Pages |
| --- | --- | --- |
| অ, আ | `c1-bn-vowels-o-aa` | 15 |
| ই, ঈ | `c1-bn-vowels-i-ii` | 16 |
| উ, ঊ | `c1-bn-vowels-u-uu` | 17 |
| ঋ | `c1-bn-vowel-ri` | 18 |
| এ, ঐ | `c1-bn-vowels-e-oi` | 20 |
| ও, ঔ | `c1-bn-vowels-o-ou` | 21 |
| All the vowels, in order | `c1-bn-vowels-in-order` | 19, 22–23 |
| Puzzle Time 2: Letter detective | `c1-bangla-puzzle-2` | — |

### Ch 4. Rain, and the vowel signs / ইতল বিতল ও কারচিহ্ন · পাঠ 17–18 · pages 24–25 · `c1-bangla-04-vowel-signs`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Rain and the frog | `c1-bn-rain-and-the-frog` | 24 |
| Every vowel has a sign | `c1-bn-every-vowel-has-a-sign` | 25 |

### Ch 5. ক to ঞ, and the first signs / ক থেকে ঞ, আ-কার থেকে ঈ-কার · পাঠ 19–22 · pages 26–31 · `c1-bangla-05-ka-to-nya`

| Lesson | Slug | Pages |
| --- | --- | --- |
| ক, খ, গ | `c1-bn-ka-kha-ga` | 26–27 |
| ঘ, ঙ | `c1-bn-gha-nga` | 26–27 |
| চ, ছ, জ | `c1-bn-cha-chha-ja` | 28–29 |
| ঝ, ঞ | `c1-bn-jha-nya` | 28–29 |
| The sign া (আ-কার) | `c1-bn-sign-aa` | 30 |
| The signs ি and ী (ই-কার, ঈ-কার) | `c1-bn-signs-i-ii` | 31 |
| Puzzle Time 3: What is missing from the word? | `c1-bangla-puzzle-3` | — |

### Ch 6. ট to ন, and a train / ট থেকে ন, ট্রেন · পাঠ 23–25 · pages 32–36 · `c1-bangla-06-tta-to-na`

| Lesson | Slug | Pages |
| --- | --- | --- |
| ট, ঠ, ড | `c1-bn-tta-ttha-dda` | 32–33 |
| ঢ, ণ | `c1-bn-ddha-nna` | 32–33 |
| ত, থ, দ | `c1-bn-ta-tha-da` | 34–35 |
| ধ, ন | `c1-bn-dha-na` | 34–35 |
| The train, and words that make a sound | `c1-bn-sound-words` | 36 |

### Ch 7. প to ম, and more signs / প থেকে ম, উ-কার থেকে ঐ-কার · পাঠ 26–29 · pages 37–41 · `c1-bangla-07-pa-to-ma`

| Lesson | Slug | Pages |
| --- | --- | --- |
| প, ফ, ব | `c1-bn-pa-pha-ba` | 37–38 |
| ভ, ম | `c1-bn-bha-ma` | 37–38 |
| The signs ু and ূ (উ-কার, ঊ-কার) | `c1-bn-signs-u-uu` | 39 |
| The sign ৃ (ঋ-কার) | `c1-bn-sign-ri` | 40 |
| The signs ে and ৈ (এ-কার, ঐ-কার) | `c1-bn-signs-e-oi` | 41 |
| Puzzle Time 4: Change one sign | `c1-bangla-puzzle-4` | — |

### Ch 8. য to ঁ, and the last signs / য থেকে ঁ, ও-কার ও ঔ-কার · পাঠ 30–34 · pages 42–50 · `c1-bangla-08-ja-to-chandrabindu`

| Lesson | Slug | Pages |
| --- | --- | --- |
| য, র, ল | `c1-bn-ja-ra-la` | 42–43 |
| The signs ো and ৌ (ও-কার, ঔ-কার) | `c1-bn-signs-o-ou` | 44 |
| শ, ষ | `c1-bn-sha-ssa` | 45–46 |
| স, হ | `c1-bn-sa-ha` | 45–46 |
| ড়, ঢ় | `c1-bn-rra-rrha` | 47–48 |
| য়, ৎ | `c1-bn-ya-khanda-ta` | 47–48 |
| ং, ঃ, ঁ | `c1-bn-anusvar-bisarga-chandrabindu` | 49–50 |

### Ch 9. Making words / শব্দ বানাই · পাঠ 35–39 · pages 51–56 · `c1-bangla-09-making-words`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Two letters make a word | `c1-bn-two-letters-make-a-word` | 51 |
| Read words with া, ি, ী | `c1-bn-read-aa-i-ii` | 52 |
| Read words with ু, ূ, ৃ | `c1-bn-read-u-uu-ri` | 53 |
| Read words with ে, ৈ, ো, ৌ | `c1-bn-read-e-oi-o-ou` | 54 |
| All the consonants, in order | `c1-bn-consonants-in-order` | 55–56 |
| Puzzle Time 5: Mixed-up words and twin letters | `c1-bangla-puzzle-5` | — |

### Ch 10. Rhymes and reading / ছড়া পড়ি, বাক্য পড়ি · পাঠ 40–43 · pages 57–62 · `c1-bangla-10-rhymes-and-reading`

| Lesson | Slug | Pages |
| --- | --- | --- |
| A visit to uncle's house | `c1-bn-uncles-house` | 57–58 |
| Things in a room | `c1-bn-things-in-a-room` | 59 |
| Morning has come | `c1-bn-morning-has-come` | 60 |
| The word that fits | `c1-bn-the-word-that-fits` | 61 |
| Read about a morning | `c1-bn-read-about-a-morning` | 62 |

### Ch 11. Reading all around us / যেতে যেতে পড়ি · পাঠ 44–47 · pages 63–69 · `c1-bangla-11-reading-around-us`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Signs on the road | `c1-bn-signs-on-the-road` | 63–64 |
| Seven days | `c1-bn-seven-days` | 65–66 |
| Joined letters | `c1-bn-joined-letters` | 65 |
| The ant and the dove | `c1-bn-ant-and-dove` | 67 |
| What is the day like? | `c1-bn-what-is-the-day-like` | 68–69 |
| Words that go together | `c1-bn-words-that-go-together` | 69 |
| Puzzle Time 6: Riddles | `c1-bangla-puzzle-6` | — |

### Ch 12. Our country / আমাদের দেশ · পাঠ 48–50 · pages 70–73 · `c1-bangla-12-our-country`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Holiday! | `c1-bn-holiday` | 70 |
| Our country | `c1-bn-our-country` | 71–72 |
| Red shirt, blue sky: words that describe | `c1-bn-colour-words` | 72 |
| The king of fish | `c1-bn-king-of-fish` | 73 |

### Ch 13. Number words, our history, my address / সংখ্যা, মুক্তিযুদ্ধ, আমার ঠিকানা · পাঠ 51–54 · pages 74–80 · `c1-bangla-13-numbers-history-address`

| Lesson | Slug | Pages |
| --- | --- | --- |
| Spell one to ten | `c1-bn-spell-1-to-10` | 74–76 |
| Spell eleven to twenty | `c1-bn-spell-11-to-20` | 75–76 |
| Our Liberation War | `c1-bn-liberation-war` | 77–78 |
| More joined letters | `c1-bn-more-joined-letters` | 72, 76, 78 |
| The word chain | `c1-bn-word-chain` | 79 |
| My address | `c1-bn-my-address` | 80 |
| Puzzle Time 7: The word fair | `c1-bangla-puzzle-7` | — |
