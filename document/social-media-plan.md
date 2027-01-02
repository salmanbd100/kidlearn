# KidLearn — Social Media Plan (YouTube, Facebook and Instagram)

How KidLearn finds families on YouTube, Facebook and Instagram, what to post, and how Claude Code does most of the repeated work.
Written 2027-01-01. Platform rules were checked on that day; sources are in [§12](#12-sources).

What marketing copy may claim is set by the [brand brief](./assets/branding/kidlearn-brand-brief.md). This plan follows it.

**Contents:** [1. Summary](#1-the-plan-in-one-page) · [2. Fix first](#2-fix-these-before-you-promote) ·
[3. Audience](#3-who-we-are-talking-to) · [4. Channels](#4-the-three-channels) · [5. What to post](#5-what-to-post) ·
[6. Lesson to posts](#6-one-lesson-becomes-a-week-of-posts) · [7. Calendar](#7-the-first-12-weeks) ·
[8. Ready-to-use posts](#8-ready-to-use-posts) · [9. Growth](#9-getting-more-audience) ·
[10. Automation](#10-automating-it-with-claude-code) · [11. Measuring](#11-measuring-and-deciding) · [12. Sources](#12-sources)

---

## 1. The plan in one page

**Goal:** more families whose child finishes a first lesson. Followers and views only matter if they lead there.

**The idea:** do not advertise an app. Post one small puzzle or lesson that a parent can try with their child *right now*.
It helps them even if they never sign up, and it shows them exactly what KidLearn is like.

| Question | Answer |
| --- | --- |
| Who do we talk to? | Parents. They decide, and only they can sign up. Children watch the lesson videos with them |
| Facebook is for | Reaching parents, answering them, explaining why KidLearn helps |
| YouTube is for | Lessons and stories that people can find by searching for months |
| Instagram is for | Younger parents and families abroad. It reuses the Facebook pieces, plus one swipe post a week |
| What is the source? | The lessons and stories that already exist. One lesson gives one week of posts |
| How often? | 5 pieces a week, made in one sitting |
| How much is about the app? | 1 post in 5. The other 4 are useful on their own |
| What does Claude Code do? | Picks the lesson, writes the scripts and captions, makes the pictures and videos, checks them, schedules what you approved, reports results |
| What do you do? | Record the voice, say yes or no to every piece, decide how to answer people |
| When? | Fix §2 first, then start Sunday 10 January. The school year has just begun, so parents are thinking about it now |

---

## 2. Fix these before you promote

I checked the live site and the code on 2027-01-01. These problems would waste the visitors you work to get.

| # | Problem | Why it matters | Status |
| --- | --- | --- | --- |
| 1 | **A visitor cannot try a lesson.** "Start learning" asks for a Google sign-in | A parent from Facebook must trust you before seeing anything | **Built.** The first two published lessons of every class and subject are open to all at `kidlearn.net/#lessons`. Nothing about the child is saved, and the end asks a parent to sign in. To open one class, add `&class=3#lessons` to the end of the tagged link in [§11](#11-measuring-and-deciding) |
| 2 | The homepage opened in English, even for a browser set to Bangla | Your posts are in Bangla | **Built.** Uses the browser's language. In Bangla posts, always use a link that starts `kidlearn.net/?lang=bn`, because many phones are set to English |
| 3 | Shared links showed no picture | A link on Facebook looked empty | **Built** |
| 4 | No privacy page | Parents look for one, and a Facebook developer app is likely to need its address | **Built:** `kidlearn.net/privacy` |
| 5 | **Campaign links cannot be measured.** `redactAnalyticsUrl` removes everything after `?`, including `utm_source` | You cannot see which post brought a family | **Built.** Only `utm_*` tags get through; everything else is still removed, because it protects child ids. The site and the post are saved when a parent signs up, and the admin panel shows them under Parents. Write links as in [§11](#11-measuring-and-deciding) |

"Built" means it goes live with the next release. Check them on `kidlearn.net` before week 1.

**Biggest effect on sign-ups:** 1. Until it exists, show the lesson itself in the video so that people know what they are signing up for.

**Check what is live before each post.** Your local database and production can differ. Only promote a lesson that a new
parent can open on `kidlearn.net` today.

---

## 3. Who we are talking to

| Group | What they worry about | What we show them |
| --- | --- | --- |
| **Parents of Class 1–2 children** (main group) | "My child only wants the phone." "I do not know how to teach this at home." | A 30-second game they can play with their child, and a lesson that matches the schoolbook |
| **Parents of Class 3–5 children** | Maths and English getting harder | Clear explanations of one hard idea: fractions, telling the time, carrying |
| **Bangla-speaking families abroad** | The child is losing Bangla | Bangla vowels, stories, every lesson in both languages |
| **Primary teachers** | Something ready to use in class | Free picture puzzles they can show or share |

Children are **not** a target for posts or adverts. They are the viewers of the lesson videos, beside a parent.

**What the numbers say** (DataReportal, late 2026, Bangladesh):

- Adverts can reach about 64.1 million people on Facebook, 54.3 million on YouTube and 11.0 million on Instagram. Facebook
  and YouTube get your effort; Instagram gets the same files with little extra work.
- About 63% of the adults reached on Facebook are men, and about 64% on Instagram. So **write to fathers as well as mothers**: say "আপনার সন্তান" and
  "আপনারা", never only "মায়েরা".

**Language:** Bangla first. Put a short English line under it for families abroad. Do not mix the two in one sentence.

**What we say, in one sentence:**

> **EN:** Your child's schoolbook lessons as short games, in Bangla and English, with no ads.
>
> **BN:** সন্তানের বইয়ের পড়া, ছোট ছোট খেলায়। বাংলা ও ইংরেজিতে, কোনো বিজ্ঞাপন ছাড়া।

---

## 4. The three channels

### YouTube

One channel, **KidLearn**, with two kinds of video. The setting for each video is a legal matter, not a style choice:

| | For children | For parents |
| --- | --- | --- |
| Examples | Lessons, stories, puzzles told by the characters | "Ask your child this question", how to teach counting, why KidLearn |
| Audience setting | **Made for kids** | **Not made for kids** |
| What you lose | Comments, cards, end screens, notification bell, save to playlist, personalised ads | Nothing |
| So its job is | Being found and trusted | Bringing parents to the site |

- In the channel settings choose **"I want to review this setting for every video"**.
- Cartoon characters, songs, games and speaking to a child all point to "made for kids". An adult explaining something to
  other parents does not. **If you are unsure, choose made for kids.**
- A children's video cannot have a clickable end screen, so put the address in the picture: "অভিভাবকদের জন্য:
  kidlearn.net". Speak to the parent, **never ask a child to click, subscribe or comment**.

**Formats**

- **Long video:** 16:9, about 3–5 minutes, one lesson or one story.
- **Short:** vertical. YouTube allows up to 3 minutes, but keep it **under 60 seconds** so the same file works as a Reel.

**Playlists:** ১ম শ্রেণির গণিত (Class 1 Maths) · বাংলা শিখি · ধাঁধার আসর (Puzzle Time) · গল্পের আসর (Stories) ·
অভিভাবকদের জন্য (For parents). Order the first one like the textbook.

**Titles people search for:** class + subject + topic. `১ম শ্রেণির গণিত | কম–বেশি | অধ্যায় ১ | Class 1 Math`. Never write
"NCTB official" or "approved".

### Facebook

A **Page**, not a personal profile. It uses Reels, picture posts and comments.

- **Free Pages can share about 8 links a month,** and links in Reels and comments count too. Meta says the limit may not
  apply to every Page. So use a link in the weekly "why" post only (4 or 5 a month) and keep the rest for news. Everywhere
  else write `kidlearn.net` on the picture, and set the Page button to open the site.
- Facebook posts with links get little reach anyway. Upload the video itself; do not share a YouTube link.
- Facebook has comments, so this is where the conversation happens. Answer every real question within a day.

### Instagram

A **professional account**, linked to the Facebook Page so that Meta Business Suite can post to both. The third channel, not an equal one: it
reaches about a sixth of the people Facebook does in Bangladesh. It earns its place with younger parents and with families abroad.

- **Reels:** the same file as the Facebook Reel and the YouTube Short. Upload the clean file to each; never one with
  another app's watermark on it.
- **One swipe post (carousel) a week,** made only for Instagram and reused on Facebook as an album. It suits "teach it at
  home" and "why KidLearn": 5–7 pictures, one short sentence on each.
- **Stories:** share the day's puzzle with a quiz or poll sticker, and the answer the next day. One minute of work. Save the best as
  Highlights: ধাঁধা · গল্প · অভিভাবক · নিরাপত্তা.
- **Links in captions cannot be tapped.** Put `https://kidlearn.net/?lang=bn&utm_source=instagram&utm_campaign=bio` in the bio and write "লিংক বায়োতে" ("link in bio").
- **Language:** Bangla on the picture, and a full English caption under the Bangla one. Instagram is where the families abroad are
  most likely to be, so test this first here.
- **Look:** people see the grid as one page. Use the same five templates, cream background and one character per picture.
- **Hashtags:** 3–5 that describe the post, such as `#১মশ্রেণি #গণিত #BanglaForKids #KidLearn`.
- The account speaks **to parents**. Write "For parents of children aged 6–10" in the bio.

**If time is short, drop Instagram's swipe post first.** Keep the shared Reels going; they cost almost nothing.

### Setting up (once)

- [ ] Create all three with a KidLearn Google and Meta login, with two-step sign-in
- [ ] Upload the finished pictures in `assets/branding/youtube/` and `assets/branding/facebook/`. Instagram can use
      `facebook/profile-1080.png`
- [ ] Same name and, if free, the same handle on all three. Check the handle before you announce it
- [ ] Description from §3, website link, contact email
- [ ] Pin the launch post ([§8](#8-ready-to-use-posts)). Put the best parent video at the top of the channel
- [ ] Link the Instagram account to the Facebook Page
- [ ] Add the three links to the site's footer, never to a child's screen (NFR-SAFE-07)

---

## 5. What to post

Six kinds of post. The first four help the family even without the app.

| Kind | What it is | Best as | Share |
| --- | --- | --- | --- |
| **1. Puzzle Time** ধাঁধার আসর | One picture question to try with your child | Picture, Reel | 2 in 10 |
| **2. Lesson in a minute** | The one surprising idea from a lesson | Reel, Short | 2 in 10 |
| **3. Lesson or story** | The whole idea, or a picture story, with a voice | YouTube video | 2 in 10 |
| **4. Teach it at home** | A game with spoons, mangoes or buttons. No app needed | Reel, swipe post | 2 in 10 |
| **5. Why KidLearn** | How it helps the child or parent, one point per post | Text and picture, swipe post | 1 in 10 |
| **6. Behind the scenes** | Drawing a lesson, fixing a mistake, a parent's question answered | Reel, photo | 1 in 10 |

Kinds 5 and 6 together are your "1 in 5" about the app.

### What makes a post strong

1. **The first 2 seconds ask something.** Show the puzzle straight away. No logo, no "Hello friends, welcome to my channel".
2. **One idea.** If you need the word "also", make a second post.
3. **The viewer must do something:** guess, count, look again, or ask their child.
4. **A small surprise.** "The longer row does not have more marbles" is worth sharing. "Learn numbers" is not.
5. **Understandable without sound.** Put large Bangla words on the screen. Many people watch muted.
6. **Made in Bangladesh.** Puffed rice, mangoes, rickshaws, rain. This is where KidLearn differs from foreign channels.
7. **The same characters every time.** Moni the monkey, Tutu the squirrel, Bholu, Kuti the crab. People follow characters.
8. **A reason to come back.** Today's puzzle; the answer tomorrow in the comments.

**Openings that work with our lessons**

| Lesson | Opening |
| --- | --- |
| More and less | কোন সারিতে বেশি মার্বেল? সাবধান, চোখ কিন্তু ভুল করে! |
| Light and heavy | বড় জিনিস কি সব সময় ভারি? |
| Puzzle Time 1 | আমি ছোট, কিন্তু ভারি। বলো তো আমি কে? |
| Count six to ten | আঙুল না গুনে বলুন তো, এখানে কয়টা আম? |
| Ten shells | ১০টা ঝিনুক, দুই বন্ধু। ৭ আর ৩, এটা কি ঠিক ভাগ হলো? |

### Lines we do not cross

| Do not | Do |
| --- | --- |
| "Your child is falling behind" | "Five minutes you can enjoy together" |
| "Top marks guaranteed", "raises IQ", "proven" | "Practises what the book teaches in Chapter 1" |
| "NCTB approved", "full syllabus" | "Follows the NCTB textbook", "a selection of chapters" |
| "AI teaches your child" | "AI helps us draft; a person checks every lesson" |
| Made-up reviews or numbers | A real parent's words, with written permission |
| "Tag 5 friends", "comment YES to win" | A real question with a real answer |
| A child's face, name or school without written consent from the parent | Hands, drawings, a voice from behind |
| Any real child's data or a real account in a screenshot | A made-up profile |
| Photos or scans of the textbook: it is copyrighted | Our own drawings, with the chapter name |
| Popular songs from the internet | Music from YouTube's or Meta's own free library |
| Political history | Flowers, birds, rivers, language, kindness |

Also hold back three claims until you have checked them on the live site: **read-aloud** (the lesson files in
`content/drafts/` contain no recordings), the **weekly report**, and **"free forever"**, which the brand brief still lists as undecided.
"No ads, and nothing to buy" is safe: the homepage says so.

---

## 6. One lesson becomes a week of posts

Example: **More and less / কম–বেশি**, Class 1 Maths, Chapter 1.

| Day | Where | Piece | Comes from |
| --- | --- | --- | --- |
| **Sunday** | Facebook + Instagram, and an Instagram Story | **Picture puzzle:** which row has more marbles? | Card "Do not be tricked!" |
| **Monday** | YouTube Short + Reel on Facebook and Instagram | **Lesson in a minute:** the trick, explained by pairing | "Pair them up". Use another example than Sunday's, or the Reel gives the puzzle away |
| **Wednesday** | Reel on Facebook and Instagram + Short | **Teach it at home:** pair spoons with plates | The idea behind the activity |
| **Thursday** | Facebook, with the link; Instagram as a swipe post | **Why KidLearn** or behind the scenes | [§8](#8-ready-to-use-posts) |
| **Friday** | YouTube, then Facebook; a 30-second piece as an Instagram Story | **The full lesson or a story,** 3–5 minutes | All the cards, then three quiz questions |

That is 5 pieces. Meta Business Suite sends one upload to both Facebook and Instagram, so the third channel adds little work. On a busy week, drop to **3**: the puzzle, one Reel and the Friday video. Posting 3 every
week for a year is better than 7 for a month.

**Time of day:** begin with 8:30–9:30 in the evening, Bangladesh time, when parents are likely to be free. This is a guess to test, not a fact:
after four weeks, use the hours your own Page and channel statistics show.

**The full lesson video (3–5 minutes)**

| Time | What happens |
| --- | --- |
| 0:00 | The question, asked by Moni. No introduction |
| 0:15 | Card 1 and 2: real things. Stop and let the child answer aloud |
| 1:15 | Card 3: the picture that explains it |
| 2:00 | "Do not be tricked!" |
| 2:30 | Three quiz questions, 5 seconds of silence for each, then why the answer is right |
| 4:00 | "You kept trying!" and one thing to find at home |
| End | For parents: kidlearn.net |

**Voice: use a real person.** A warm Bangla voice, yours or a family member's, recorded on a phone in a quiet room. It matters
for three reasons: children learn pronunciation from it, parents trust it, and YouTube will not pay for content that looks
mass-produced from a template. Keep the same voice every week.

---

## 7. The first 12 weeks

Uses only lessons and stories that already have files. "Check" means: confirm it is live in production first.

| Week from | Lesson or story | Puzzle or angle | "Why" post (Thursday) |
| --- | --- | --- | --- |
| **2–9 Jan** | *Preparation* | §2 fixes, accounts, record 2 weeks ahead | — |
| **1.** 10 Jan | More and less | Which row has more? | Launch: what KidLearn is |
| **2.** 17 Jan | Small and large, short and tall | Who is the shortest? | Matches the schoolbook |
| **3.** 24 Jan | Near and far | Which one is nearer? | No ads, no chat, nothing to buy |
| **4.** 31 Jan | Light and heavy | Is a big thing always heavy? | A wrong answer is not a failure |
| **5.** 7 Feb | Count to five | A flower for every finger | You can see what your child did |
| **6.** 14 Feb | Count six to ten | See "five and two", not seven | How we make one lesson |
| **7.** 21 Feb | Bangla vowels | Which letter begins this word? | Bangla and English side by side |
| **8.** 28 Feb | Puzzle Time 1 | The whole week is puzzles | Why puzzles, not tests |
| **9.** 7 Mar | Story: Ten shells | 7 and 3: is it fair? | Stories that start a talk |
| **10.** 14 Mar | Telling the time (Class 2–3) | Where is the small hand at half past three? | For Class 2 and 3 families |
| **11.** 21 Mar | My Bangladesh | Flower, bird, fish | Families abroad |
| **12.** 28 Mar | Shapes around us | Find three circles in the kitchen | What parents told us, and what we changed |

**Dates to respect**

- **21 February** is Shaheed Day and International Mother Language Day. Post about the language, quietly, with no selling.
- **Ramadan** should begin around 8–9 February and **Eid-ul-Fitr** is expected around 10 March, depending on the moon. Posts
  after iftar may do better than the usual hour: test it. Week 9's story is about sharing for this reason.
- **26 March** is Independence Day; **14 April** is Pohela Boishakh; **Eid-ul-Azha** is expected around 17 May.

**Keep two weeks finished ahead.** After week 12, follow [`content-plan.md`](./content-plan.md): each newly published chapter
becomes the next set of weeks.

**Check the 2027 books.** The lessons were made from the 2026 editions, and NCTB has corrected many books for 2027. Compare the
chapter names and page numbers before you put them in a title.

---

## 8. Ready-to-use posts

The Bangla is a draft. Read each one aloud and change anything you would not say yourself.

### Launch post (pin this)

> নতুন ক্লাস, নতুন বই, নতুন খেলা! 🎒
>
> KidLearn-এ আপনার সন্তান বইয়ের পড়া শেখে ছোট ছোট খেলায়। ছবি দেখে, মেলায়, সাজায়, ধাঁধার উত্তর দেয়।
>
> ✅ বাংলা ও ইংরেজি, দুই ভাষাতেই
> ✅ ১ম শ্রেণির গণিতের কয়েকটি অধ্যায়, পাঠ্যবইয়ের সঙ্গে মিলিয়ে সাজানো
> ✅ কোনো বিজ্ঞাপন নেই, চ্যাট নেই, কেনার কিছু নেই
>
> আজ রাতে পাঁচ মিনিট একসঙ্গে খেলে দেখুন। কেমন লাগল, আমাদের জানান।
> 👉 https://kidlearn.net/?lang=bn&utm_source=facebook&utm_campaign=(piece id)

*EN: New class, new book, new games! On KidLearn your child learns schoolbook lessons through short games: looking, matching,
sorting and solving puzzles. In Bangla and English. A selection of Class 1 Maths chapters, following the textbook. No ads, no chat, nothing to buy. Try five minutes
together tonight, and tell us how it went.*

### Why 1 — It matches the schoolbook

> স্কুলে আজ কী পড়িয়েছে? "কম–বেশি।"
>
> বাড়িতে সেটাই খেলতে পারে। KidLearn-এর ১ম শ্রেণির গণিত সাজানো পাঠ্যবইয়ের অধ্যায় ধরে। তাই নতুন কিছু চাপে না, স্কুলের পড়াটাই
> আরেকবার হয়, এবার খেলায়।
>
> আপনার সন্তান এখন কোন অধ্যায় পড়ছে? কমেন্টে লিখুন।
> 👉 https://kidlearn.net/?lang=bn&utm_source=facebook&utm_campaign=(piece id)

*EN: What did school teach today? "More and less." At home they can play the same thing. Class 1 Maths on KidLearn follows the
textbook's chapters, so it adds nothing extra: it is the school lesson once more, as a game. Which chapter is your child on?*

### Why 2 — A wrong answer is not a failure

> ভুল উত্তর দিলে কী হয়?
>
> KidLearn-এ কোনো লাল দাগ নেই, বকুনি নেই, ফেল নেই। চাইলে শিশু একটা ছোট সূত্র খুলে দেখতে পারে: "ছবিটা আরেকবার দেখো।" তারপর আবার চেষ্টা।
>
> আমরা চাই শিশু ভুলকে ভয় না পাক। কারণ যে ভুল করতে ভয় পায় না, সে চেষ্টা করতেও ভয় পায় না।

*EN: What happens after a wrong answer? No red cross, no scolding, no failing. They can open a small hint, "look at the picture again", and
try once more. We want children not to fear mistakes, because a child who is not afraid of mistakes is not afraid to try.*

### Why 3 — You can see what your child did

> "আজ কী শিখলে?" "কিছু না।" 😄
>
> চেনা উত্তর? KidLearn-এ অভিভাবকের আলাদা পাতা আছে। সেখানে দেখবেন আজ কতক্ষণ শিখেছে, কোন বিষয়ে ভালো করছে, আর কোনটিতে আরেকটু
> অনুশীলন দরকার।
>
> তখন প্রশ্নটা বদলে যায়: "আজ নাকি মার্বেল গুনেছ? আমাকেও শেখাও!"

*EN: "What did you learn today?" "Nothing." Sound familiar? Parents have their own page: today's learning time, the strongest
subject, and the one that needs practice. Then the question becomes: "I hear you counted marbles today. Teach me too!"*

### Why 4 — Safe on the phone

> সন্তানের হাতে ফোন দিতে একটু ভয় লাগে, তাই না?
>
> KidLearn-এ শিশুর পাতায়
> 🚫 বিজ্ঞাপন নেই
> 🚫 চ্যাট বা কমেন্ট নেই
> 🚫 বাইরের কোনো লিংক নেই
> 🚫 কেনার কিছু নেই
>
> আমরা শুধু প্রথম নাম, বয়স, শ্রেণি আর শেখার অগ্রগতি রাখি। ছবি বা পদবি চাই না। চাইলে যেকোনো সময় সব মুছে ফেলতে পারবেন।

*EN: A little nervous about handing over the phone? On a child's screens there are no ads, no chat or comments, no outside links
and nothing to buy. We keep only a first name, age, class, chosen character and learning progress. No photo, no surname. You can delete everything at any
time.*

### Reel — "Your eyes are wrong!" (about 35 seconds, for parents)

| Sec | Picture | Voice (Bangla) |
| --- | --- | --- |
| 0–2 | Two rows of marbles, one spread out | কোন সারিতে বেশি মার্বেল? |
| 2–7 | Same picture, a 5-second countdown | সন্তানকে জিজ্ঞেস করুন। আমি অপেক্ষা করছি। |
| 7–13 | The long row glows | অনেক শিশু বলে, লম্বা সারিতে বেশি। |
| 13–22 | Lines join each pair, one by one | এবার একটার সঙ্গে একটা মেলাই। একটাও বাকি নেই। দুটোতেই সমান! |
| 22–31 | Spoons and plates on a table | আজ খাবার টেবিলে চামচ আর থালা দিয়ে খেলুন। কোনটা বেশি? |
| 31–35 | Wordmark and address | এমন আরও খেলা আছে KidLearn-এ। |

**Caption:** আপনার সন্তান কী উত্তর দিল? কমেন্টে জানান। #১মশ্রেণি #গণিত #KidLearn

### Picture puzzle (Facebook and Instagram)

> 🧩 ধাঁধার আসর
>
> মনি টুটুর চেয়ে লম্বা।
> কুটি টুটুর চেয়ে খাটো।
> মাঝারি কে?
>
> আগে সন্তানকে ভাবতে দিন, তারপর কমেন্টে উত্তর লিখুন। কাল উত্তর দেব!

*Answer, next day:* টুটু! মনি সবচেয়ে লম্বা, কুটি সবচেয়ে খাটো, টুটু মাঝখানে। ছবি এঁকে দেখালে শিশু সহজে বোঝে।

### Instagram swipe post — "Teach 'more and less' with spoons"

| Picture | Words on it |
| --- | --- |
| 1 | চামচ আর থালা দিয়ে গণিত! 🥄 |
| 2 | ৫টা থালা আর ৪টা চামচ নিন। |
| 3 | জিজ্ঞেস করুন: কোনটা বেশি? |
| 4 | না গুনে, প্রতিটি থালায় একটা করে চামচ রাখতে বলুন। |
| 5 | একটা থালা খালি! তাহলে থালা বেশি। |
| 6 | এবার ৫টা থালা আর ৫টা চামচ। এখন? সমান! |
| 7 | এমন আরও খেলা: kidlearn.net |

**Caption:** আজ রাতের খাবারের আগে দুই মিনিটের খেলা। পরে দরকার হবে, তাই সেভ করে রাখুন। লিংক বায়োতে।

*EN: A two-minute game before dinner. Lay out 5 plates and 4 spoons and ask which is more. Without counting, your child puts one spoon on each
plate. One plate is empty, so there are more plates. Now try 5 and 5. Save this for later. Link in bio.*

### Answers to common questions

| Question | Reply |
| --- | --- |
| টাকা লাগে? | এখন কোনো টাকা লাগে না, অ্যাপে কেনার কিছুও নেই। |
| কোন ক্লাসের জন্য? | ১ম থেকে ৫ম শ্রেণির কথা ভেবে বানানো। এখন পাঠ্যবইয়ের অধ্যায় ধরে সাজানো হচ্ছে ১ম শ্রেণির গণিত, বাকিগুলো ধাপে ধাপে আসছে। |
| মোবাইলে চলে? | হ্যাঁ, ফোন বা ট্যাবের ব্রাউজারে kidlearn.net খুললেই চলবে। আলাদা অ্যাপ লাগে না। |
| ইন্টারনেট ছাড়া চলে? | না, ইন্টারনেট লাগে। |
| এটা কি সরকারি? | না। আমরা পাঠ্যবই অনুসরণ করি, কিন্তু এটি এনসিটিবির অ্যাপ নয়। |
| AI কি বাচ্চাকে পড়ায়? | না। পাঠের খসড়া লিখতে আমরা AI-এর সাহায্য নিই, তারপর একজন মানুষ প্রতিটি পাঠ দেখে অনুমোদন দেন। শিশু কোনো AI-এর সঙ্গে কথা বলে না। |

---

## 9. Getting more audience

In this order. Each step is cheap and teaches you something for the next.

1. **Ten real families first.** Ask people you know with a child in Class 1–3 to try it, and watch without helping. Their words
   become your best captions. `content-plan.md` already asks for 3–5 children to play the pilot; this is the same test.
2. **Parents' and teachers' Facebook groups.** Ask the admin before posting. Share the **puzzle picture**, not an advert, and answer
   every comment. One helpful post a week in two or three groups.
3. **Teachers.** Offer a free printed or projected puzzle sheet. One teacher reaches a whole class of parents.
4. **WhatsApp.** Families share there. Make each puzzle a picture that makes sense alone, with `kidlearn.net` small in a corner.
5. **Work with small creators:** Bangladeshi parents or teachers with an active following. Ask for an honest trial, and have them
   say so if they are paid.
6. **Search.** Every long video is an answer to "১ম শ্রেণির গণিত অধ্যায় ১". This grows slowly and keeps working.
7. **Paid adverts, last.** Only boost a post that already did well for free, and only after a visitor can try a lesson (§2).
   Begin with a small amount you can afford to lose, for 5–7 days, one post at a time. Target **adults** in Bangladesh, then
   Bangla speakers abroad. Link limits do not apply to adverts.

**Do not install the Meta Pixel or any advertising tracker.** NFR-SAFE-04 forbids sharing child data for advertising, and "we do not track your child"
is one of our strongest messages.

---

## 10. Automating it with Claude Code

### What to automate, and what not to

| Claude Code does it | You do it |
| --- | --- |
| Choose next week's lesson from the calendar | Say yes or change it |
| Write scripts, captions, titles and hashtags in both languages | Read the Bangla aloud |
| Make pictures, subtitles and videos from the lesson drawings | Record the voice |
| Check every claim, answer and audience setting | Approve each piece |
| Schedule approved pieces in your Chrome | Sign in, and say yes to each piece |
| Collect the numbers and suggest what to change | Decide |
| Draft replies to comments | Say which to send. **Never automatic**: these are worried parents, not tickets |

This is the same rule as for lessons: nothing goes out until a person has said yes to it. It also keeps you on the right side of YouTube's rule
against mass-produced videos.

### How it fits together

```
 content/drafts/<lesson>.json + pictures        this plan (§7) + last week's numbers
                 └──────────────┬──────────────────────┘
                                ▼
   1. YOU say it           "make next week's posts"
                                ▼
   2. social-writer        captions, pictures and scripts in content/social/2027-01-10/
                                ▼
   3. social-reviewer      a fresh agent checks claims, answers, Bangla, audience setting
                                ▼
   4. YOU approve          piece by piece; you record the voice for a video
                                ▼
   5. Claude schedules     in your Chrome: Meta Business Suite and YouTube Studio
                                ▼
   6. YOU ask              "how did the posts do?"  what worked, what to make more of
```

### What you say

| You say | What happens |
| --- | --- |
| "Make next week's posts" | Five drafts with finished pictures, checked by a second agent, shown to you |
| "Make one post about the light and heavy lesson" | One draft |
| "Make the caption of the puzzle shorter" | Only that changes. An approved piece needs your yes again |
| "Yes, schedule the puzzle and the why post" | Claude checks that the lesson is live, then schedules those two in your Chrome |
| "Reply to the new comments" | Drafts to read. Only the ones you say yes to are sent |
| "Change our Facebook bio to …" | Old and new text side by side, then the change |
| "How did the posts do?" | The numbers of §11 and one change for next week |

Nothing public happens without your yes to that exact piece. Sign-ins and codes stay with you, and so does anything that costs money.

### Files

```
content/social/                     gitignored, like content/drafts/ (this repository is public)
  2027-01-10/                       one folder a week, named by its Sunday
    week.json                       every piece of the week
    sheet.jpg                       all its pictures together
    img/  art/  voice/  video/
  results/2027-01-10.md
.claude/skills/social-media/        the process, the picture templates and the script
.claude/agents/social-writer.md     makes the drafts
.claude/agents/social-reviewer.md   checks them; changes nothing
```

The format of a week is in [`example-week.json`](../.claude/skills/social-media/example-week.json). The script refuses banned
phrases, a ninth Facebook link in a month, a puzzle without an answer, a date outside the week, a lesson nobody has opened on the live
site in the last 7 days, a yes to a video that is not made yet, and any piece that changed after you approved it.

**Pictures** come from five templates (puzzle, answer, tip, why, video cover) in the brand colours, at **1080 × 1350** (4:5) as JPEG,
which Facebook and Instagram both accept.

**Videos** are the part not yet tried. The HyperFrames plugin in your Claude Code turns HTML into video, and `ffmpeg` is installed on this
Mac. Vary the scenes each week, so that no two videos feel like the same template. For app recordings, use a made-up child profile on the
local site.

### What the platforms allow

| | YouTube Data API | Facebook Graph API | Instagram API |
| --- | --- | --- | --- |
| Schedule | Upload as `private` with `status.publishAt` | `scheduled_publish_time`: Reels 10 minutes to 29 days ahead, posts up to 30 days | **None documented.** Your script must run at the posting time, or schedule in Meta Business Suite |
| Limit | 100 uploads a day by default | 30 Reels a day | 50 or 100 posts a day (Meta's page says both); far above our 5 a week |
| Set the audience | `status.selfDeclaredMadeForKids` | — | — |
| Video | Shorts: square or vertical, up to 3 minutes | Reels: 9:16, 3–90 seconds | Reels: 9:16 advised, 3 seconds to 15 minutes |
| Pictures | — | — | JPEG only, 4:5 to 1.91:1, up to 20 in a swipe post. Files need a public address, except resumable uploads |
| Approval | Google's pages disagree on whether an unaudited project's videos stay private. **Test with one video** | No App Review if only people with a role on your app use it | Professional account needed. Meta's page does not say if your own account needs review |
| Watch out for | Google sign-in tokens for an app in "Testing" can expire after a week | Posts made while the app is in Development mode are seen only by its own team. Switch it to Live | The same Development mode rule |

**So one Reel file of under 60 seconds, 9:16, 1080 × 1920, MP4 works on all three.**

Keep the tokens in an ignored `.env` file that Claude never reads. Add only the names to `.env.example`.

### Running it on a schedule

| Option | Use it for | Limit |
| --- | --- | --- |
| **Claude desktop scheduled task** (recommended) | Saturday: draft the next week. Sunday: the report | The Mac must be awake and the app open. It can read your ignored lesson files |
| Cloud routine | Only work that needs no local file | Gets a fresh copy from GitHub, so it **cannot see** `content/drafts/` or the local database |
| `claude -p` with `launchd` | The same as the first, without the app | You look after it yourself |

Saturday's task:

```
Use the social-media skill to make the posts for the week that starts 8 days from now. Leave every piece as draft.
Do not approve, upload, schedule or publish anything. End with a list of what I must record and check.
```

### What to build next

| Step | Build | Move on when |
| --- | --- | --- |
| **A, done** | `social-media` skill, `social-writer` and `social-reviewer` agents, picture templates | A week's drafts need only small corrections |
| **B** | The first video, with your voice and subtitles | You would watch it yourself |
| **C** | Saturday's scheduled task | It has run twice without help |
| **D** | Uploading and reading numbers through the platforms' APIs | Only if doing it in Chrome is the slow part |

Step D comes last on purpose. It needs two developer apps and tokens that expire, and Instagram's API cannot schedule.

---

## 11. Measuring and deciding

Follow the path a family takes. Look at the **weakest step** and fix only that one.

| Step | Number to watch | Where | If it is weak |
| --- | --- | --- | --- |
| They stop scrolling | Viewers still there after 3 seconds | Reels and Shorts statistics | Change the opening |
| They care | Shares and saves, then comments | All three | Choose a more surprising idea |
| They visit | Visits from Facebook, YouTube and Instagram | Vercel Analytics, referrers | Make the address clearer |
| They join | New parents per week | Admin panel | Check that the post links to an open lesson, then §2 row 5 |
| **They learn** | **New children who finish a first lesson** | Admin panel or a database count | Fix the first lesson, not the posts |

**Tag every link, or its post cannot be counted.** `utm_source` is the site, `utm_campaign` is the piece's id:

`https://kidlearn.net/?lang=bn&utm_source=facebook&utm_campaign=puzzle-puffed-rice`

- `social.mjs check` refuses a post whose link is not tagged this way.
- Use only letters, digits, dots, hyphens and underscores, 64 at most. Anything else is not saved.
- Only two things may be added: a class, such as `&class=3`, and a part of the page, such as `#lessons`, which goes last.
- Never put a person's name in a tag.
- A parent who comes back later without the link, or in another browser, shows no post. So the real number is higher than the one you see.
- **Sign-ups** per post are in the admin panel. **Visits** per post are not visible on Vercel's free plan: its UTM report needs Pro with
  Web Analytics Plus (checked 2027-01-02). Visits by site still show under referrers.

**Every Sunday** write down those five numbers, the best and worst post, and one change for next week.

**Every 4 weeks**

- A kind of post that is shared more than your average twice: make double.
- A kind that is below average three times: stop it for a month.
- Instagram brings almost no visits after 8 weeks: keep the shared Reels and stop the swipe posts.
- Judge each post against **your own** average. Do not compare with big channels.

**Targets for 31 March.** These are my suggestions to aim at, not predictions: 50 pieces posted, 100 new families, and 60 children who finished a first
lesson. Change them after four weeks, when you have real numbers. If families visit but do not join, stop making more posts and fix the site.

**Money is not a goal this year.** YouTube income from children's videos is limited, because they carry no personalised adverts, and
adverts around our lessons would weaken the "no ads" promise.

### Decisions only you can make

1. Is KidLearn free forever? It changes what every post may say.
2. Whose voice will it be? It should stay the same for a year.
3. Will you appear as the maker? "I am building this for children in Bangladesh" is a strong, honest story. Recommended.
4. Bangladesh first, or families abroad as well? This plan puts Bangladesh first.
5. Is there any money for adverts? The plan works with none.

---

## 12. Sources

Checked 2027-01-01. Rules change: look again before you build §10 step D.

- **Made for kids:** [setting the audience](https://support.google.com/youtube/answer/9527654?hl=en) ·
  [what counts](https://support.google.com/youtube/answer/9528076?hl=en) ·
  [quality for family content](https://support.google.com/youtube/answer/10774223?hl=en) ·
  [children in videos](https://support.google.com/youtube/answer/9229229?hl=en)
- **YouTube:** [Shorts length](https://support.google.com/youtube/answer/15424877?hl=en) ·
  [mass-produced content](https://support.google.com/youtube/answer/1311392?hl=en) ·
  [AI disclosure](https://support.google.com/youtube/answer/14328491?hl=en) (clearly unrealistic animation and AI help with scripts need none)
- **YouTube API:** [videos](https://developers.google.com/youtube/v3/docs/videos) ·
  [insert](https://developers.google.com/youtube/v3/docs/videos/insert) ·
  [quota](https://developers.google.com/youtube/v3/determine_quota_cost)
- **Facebook:** [link limit](https://www.facebook.com/help/1929252614431792) ·
  [Reels API](https://developers.facebook.com/documentation/video-api/guides/reels-publishing) ·
  [Page posts API](https://developers.facebook.com/documentation/pages-api/posts) ·
  [access levels](https://developers.facebook.com/docs/graph-api/overview/access-levels) ·
  [app modes](https://developers.facebook.com/docs/development/build-and-test/app-modes)
- **Instagram:** [publishing API](https://developers.facebook.com/docs/instagram-platform/content-publishing) ·
  [picture and Reel sizes](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media)
- **Reach of link posts:** [Meta's Widely Viewed Content report](https://transparency.meta.com/reports/widely-viewed-content-report/)
- **Bangladesh:** [Digital 2027](https://datareportal.com/reports/digital-2027-bangladesh) ·
  [2027 holidays](https://en.prothomalo.com/bangladesh/dv8n7bn17x) ·
  [2027 textbook changes](https://en.prothomalo.com/bangladesh/s80v8ysma3)
- **Claude Code:** [desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks.md) ·
  [cloud routines](https://code.claude.com/docs/en/routines.md) · [headless](https://code.claude.com/docs/en/headless.md) ·
  [hooks](https://code.claude.com/docs/en/hooks-guide.md)

Not from a source: the evening posting hour, the mix of posts in §5 and the targets in §11 are starting points to test. The
Google token expiry in §10, captions without tappable links on Instagram, and what Meta Business Suite can schedule are from
general knowledge; check them when you get there.
