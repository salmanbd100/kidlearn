# 54 — Subjects Replace Worlds

> **Status:** design approved 2026-12-29; built on `feat/subjects-replace-worlds`.
> **Requirement IDs:** FR-CURR-01, FR-WORLD-01..05 (retired), FR-STORY-04, FR-CMS-02, NFR-A11Y-01.

## Why

The owner wants a child to choose by subject (Bangla, English, General Knowledge…), not by Jungle, Ocean or Space.
Every lesson already belongs to a subject through its topic, so the world is a second label that tells a child nothing
about what they will learn.

**Goals:** subjects on the home page; no worlds left in the product; a new General Knowledge subject for Class 1–5.

**Non-goals:** writing General Knowledge lessons, changing lesson steps, rewards or a child's progress, categorising
stories by subject.

**Must not happen:** a child loses progress, a published lesson disappears, or General Knowledge is presented as an
NCTB subject.

## Approaches

| | Trade-off | |
| --- | --- | --- |
| **A. Remove worlds; the subject carries the look** | One idea instead of two, for children and authors. Touches every layer and needs a migration | **Recommended** |
| B. Show subjects, keep worlds behind the scenes | Smaller change, but every lesson and story still needs a world nobody sees, and a draft world still hides lessons | Rejected |
| C. Rename the three world rows to subject names | Data only, but duplicates subjects and lets a lesson's two labels disagree | Rejected |

General Knowledge is a **new subject beside the current five** (owner's decision, 2026-12-29).

## What a child sees

```
 Pick a subject!
 ┌──────────┐ ┌──────────┐ ┌──────────┐
 │    অ     │ │   Abc    │ │   123    │
 │  Bangla  │ │ English  │ │  Maths   │
 │  Coming  │ │  Coming  │ │ 3 of 3 ✓ │
 └──────────┘ └──────────┘ └──────────┘
 ┌──────────┐
 │    💡    │   (a Lucide icon, not an emoji)
 │ General  │
 │ Knowledge│
 └──────────┘
```

- **Home:** one card for each published subject of the child's class, in the admin's order. Class 1–2 see four,
  Class 3–5 see six. A subject with no lesson for the class says "Coming soon" and is not a button, as worlds do now.
- **Grid:** two across on a phone, three from `sm`; four subjects sit two by two until `lg`, then four in a row.
- **Subject page** `/subject/[subjectId]`: the world page's layout, with the subject's banner over its topics and
  lessons. `/world/*` redirects to `/home`.
- **Next lesson:** same rule, by subject: the subject played last, then the others in screen order.
- **Lessons:** the character that greets and cheers stays. It now comes from the subject. The back arrow returns to the
  subject page.
- **Stories:** no world colour or mascot on the card, and listed oldest first.

## Data

`Subject` gains:

- `palette` (JSON, as on `World` today) — the card and banner gradient.
- `icon` — one key from a closed list in `@kidlearn/types`: `bangla`, `english`, `numbers`, `science`, `globe`, `idea`,
  `book`. The web draws it: large letters or numerals for the first three, Lucide icons for the rest. `book` is the
  default, so a new subject needs no code.
- `mascotAssetId` — the lesson character, optional.

`World`, `WorldTranslation`, `Lesson.worldId` and `Story.worldId` are dropped.

| Subject | Icon | Gradient | Character carried over |
| --- | --- | --- | --- |
| Bangla | `bangla` | `#2E7D32` → `#A5D6A7` | Jungle's |
| English | `english` | `#0277BD` → `#80DEEA` | Jungle's |
| Mathematics | `numbers` | `#E65100` → `#FFCC80` | Ocean's |
| Primary Science | `science` | `#6A1B9A` → `#CE93D8` | Space's |
| Bangladesh & Global Studies | `globe` | `#C62828` → `#FFAB91` | Jungle's |
| General Knowledge | `idea` | `#F9A825` → `#FFF59D` | none until one is uploaded |

One migration adds the columns, fills them for the five existing subjects from this table, then drops the worlds.
Lessons, stories and progress rows keep their ids.

**A lesson hidden only by an unpublished world would become visible.** The migration stops with a message if a published
lesson or story sits in a world that is not published, so a person decides first.

### General Knowledge

`general-knowledge`, সাধারণ জ্ঞান, Class 1–5, last in order. Starter topics, published and empty like the others:

| Topic | Bangla | Slug | Classes |
| --- | --- | --- | --- |
| Things around us | আমাদের চারপাশ | `gk-around-us` | 1, 2, 3 |
| Animals and birds | পশুপাখি | `gk-animals-birds` | 1, 2, 3 |
| Know Bangladesh | বাংলাদেশকে জানি | `gk-bangladesh` | 1, 2, 3 |
| Our world | আমাদের পৃথিবী | `gk-our-world` | 2, 3 |

FR-CURR-01 will say it is KidLearn's own addition, not an NCTB subject. It gets no subject badge yet.

## API

- `GET /api/content/home` replaces `GET /api/content/worlds` and returns `subjects`, `nextLesson` and `hasStories`.
- `GET /api/content/subjects/{id}/lessons` replaces `GET /api/content/worlds/{id}/lessons`.
- Lesson detail returns `subject` in place of `world` and `worldId`; `nextLesson` returns `subjectId`; stories drop
  `world`.
- The world gate leaves `visibleLessonWhere`, the story queries, the dashboard feed and the weekly report. The lesson,
  topic, subject and class gates stay.
- Admin: the `/worlds` routes go; subject create and update accept `palette`, `icon` and `mascotAssetId`.

## Admin and content scripts

- Curriculum loses the Worlds column and the lesson form's World field. The subject form gains two colours and an icon.
- Media → Attach offers "Subject character" in place of "World mascot".
- Stories no longer show a world. The admin guide's diagrams, steps and visibility checker drop it too.
- `content:load`: lesson and story files no longer take `world`. A file that still has it is refused with a clear error.
- `content:push`: subjects carry palette, icon and character, and a subject keeps production's character as worlds do
  now. `push-content.db.test.ts` must cover all three new columns.
- The seed, the `create-content` skill and its examples, and the authoring playbook follow.

## Words and documents

- Strings in `en` and `bn`: "Pick a subject!" / "একটি বিষয় বেছে নাও!", and the subject page's messages.
- The `home` clips stay: they are one second of silence in both languages, so nothing says "Pick a world!" aloud. The line
  to record for them is now "Pick a subject!". The `world` clips, also silent, move to the subject page as `subject`.
- Requirements §5.3–5.4, `design.md`, `database-design.md`, the journey manual, the mobile plan and its M11, M12 and M22
  files, the runbook, and the tracker. Finished specs stay as history.

## Release

1. Back up production. The migration drops tables, so the previous API cannot run after it: going back means restoring
   the backup.
2. Deploy the API with `--migrate`, then the website. Between the two, a child's home page shows its error state with a
   retry.
3. Run the reference seed, which adds General Knowledge and its topics and changes no existing row. `content:push` alone
   would not send it until it has a published lesson.

## Done when

- Class 1 sees four subjects and Class 3 sees six, in both languages, at 360, 768 and 1280px.
- The three Mathematics lessons still open and still count as done for a child who finished them.
- A search for "world" in app code finds only the ordinary word.
- A database test proves the migration's guard, and `pnpm verify` passes.

## Left to the builder

File and component names, the exact icon art, and whether the shared gradient helper moves or is renamed.
