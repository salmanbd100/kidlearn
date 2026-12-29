# KidLearn — User Journey & User Manual

> **What this is:** screen by screen, tap by tap, how the three users — Student, Parent, Admin — experience KidLearn, with the route each screen lives at. **Read it** before changing a screen or a flow, so the change keeps the journey intact; and as a newcomer, to learn what the product does before reading its code.
>
> **Retargeted 2026-12-16** to Class 1–5 (ages 6–10) on the Bangladesh NCTB curriculum, with explainer cards in place of lesson video ([requirements §12, resolutions 9–11](./project-requirement-details.md#12-assumptions--resolved-conflicts)). Where a flow below is the new target and not yet the code, it names the spec that builds it — "(spec 44)" — and the code remains the fact until that spec lands.
>
> **Related:** *what* the product must do is in [`project-requirement-details.md`](./project-requirement-details.md) (the `FR-*` IDs below); *how it looks* is in [`design.md`](./design.md); route-group rules are in [`standards/frontend.md §3`](./standards/frontend.md). If a flow here and the code disagree, the code is the fact — fix this file.
>
> **The north star:** For the **student**, every moment must feel like play, never like a test. A Class 1 child who has just started reading must be able to use the app alone — reading short, plain text, with any of it read aloud on demand — and *want* to come back tomorrow. This document treats the child's emotional journey as a first-class requirement, not an afterthought.

---

## Table of Contents

1. [How to read this document](#1-how-to-read-this-document)
2. [The three users at a glance](#2-the-three-users-at-a-glance)
3. [System map — how the portals connect](#3-system-map--how-the-portals-connect)
4. [Student journey — the heart of the product](#4-student-journey--the-heart-of-the-product)
   - 4.1 [Emotional journey overview](#41-emotional-journey-overview)
   - 4.2 [Picking a profile & arriving home](#42-picking-a-profile--arriving-home)
   - 4.3 [The 5-step lesson adventure](#43-the-5-step-lesson-adventure)
   - 4.4 [The four activity types](#44-the-four-activity-types)
   - 4.5 [The quiz — low-pressure by design](#45-the-quiz--low-pressure-by-design)
   - 4.6 [The reward celebration](#46-the-reward-celebration)
   - 4.7 [Badges, characters & streaks](#47-badges-characters--streaks)
   - 4.8 [Story library & reader](#48-story-library--reader)
   - 4.9 [Kid-UX golden rules](#49-kid-ux-golden-rules)
5. [Parent journey](#5-parent-journey)
   - 5.1 [First-time setup](#51-first-time-setup)
   - 5.2 [Reaching the parent area](#52-reaching-the-parent-area)
   - 5.3 [Managing child profiles](#53-managing-child-profiles)
   - 5.4 [The dashboard](#54-the-dashboard)
   - 5.5 [Weekly reports](#55-weekly-reports)
   - 5.6 [Account & data deletion](#56-account--data-deletion)
6. [Admin journey](#6-admin-journey)
   - 6.1 [Login & workspace](#61-login--workspace)
   - 6.2 [Building the curriculum](#62-building-the-curriculum)
   - 6.3 [Pictures, audio & content editors](#63-pictures-audio--content-editors)
   - 6.4 [Writing content](#64-writing-content)
   - 6.5 [Reviewing — the human gate](#65-reviewing--the-human-gate)
   - 6.6 [Publishing lifecycle](#66-publishing-lifecycle)
7. [Cross-cutting: how content reaches a child](#7-cross-cutting-how-content-reaches-a-child)
8. [UX principles summary](#8-ux-principles-summary)

---

## 1. How to read this document

- **Flowcharts are written in Mermaid** and render automatically in GitHub, VS Code, and most markdown viewers. If they appear as code, install a Mermaid preview extension.
- **Shapes:** rounded boxes = screens the user sees; diamonds = decisions/branches; plain boxes = actions or system steps.
- Each persona section opens with a **journey map**, then drills into **screen-by-screen detail**.
- 🎈 marks **kid-delight notes** — moments engineered specifically to make children smile.
- 🔒 marks **safety/gating notes**.

---

## 2. The three users at a glance

| | 👧 Student (Class 1–5, ages 6–10) | 👩 Parent | 🛠️ Admin (internal) |
|---|---|---|---|
| **Goal** | Play, learn, feel proud | Watch progress, manage profiles | Produce & approve content |
| **Reading required?** | **Early reading** — short, plain text; read-aloud on demand (FR-PROF-08) | Yes | Yes |
| **Enters via** | Tapping their avatar | Google sign-in | Email + password |
| **Surface** | Immersive, gamified, colourful | Clean dashboard behind a Google sign-in | Plain desktop CMS |
| **Can they leave the app?** | No external links, no ads, no chat | — | — |
| **Route group** | `(student)` — `/select-profile`, `/home`, `/subject/…`, `/lesson/…`, `/stories/…` | `(parent)` — `/parent/…` | `(admin)` — `/admin/…` |
| **Theme** | `kid` | `parent` | `parent` |

```mermaid
flowchart TD
    Device([Shared family device]) --> Login{Who is using it?}
    Login -->|Child taps avatar| Student[👧 Student Portal<br/>immersive & gamified]
    Login -->|Parent signs in| Parent[👩 Parent Dashboard<br/>progress & profiles]
    Admin[🛠️ Admin] -->|separate login| CMS[Content Management]
    CMS -.published content.-> Student
    Parent -.creates profiles<br/>sets class & language.-> Student
```

A fourth surface, the **public site** — the homepage at `/` and the guides at `/guide/*` — is where parents and admins sign in. It is not part of the Student Portal and no student screen links to it, because it carries external links (NFR-SAFE-07).

> **Key relationship:** the parent *enables and shapes* the child's experience; the admin *fills it with content*; the child *lives in it*. The child never sees the machinery — only the adventure.

---

## 3. System map — how the portals connect

```mermaid
flowchart LR
    subgraph Family["Family device (phone / tablet)"]
        SP[Student Portal]
        PD[Parent Dashboard]
    end
    subgraph Internal["Internal"]
        AD[Admin CMS]
    end

    AD -->|writes locally| RQ[Draft review]
    RQ -->|human approves| PUB[(Published content)]
    PUB -->|class + language filtered| SP

    PD -->|create up to 5 profiles| PROF[(Child Profiles)]
    PROF --> SP

    SP -->|reports events| SRV[(Server: progress,<br/>streaks, rewards,<br/>learning time)]
    SRV -->|metrics + weekly report| PD
```

**Three architectural truths that shape every journey:**

1. **Server-authoritative progress.** Stars, coins, streaks, completion, and minutes are computed and validated server-side. The client only *reports* events — so a child cannot cheat.
2. **Content-as-data.** Lessons, activities, quizzes, and stories are JSON payloads rendered by generic engines. New content is data, not code — which is why the admin's job is *authoring*, not *programming*.
3. **Review-gated publishing.** Nothing reaches a child until a human approves it. The student query only ever sees `status = "published"`.

---

## 4. Student journey — the heart of the product

> This is the section that matters most. **Kids have to enjoy this app.** A child won't read a manual, won't tolerate friction, and won't forgive a "wrong answer" buzzer. Everything below is engineered around delight, encouragement, and zero failure.

### 4.1 Emotional journey overview

The whole student experience is a deliberate emotional arc — from curiosity to mastery to pride — repeated daily so the child *wants* to return.

```mermaid
journey
    title A child's daily session — the feeling at each step
    section Arrive
      Tap my avatar: 5: Child
      See my stars & streak 🔥: 5: Child
    section Learn
      Mascot greets me: 5: Child
      Read the explainer cards: 4: Child
      Play the activity: 5: Child
    section Show what I know
      Answer the quiz (no pressure): 4: Child
    section Celebrate
      Stars burst, coins clink: 5: Child
      Unlock a new character!: 5: Child
    section Tomorrow
      Streak grows, come back: 5: Child
```

🎈 **Design intent:** the curve must *peak at celebration* and *never dip into frustration*. There is no "fail" valley anywhere — wrong answers are gentle nudges, not setbacks.

### 4.2 Picking a profile & arriving home

```mermaid
flowchart TD
    Start([App opens]) --> PS["🗣️ 'Who's learning today?'<br/>Profile picker — big avatar cards<br/>👤 parent chip in the corner"]
    PS -->|Child taps their face| ACT[Profile activates 🔒]
    ACT --> Lang{Profile language?}
    Lang -->|Bangla| BN[Whole portal switches to Bangla]
    Lang -->|English| EN[English]
    BN --> Home
    EN --> Home["🏠 Home screen"]

    Home --> Strip["Top: ⭐ stars · 🪙 coins · 🔥 streak chip"]
    Home --> Switch["👥 Child's picture: switch profile<br/>→ /select-profile"]
    Home --> Next["▶ Next lesson card"]
    Home --> Subjects["Big subject cards:<br/>Bangla · English · Mathematics · …"]
    Home --> Stories["📚 Story time card"]
    Home --> Lock["🔒 tiny lock icon<br/>(corner, out of thumb reach)<br/>→ Parent area"]

    Subjects -->|tap a subject| Browse["Subject screen /subject/:subjectId<br/>lesson tiles grouped by topic"]
    Browse -->|tap a lesson| Lesson([5-step lesson<br/>/lesson/:id])
    Next -->|tap| Lesson
    Stories -->|tap| Library([Story library])
```

**Screen-by-screen:**

- **Profile picker (`/select-profile`)** — Full-screen, large avatar cards (≥120px). On load, a voice asks *"Who's learning today?"* The child taps their face. Switching between siblings is friction-free by design (FR-AUTH-06).
  - **👤 Parent chip** in the top corner: the signed-in grown-up's Google photo and first name (initials when Google supplied no photo; *"Grown-ups"* when it supplied no name either). This is the same door as the lock icon elsewhere — only named. It is named **here and nowhere else**, deliberately: this is the hand-off screen, before any child is playing, and the person looking for the way into the parent area is an adult who should be able to find it. On a screen a child is *using*, a photo of their own parent is the most tappable thing on the page, so every other student screen keeps the anonymous lock ([Pillar C](./project-requirement-details.md#pillar-c--dual-portal-system)). Since the PIN gate was removed (§5.2), that dullness is the only thing discouraging the tap.
- **Home (`/home`)** — Immersive and colourful:
  - **Reward strip** at top: star count, coin count, and a **streak chip** shown as `🔥 3`. 🎈 For a brand-new child the flame is dimmed with *"Start a streak!"* — the goal is always visible, never hidden.
  - **Switch profile** — the child's own picture, beside the greeting, opens the profile picker so siblings can hand over. A small badge on it hints at this.
  - **Next lesson** — one tap into the first unfinished lesson of the subject the child played last. Once every lesson is finished it says *"You finished them all!"* and offers the one played longest ago again.
  - **Subject cards** — large white cards, one for each published subject of the child's class, each with a calm drawing and the subject's name (FR-CURR-05). The drawing is made for the child's class and shows one idea from the subject in the subject's own soft colour; behind it is the class's place: a village home, a market, a river, a fair or a city for Class 1 to 5. Class 1–2 see four: Bangla, English, Mathematics and General Knowledge. Class 3–5 also see Primary Science and Bangladesh & Global Studies. Each shows how many lessons are done, and a finished subject wears a green tick. Tapping one opens that subject's lessons; a subject with nothing for the child's class says *"Coming soon"* and cannot be tapped. When no subject has a lesson for the class yet, *"New lessons are coming soon!"* takes the place of *"Pick a subject!"*.
  - **Story time card** — opens the story library (§4.8), or says *"Coming soon"* while there are no stories for the child's class.
  - **🔒 Lock icon** — pinned to a top corner, deliberately *outside the thumb zone* so a child won't tap it by accident. It leads to the parent area (`/parent/children`). Unnamed and unillustrated on every screen except the profile picker — see §4.2's parent-chip note for why the two differ. Not shown inside a lesson or an open story: those screens put their own exit button in that corner, and a grown-up leaves through it.
- **Subject (`/subject/[subjectId]`)** — opens on one slim row: a round back arrow, then a banner with the subject's name and picture in its own colours (no picture on a narrow phone), and a count of the lessons finished ("2 of 3 done"), then the subject's lessons as small picture cards with names (≥18px), grouped by topic — topics are the NCTB textbook chapters for the child's class (FR-CURR-01). Each card shows the first picture or diagram from the lesson's own explainer cards (the subject's character when it has none); a diagram draws itself once on arrival, and again when a mouse moves onto it. One tap opens the lesson. A finished lesson has a green edge, a tick and the word "Done!", and can be played again; the first unfinished one wears a "Play" label that hops a few times. Nothing is locked; 🎈 names play aloud.
- **Orientation:** subjects and lessons are both two across on a phone; wider screens show subjects three across (four sit two by two, then four in a row on a desktop) and as many 160–200px lesson cards as the row holds. Never any horizontal scrolling.

### 4.3 The 5-step lesson adventure

The lesson player lives at `/lesson/[id]`. Every single lesson follows the **same five steps in the same order**, so the child always knows what comes next. Predictability is comfort. Five progress dots at the top show where they are.

```mermaid
flowchart LR
    I["1 · Intro<br/>🗣️ mascot greets"] --> V["2 · Explain<br/>🃏 3–6 explainer cards"]
    V --> A["3 · Activity<br/>✋ hands-on"]
    A --> Q["4 · Quiz<br/>❓ 5–8 questions"]
    Q --> R["5 · Reward<br/>🎉 celebration"]
    R --> Done([Back to subject])

    classDef step fill:#fef9c3,stroke:#eab308,color:#000;
    class I,V,A,Q,R step;
```

> 🔒 **Resume-safe:** progress saves per step. If the device dies mid-lesson, the child resumes from the last completed step — never starts over.

**Step-by-step experience:**

```mermaid
flowchart TD
    subgraph S1["Step 1 — Intro"]
        I1[Mascot bobs gently] --> I2[Short greeting text<br/>🗣️ auto-plays if read-aloud is on]
        I2 --> I3["🔊 Read-aloud button"]
        I2 --> I4["'Let's go!' button<br/>always enabled"]
    end
    subgraph S2["Step 2 — Explain (spec 44)"]
        V1["Card 1 of 3–6:<br/>title · short text · picture or diagram"] --> V2["🔊 Read-aloud button<br/>words highlight as they are read"]
        V2 --> V3["'Next' → next card<br/>'Back' to re-read"]
        V3 --> V4["Last card → step done<br/>nothing to fail"]
    end
    subgraph S3["Step 3 — Activity"]
        A1[Instruction text + icon<br/>🗣️ read aloud on demand] --> A2[Child completes one<br/>hands-on task]
        A2 --> A3{Correct?}
        A3 -->|Yes| A4[🎉 Confetti + cheer]
        A3 -->|No| A5[Gentle wiggle + encouraging voice<br/>RETRY — no fail state 🎈]
        A5 --> A2
    end
    S1 --> S2 --> S3 --> S4
    subgraph S4["Step 4 — Quiz → Step 5 — Reward"]
        direction LR
        Q1[5–8 questions, one at a time<br/>💡 hint after a wrong try] --> RWD[🎉 Stars, coins, badges]
    end
```

- **Intro** — The subject's character appears with a short line of text saying what the child will learn; with read-aloud on it also *speaks* it (FR-LSN-01, FR-PROF-08). The `Let's go!` button is **always tappable** — 🎈 we never trap a child waiting for audio to finish.
- **Explain** — 3–6 illustrated explainer cards, one at a time (FR-LSN-02, spec 44): a title, a short text of at most 60 words, and a picture or a diagram — a number line, a ten-frame, a fraction bar, a labelled picture or a bar chart ([`design.md §8`](./design.md#8-component-architecture)). The 🔊 button reads the card aloud with each word highlighted, like the story reader. The child moves at their own pace, can go back and re-read freely, and the step completes on the last card. This replaces the 1–3 minute lesson video, removed 2026-12-16 (requirements §12 resolution 10).
- **Activity** — One hands-on practice task (see §4.4).
- **Quiz** — 5–8 gentle questions, with a hint after a wrong try (see §4.5).
- **Reward** — The celebration payoff (see §4.6).

### 4.4 The four activity types

All four share the same emotional contract: **immediate, joyful feedback on success; a soft, encouraging nudge on a miss; infinite retries; no score, no failure, ever.**

```mermaid
flowchart TD
    Entry[Activity opens<br/>instruction text + icon · 🔊 on demand] --> Type{Activity type}

    Type --> DD["✋ Drag & Drop<br/>drag item → target"]
    Type --> TR["✏️ Trace<br/>follow dotted letter/number"]
    Type --> MA["🔗 Match<br/>tap pairs across two sets"]
    Type --> PZ["🧩 Puzzle<br/>drag pieces into image"]

    DD --> FB
    TR --> FB
    MA --> FB
    PZ --> FB
    FB{Right placement?}
    FB -->|Yes| Win[🎉 Locks in · confetti · cheer]
    FB -->|No| Soft[Snaps back · wiggle · kind voice]
    Soft --> Retry[Try again — unlimited] --> FB
    Win --> Complete{All done?}
    Complete -->|No| FB
    Complete -->|Yes| Cele[~1.5s mini-celebration → Quiz]
```

| Type | What the child does | Success feel | Miss feel |
|------|--------------------|--------------|-----------|
| **Drag & Drop** | Drags item cards from a tray onto big target zones (≥48px) | Item locks + confetti burst at finger + cheer | Snaps back to tray with a wiggle + warm voice |
| **Trace** | Traces a dotted Bangla or English letter, a Bangla conjunct, or a number (FR-ACT-02); a crayon ink-trail follows the finger | 🎈 Tolerant — only ~90% coverage needed; drift is fine; each completed stroke cheers | Drifting off-path triggers *no* error; continue where you left off |
| **Match** | Taps a card, then its pair in the other set | Both lock with a shared pastel color + a line drawn between them + cheer | Both wiggle, selection clears, try again |
| **Puzzle** | Drags image pieces onto a faint "ghost" of the full picture | Piece snaps to full opacity + locks; full image shines when done | Piece snaps back to tray + wiggle |

🎈 **Why this works for kids:** the child is *never wrong* — only "not yet." The wiggle reads as playful, the voice stays warm, and there's no counter shaming them. Mastery comes from safe repetition.

### 4.5 The quiz — low-pressure by design

Quizzes end every lesson but must feel like **more play, not an exam**. **5–8 questions** (FR-LSN-04), one at a time, readable text with a read-aloud button, and a friendly "fruit dot" progress strip. The quiz grows with the child: every question is tagged easy, medium or hard, and the server picks the mix from the child's recent accuracy in that subject — more easy questions after a hard week, more hard ones after a strong one — by fixed rules, with no model running while the child plays (FR-QUIZ-10, spec 48).

```mermaid
flowchart TD
    Start[Quiz begins<br/>🍎 fruit-dot progress strip] --> Qn[Question N appears]
    Qn --> Audio[Question text · 🔊 read-aloud button<br/>auto-plays if read-aloud is on]
    Audio --> Fmt{Question format}
    Fmt --> MCQ["Multiple choice<br/>tap one of 3–4 big cards"]
    Fmt --> Pic["Picture select<br/>tap one image in a 2×2 grid"]
    Fmt --> Pair["Match pair<br/>tap-tap across two sets"]
    Fmt --> Drag["Drag answer<br/>drag option into the blank"]

    MCQ --> Ans{Correct?}
    Pic --> Ans
    Pair --> Ans
    Drag --> Ans
    Ans -->|Yes| Right[Card glows green · cheer · auto-advance ~1.2s]
    Ans -->|No| Wrong[Choice dims to 40% · kind voice · retry remaining 🎈]
    Wrong --> Hint["💡 Hint button appears<br/>(1–2 pre-written hints, spec 48)"]
    Hint --> Qn
    Right --> More{More questions?}
    More -->|Yes| Qn
    More -->|No| Score[⭐ Score screen:<br/>one big star per question<br/>NO red marks · NO % · mascot praise]
    Score --> Reward([Reward celebration])
```

🎈 **No-pressure guarantees:**
- **A single tap commits** — no "select then confirm" double-step.
- **Wrong answers dim gently** (40% opacity) and play an *encouraging* voice — never a red ✗, never a buzzer.
- **A hint after a wrong try** (FR-QUIZ-09, spec 48): a 💡 button offers one of the question's 1–2 hints — it points at what to look at, never gives the answer away. Hints were approved by a human with the quiz; nothing is generated while the child plays (FR-AI-16). Using a hint lowers that question's coins but never blocks progress.
- **Read-aloud follows the child's setting** — on by default for Class 1–2, off for Class 3–5; the 🔊 button works either way, and is hidden on a question that has no audio (FR-QUIZ-05).
- **The score screen never shows a percentage or grey/empty stars.** It shows a filled star per question and the mascot always praises the child, regardless of score.
- The child cannot "lose."

### 4.6 The reward celebration

This is the **emotional peak** of every lesson — the moment that makes a child want to do "just one more."

```mermaid
flowchart TD
    Done[Quiz finished] --> Stars[⭐ Stars pop in one-by-one<br/>+ confetti, ~400ms apart]
    Stars --> Coins[🪙 Coin counter ticks up 0→N<br/>with clink sounds]
    Coins --> Mascot[🎭 Mascot bounces<br/>🗣️ 'Awesome job!']
    Mascot --> Badge{New badge earned?}
    Badge -->|Yes| BadgeCard[🏅 Badge card flips in<br/>name spoken aloud]
    Badge -->|No| CharCheck
    BadgeCard --> CharCheck{New character unlocked?}
    CharCheck -->|Yes| CharCard[🦁 Character reveal card]
    CharCheck -->|No| StreakCheck
    CharCard --> StreakCheck{Streak milestone? 3 or 7 days}
    StreakCheck -->|Yes| Fire[🔥 Flame + fireworks<br/>special streak audio]
    StreakCheck -->|No| Totals
    Fire --> Totals[Updated ⭐ & 🪙 totals]
    Totals --> DoneBtn["Big 'Done!' button (≥96px)<br/>→ back to subject"]
```

**What's earned (server-computed):**
- **+2 stars** for completing the lesson, **+1 star** for attempting the quiz.
- **+2 coins** for a quiz answer right first time, **+1** for one right on the second try without a hint, and none after that or once a hint was opened (FR-QUIZ-09, spec 48).
- **+5 coins** once per day for the first activity completed.

🎈 **Resilience:** even if the network hiccups and the server can't confirm, **the celebration still plays warmly** — the child never sees an error or blank screen. And on a *replay*, the celebration is identical even though no new rewards are granted — the child never feels "this counted for nothing."

♿ All celebrations respect `prefers-reduced-motion`: animations become calm static reveals, and the flame loop is disabled for motion-sensitive children.

### 4.7 Badges, characters & streaks

Three long-term motivators that pull the child back day after day.

```mermaid
flowchart LR
    subgraph Badges["🏅 Badges (milestones)"]
        B1[Bangla Reader · English Explorer]
        B2[Math Champion · Science Star]
        B3[Reading Star · 10 stories]
        B5[Streak Starter · 3 days]
        B6[Week Warrior · 7 days]
    end
    subgraph Chars["🦁 Characters (unlock with rewards)"]
        C0[Start: 1 default avatar] --> C1[Unlock more with<br/>stars / coins / badges]
        C1 --> CLock[Locked = friendly silhouette + 🔒<br/>tap → 'Keep learning to unlock!']
    end
    subgraph Streak["🔥 Streaks (daily habit)"]
        S0[≥1 activity today] --> S1[Streak +1<br/>once per local day]
        S1 --> S2[3-day & 7-day → big celebration]
        Gap[Miss a day] --> Reset[Resets to 1<br/>longest is kept]
    end
```

🎈 **Locked characters are aspirational, not punishing:** they appear as friendly silhouettes; tapping one plays *"Keep learning to unlock!"* — never an error tone. The child sees the prize they're working toward.

### 4.8 Story library & reader

A calm, always-available corner — separate from lessons — for read-along stories.

```mermaid
flowchart TD
    Home[🏠 Home] -->|tap 📚 Stories| Lib["Story library (/stories)<br/>grid of cover cards"]
    Lib --> Card["Each card: cover ·<br/>title · ✓ if completed"]
    Card -->|1st tap| Speak[🗣️ Title reads aloud + card selects]
    Speak -->|2nd tap| Reader["📖 Reader /stories/:id"]
    Card -->|tap different card| Speak

    Reader --> Page["Full screen, one page at a time:<br/>illustration + large text"]
    Page --> Narr[🔊 Read-aloud button<br/>auto-plays if read-aloud is on]
    Narr --> Nav{Navigate}
    Nav -->|Next / swipe| Page
    Nav -->|Auto-advance ON| Page
    Nav -->|last page| Finish["🎬 Finish screen:<br/>moral read aloud<br/>+1⭐ +5🪙 (first read only)"]
    Finish --> Quiz["❓ 'Answer questions'<br/>3–5 questions about the story<br/>practice only"]
    Quiz --> Lib
    Finish --> Again[📕 'Read again' — free, unlimited]
    Finish --> Back[📚 'More stories']
    Again --> Reader
```

- **Reading earns a small reward once** (1 star + 5 coins on first completion); 🎈 **replays are unlimited and free**, encouraging the re-reading that builds fluency.
- **The quiz asks what the story said and what it teaches** (FR-STORY-10). Answers are not recorded and earn nothing, so a wrong one costs nothing. A story without questions goes straight back to the library.
- **Turning a page makes no sound**, so nothing interrupts the reading.
- **Orientation:** portrait = illustration on top, text below; landscape = illustration left, text + controls right.
- **Auto-advance** turns each page ~1.5s after narration ends; manual navigation cancels it. It was on by default for pre-readers; for ages 6–10 it follows the read-aloud preference — on for a child with read-aloud on, **off** otherwise (FR-PROF-08, spec 43). Narration plays on demand, automatically when read-aloud is on (FR-STORY-02).

### 4.9 Kid-UX golden rules

These are the non-negotiable rules that protect the child's joy. Every new screen must pass all ten.

| # | Rule | Why it matters to a child |
|---|------|---------------------------|
| 1 | **No fail states** | A young child quits forever after one "wrong" buzzer. |
| 2 | **Read first, hear on demand** | Early readers read short text themselves; a 🔊 button reads any of it aloud. (Was "voice-first" for pre-readers until 2026-12-16.) |
| 3 | **Big touch targets (≥48px; 64px for the primary action)** | Small fingers, less precision than an adult. |
| 4 | **One thing at a time** | No menus, no choices to overwhelm. |
| 5 | **Instant feedback** | Taps respond at the moment of contact. |
| 6 | **Predictable structure** | Same 5 steps every lesson = comfort. |
| 7 | **Celebration over scoring** | The payoff is joy, not a grade. |
| 8 | **Always an escape** | A safe Back/Home corner, never forced. |
| 9 | **Respect reduced-motion** | Comfort for sensitive kids. |
| 10 | **Playful immersion** | Mascots + themes make it play, not school. |

---

## 5. Parent journey

The parent is the **gatekeeper and observer**. Their journey is efficient, trust-building, and safety-first.

```mermaid
flowchart TD
    Start([Parent opens app]) --> Google["Sign in with Google<br/>(no email/password)"]
    Google --> Consent{Consent given?}
    Consent -->|No| C["📋 COPPA consent screen<br/>must tick checkbox 🔒"]
    C --> Child1["👶 Create first child profile"]
    Child1 --> Dash
    Consent -->|Yes| Dash["📊 Parent Dashboard"]

    Dash --> D1[Per-child progress]
    Dash --> D2[Weekly reports]
    Dash --> D4[Manage profiles]
    Dash --> D6["👤 Account menu:<br/>settings · sign out"]
    Dash --> D7["🎮 Back to kid mode"]
    D6 -->|Sign out 🔒| Home["🏠 Homepage /"]
```

### 5.1 First-time setup

A mandatory, ordered onboarding the very first time a parent signs in:

```mermaid
flowchart LR
    L["1 · Continue with Google"] --> Co["2 · COPPA consent<br/>(unchecked box must be ticked)"]
    Co --> Ch["3 · First child profile<br/>name · age · class · language · avatar"]
    Ch --> Done([Parent area])
```

- **Google only** — there is no email/password field anywhere. One "Continue with Google" button, in the **Parent sign-in** dialog. On the homepage it opens from **Parent sign-in** (`/?signin=parent`), and from **Start learning** when nobody is signed in; a signed-out visit to a `/parent/*` page lands there too. A signed-out session on the child's screens gets the same dialog in place, with no close button, rather than being sent to the homepage — the homepage carries external links and a child must not reach it (NFR-SAFE-07).
- 🔒 **Consent before any child** (`/parent/onboarding/consent`) — no child-profile UI is reachable until consent is recorded (COPPA). The button stays disabled until the box is ticked.
- **First child** (`/parent/onboarding/child`) — first name (1–50 characters), age (6–10), class (a **Class 1–5** picker; at MVP only Class 1–3 are offered, Class 4–5 follow in Phase 2), language (English / Bangla), and an avatar from a starter grid (FR-PROF-02). Read-aloud is set from the class — on for Class 1–2, off for Class 3–5 — and the parent can change it later (FR-PROF-08). The age and class options change in spec 42; until then the form offers ages 3–6 and Nursery / KG-1.

### 5.2 Reaching the parent area

There is **no parental gate**. A signed-in Google session reaches every `/parent/*` page directly.

```mermaid
flowchart TD
    Enter[Parent navigates to any /parent/* page] --> Signed{Signed in?}
    Signed -->|No| Login["→ Sign-in dialog on the homepage"]
    Signed -->|Yes| Onboarded{Consent + at least one profile?}
    Onboarded -->|No| Steps[→ The missing onboarding step]
    Onboarded -->|Yes| Allow[Show the page ✅]
```

The PIN gate that used to sit here — a 15-minute server-side grant, a blocking modal, escalating
lockouts — was **removed on 2026-09-09** for simplicity, retiring FR-AUTH-04.

**What that costs, stated plainly:** the Google session persists on a shared family tablet, so the
lock icon in the Student Portal is a one-tap door into the parent area, and the parent area can
edit and delete child profiles. The two things that soften it are deliberate and documented:

- The exit stays **visually dull** — an anonymous lock on every screen a child is using, named
  only on `/select-profile` where no child is playing yet (see §4.2).
- **Account deletion is still two-step**, behind a single-use token that expires in 15 minutes.
  It is the one action that asks twice.

### 5.3 Managing child profiles

```mermaid
flowchart TD
    List["👨‍👩‍👧 Children page<br/>cards: avatar · name · class · language"] --> Add{Fewer than 5?}
    Add -->|Yes| Create["+ Add child<br/>name · age · class · language · avatar"]
    Add -->|No| Hidden["'Add' hidden<br/>'Maximum of 5 children reached'"]
    List --> Edit[✏️ Edit any field anytime]
    List --> Del["🗑️ Delete<br/>(type child's exact name to confirm)"]
    Del --> Cascade[Removes ALL that child's data:<br/>progress, rewards, streaks, reports 🔒]
    Create --> List
```

- **Routes:** the list is `/parent/children`, adding is `/parent/children/new`, editing is `/parent/children/[id]/edit`.
- **Up to 5 profiles** per account; the Add button disappears at the limit.
- **Edit anything, anytime** — name, age, class, language, avatar, and the read-aloud setting (FR-PROF-08).
- 🔒 **Delete is guarded** — the parent must type the child's exact first name before the delete button enables, preventing accidental one-tap loss. Deletion cascades: all of that child's progress, quiz responses, rewards, streaks, and reports are removed.

### 5.4 The dashboard

**Getting around.** Every parent page past onboarding sits under one persistent top bar, so navigation is a property of the surface rather than something each screen remembers to offer:

```mermaid
flowchart LR
    Bar["KidLearn · Progress | Children | Weekly report · 🎮 · 🌐 · 👤"] --> Nav["Section links<br/>current one highlighted"]
    Bar --> Lang["🌐 Language switch (EN ⇄ BN)"]
    Bar --> Menu["👤 Account menu"]
    Menu --> Who["Name + email<br/>(read-only)"]
    Bar --> Kid["🎮 Back to kid mode<br/>→ /select-profile"]
    Menu --> Set["⚙️ Settings<br/>→ /parent/settings"]
    Menu --> Out["🚪 Sign out<br/>→ / (homepage) 🔒"]
```

- **Three section links** — Progress, Children, Weekly report — with the current one marked (`aria-current="page"`). On a phone or an upright tablet they wrap to a row of their own rather than hiding behind a hamburger; three short labels fit, and a menu to reach three places is worse than no menu.
- **The account menu** carries the parent's Google name and email, *Settings* (account deletion, §5.6), and *Sign out*.
- **Back to kid mode** is a yellow button on the bar itself, labelled at every width and full-width on a phone. It is the only route from the dashboard to the student portal, so it must never be hidden in a menu or reduced to an icon.
- 🔒 **Sign out** revokes the session server-side (FR-AUTH-07), which ends the active child profile with it, and returns to the homepage (`/`).
- **The bar is absent during onboarding** (consent, first child). There is nowhere to navigate to yet, and a sign-out control mid-consent is a dead end rather than an escape. Both steps carry one quiet *Account settings* link, so a parent who declines the terms, or has deleted every child, can still delete the account.

**Progress** (`/parent`) is a per-child summary. A child-switcher (tabs) sits below the bar; the selected child persists in the URL as `?child=<id>`. Under it, a card shows the child's avatar, class, current streak, stars and badges (only those above zero) and links to their weekly report.

```mermaid
flowchart TD
    Dash["📊 Dashboard (per child)"] --> Tabs[Child switcher tabs]
    Dash --> Time["⏱️ Learning time<br/>Today · This week · This month"]
    Dash --> Subj["📚 Subject progress<br/>% bar per subject<br/>+ Strongest / Needs-practice chips"]
    Dash --> Recent["🕒 Recent activity (last 20)<br/>📘 lessons · 📖 stories · 🏅 badges<br/>with relative dates"]

    Subj --> Empty1{Brand-new child?}
    Empty1 -->|Yes| Friendly["'No adventures yet —<br/>Maya's progress will appear here!'"]
```

- **Learning time** in three ranges, formatted human-readably ("1h 35m"), computed server-side from session events.
- **Subject progress** as CSS progress bars, with "Strongest" and "Needs practice" highlight chips (suppressed for brand-new children so no one is shamed at zero).
- **Recent activity** — a timeline of the last 20 events with relative dates ("2 hours ago").
- 🎈 **Warm empty states** everywhere — never raw zeros or `NaN`.

### 5.5 Weekly reports

A digest generated per child, per week (Monday–Sunday), viewable anytime at `/parent/reports`.

```mermaid
flowchart TD
    Open["📈 Reports page"] --> Latest["Latest week card"]
    Latest --> Stats["Stats grid:<br/>active days · learning time ·<br/>lessons · stories · quiz accuracy per subject ·<br/>key terms met"]
    Latest --> BadgesW[🏅 Badges earned this week]
    Latest --> Note["💬 Encouraging note in a<br/>mascot speech bubble"]
    Open --> Past["Past weeks list →<br/>tap to view any prior week"]
```

- Captures **active days, learning minutes, key terms met, lessons & stories completed, quiz accuracy (first-attempt) per subject, badges earned**, plus an **encouraging note** (FR-DASH-05).
- The note is chosen from deterministic, localized templates (e.g., *"Amazing! You learned every single day this week!"* for a 7-day week; *"Every little bit counts!"* as a gentle fallback) — positive in every case.
- Reports are generated lazily on first view and/or by a weekly cron, and are idempotent (re-running never duplicates).

### 5.6 Account & data deletion

```mermaid
flowchart LR
    Req["Settings → Delete my account"] --> Token["Confirmation opens<br/>(valid 15 min)"]
    Token --> Confirm["Type account email<br/>→ Delete everything"]
    Confirm --> Wipe["🔒 Single transaction wipes:<br/>all children + all their data<br/>+ parent + auth account"]
    Wipe --> Gone([Permanent · GDPR erasure])
```

A two-step, intentional flow: request → confirm. On confirmation, **everything** is permanently erased in one transaction — all child profiles and their data, the parent record, and the auth account. No soft-delete (GDPR right-to-erasure).

- **Route:** `/parent/settings`, from the account menu or the *Account settings* link on the onboarding steps. It opens for any signed-in parent, with or without current consent or a child profile (FR-AUTH-05).
- 🔒 **Guarded twice** — the first button only asks the server for a single-use token; the final one stays disabled until the parent types the account's email address. After 15 minutes the parent is asked to start again.
- **Afterwards** the dialog says the account has been deleted and leads to the homepage.

---

## 6. Admin journey

The admin is the **content factory and the safety gate**. Their interface is a plain, professional, desktop-first CMS — deliberately the opposite of the child surface (no mascots, no pastels).

```mermaid
flowchart TD
    Login["🔐 Admin sign-in dialog on /<br/>email + password"] --> CMS["CMS workspace /admin<br/>(sidebar nav)"]
    CMS --> Content["Content<br/>📚 Curriculum · 📖 Stories · 🏅 Badges"]
    CMS --> Insights["Insights<br/>📊 Analytics · 👪 Parents"]
    CMS --> Help["Help<br/>📘 Curriculum guide"]
```

### 6.1 Login & workspace

- **Admin sign-in** — a dialog on the homepage (`/?signin=admin`, opened by the *Admin sign-in* link), plain email + password (no signup, no password reset link at MVP). It leaves a parent signed in to the same browser as they were. `/admin/login` only redirects to it; a signed-out visit to any `/admin/*` page lands on it, and so does signing out. Admins are seeded internally; parent Google accounts are rejected from admin routes, and vice-versa.
- **Workspace** — a fixed left sidebar (collapses to a scrolling top bar under 768px) with six sections in three groups, each at `/admin/<section>`.
- **Analytics** — four platform totals, then a table for each class showing, per subject, how many children have started, how many lessons are done, the share of the class's lessons that is, and the average quiz score. Totals only; no child is named, and nothing is shown for a class of fewer than five children, a subject fewer than five have started, or an average of fewer than five children's scores. A child is counted once their parent accepts the current permission text.
- **Parents** — every parent, newest first, with name, email, joining date and their children's first names and classes. The search box matches any of those names or the email. Until a parent accepts the current permission text, their row says how many children they have and no more.

### 6.2 Building the curriculum

At `/admin/curriculum`: a three-pane tree, **Subjects → Topics → Lessons**, each draggable to reorder (keyboard reordering works too). The order of subjects is the order of the cards on a child's home page, and the subject form sets a card's two colours and picture.

Class buttons above the panes show one class at a time, starting on **Class 1**; **All classes** shows everything. **Drafts only** leaves the rows that are drafts or have a draft inside, and each subject and topic says how many lessons and drafts it holds. New content starts with the class on screen ticked. The class, filter and selected row are remembered until the tab is closed, so coming back from the quiz or activity editor returns to the same lesson. A row that belongs to several classes has one order, shared by all of them.

```mermaid
flowchart LR
    Subjects["Subjects pane<br/>create · reorder · publish · delete"] -->|select| Topics["Topics pane<br/>create · reorder · publish · delete"]
    Topics -->|select| Lessons["Lessons pane<br/>create · reorder · preview · publish · delete"]
    Lessons -->|click| Form["Lesson edit dialog<br/>(en / bn tabs)"]
    Form --> Fields["Per language: title · intro script · explainer cards<br/>Shared: class levels ·<br/>activity id · quiz id · concepts introduced"]
```

Lessons are authored per-locale (English/Bangla tabs) for the title and the intro script the mascot speaks. The 3–6 explainer cards are one shared payload with both languages side by side, so every card's picture or diagram is the same in English and Bangla (spec 44). Shared fields: class levels (Class 1–5), the activity and quiz they use, and the concepts they introduce (`letter:A`, `number:7`). **New activity** on a selected lesson links the saved activity to that lesson, as **Create quiz** does for a quiz, and **Preview** opens it in English or Bangla. The step-by-step walkthrough for authors is the first section of `/admin/guide`. The weekly report's key terms come from the cards' `keyTerm`s instead of these concepts.

### 6.3 Pictures, audio & content editors

```mermaid
flowchart TD
    Field["🖼️ Picture or audio field in any form:<br/>explainer card · story cover and page · quiz ·<br/>activity · subject character · badge icon"] --> Up["Choose or drop a file<br/>→ preview shows at once"]
    Up --> Cloud["Direct upload to Cloudinary<br/>(bytes bypass our server)"]
    Cloud --> Register[Registered and set on the field]
    Field --> Earlier["Use an earlier one"] --> Register

    Editors["Content editors<br/>/admin/curriculum/quiz/:id · /activity/:id"] --> QE["Quiz question editor<br/>format → fields → LIVE validation<br/>→ live preview (real renderer)"]
    Editors --> AE["Activity editor<br/>type → fields → live preview"]
    Editors --> XE["Explainer-card editor (spec 44)<br/>cards → layout · text · image or diagram<br/>→ live preview"]
    Editors --> BE["Badge editor<br/>name · icon · rule type + params"]
```

- **There is no separate media section.** A file is uploaded in the form where it is used, and the form cannot be saved until the upload ends. "Use an earlier one" offers what was uploaded before.
- **Uploads** go **directly to Cloudinary** — only the resulting URL/metadata is registered in the database. Video upload is removed with the lesson video (FR-CMS-02, spec 44); audio and images remain.
- **Editors** validate against shared Zod schemas in real time and show a **live preview using the exact component the child will see** — what the admin builds is what the child gets.

### 6.4 Writing content

Content is written on the admin's own computer with Claude Code, not on the website, which runs no AI (FR-AI-10). The full walkthrough is the [content authoring playbook](./content-authoring-playbook.md).

```mermaid
flowchart LR
    Write["✍️ Claude Code writes a file<br/>lesson + cards + activity + quiz, or a story"] --> Load["content:load<br/>checks schemas + class rules"]
    Load -->|problems listed| Write
    Load -->|saved as DRAFT| Local["Local database"]
    Local --> Review(["→ Review, §6.5"])
```

A lesson can also be built by hand in the editors above. Both end as the same rows and go through the same review.

### 6.5 Reviewing — the human gate

This is the **single most important safety mechanism** in the whole system: nothing reaches a child until a person publishes it.

```mermaid
flowchart TD
    Draft["Draft in the local CMS"] --> Play["Read it · play the preview<br/>in English and Bangla"]
    Play --> Decide{Is it right?}
    Decide -->|No| Fix["Edit it, or correct the file<br/>and load it again"] --> Play
    Decide -->|Yes| Pub["Publish locally"]
    Pub --> Preview["content:push<br/>preview of every change"]
    Preview -->|"--apply + type the host name"| Live["✅ Live for children"]
```

🔒 Publishing is refused for a lesson without explainer cards, for a story with fewer than 6 pages or a quiz of only 1 or 2 questions, and for anything that uses a picture or clip the media library does not hold. A push sends published content only, never deletes or unpublishes a lesson or story, and never touches a child's progress.

### 6.6 Publishing lifecycle

All content moves through one status machine. Only `published` is visible to students.

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> published: Publish
    published --> draft: Back to draft
    draft --> [*]: Delete
    published --> [*]: Delete
```

🔒 A published row cannot be edited until it is back in draft, so a child never sees a half-finished change. The student query filters to `published` only.

**Delete** is permanent and works in either status. The dialog first asks the server what goes with the row and how many children are affected. A subject takes its topics and lessons; a lesson takes its quiz, and its activity unless another lesson uses it; a deleted quiz or activity leaves its lesson. Children lose their progress, answers or earned badge on what is deleted, and keep the stars and coins.

---

## 7. Cross-cutting: how content reaches a child

Tying the three journeys together — the full lifecycle of one lesson, from idea to a child's smile:

```mermaid
flowchart LR
    A1["🛠️ Admin writes lesson locally"] --> A2["🔍 Review + preview"]
    A2 -->|human approves| A3["✅ Published + pushed"]
    P1["👩 Parent creates child profile<br/>(class + language)"] -.sets the filter.-> C1
    A3 -->|filtered by class+language| C1["👧 Child sees the lesson tile"]
    C1 --> C2["Plays 5-step lesson"]
    C2 --> C3["🎉 Earns stars/coins/badges"]
    C3 --> S1["Server records progress + minutes"]
    S1 --> R1["📈 Parent sees it in dashboard<br/>+ weekly report"]
```

> **The loop closes:** the admin's approved content, filtered to the child's class and language, becomes the child's joyful adventure — and the child's joyful effort becomes the parent's weekly report. Three journeys, one virtuous circle.

---

## 8. UX principles summary

**For the child (the priority):**
- Joy over assessment. Encouragement over correction. Read first, hear on demand. There is no failure — only "not yet."
- Predictable structure (same 5 steps) creates safety; celebration creates the pull to return tomorrow.

**For the parent:**
- Trust through transparency (clear progress, honest reports) — with minimal friction for the things they do often (switching kids) and deliberate friction for the rare, dangerous things (deleting data).

**For the admin:**
- Safety through the mandatory human gate, and confidence through live previews and a push that shows every change first.

**The thread through all three:** the child never sees the machinery. The parent and admin do all the work so that, for a 6-to-10-year-old in Class 1–5, KidLearn feels like nothing more than a wonderful place to play and grow.

---

_End of User Journey & User Manual — KidLearn v1.0_
