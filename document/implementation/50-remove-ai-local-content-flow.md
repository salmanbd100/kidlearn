# 50 — Remove In-App AI; Local-to-Production Content Flow

> **Status:** approved 2026-12-28, implemented 2026-12-29.
> **Depends on:** 44, 48. **Supersedes:** 41, 45, 46, 47, 49 Phase A's AI note and Phase B.
> **Branch:** cut from `class-1-content-guide` (PR 133 edits the same guide files).

## Why

There is no budget or API key to run AI inside the website. Content will be written on the owner's Mac
with Claude Code, tested against the local database, and then moved to production.

**Goals**

- No AI provider, MCP endpoint, AI Queue or AI assistants page in the code, the admin panel or the schema.
- One command to load a lesson, quiz or story that Claude Code wrote into the local database as a draft.
- One command to move tested content from local to production, showing every change before making it.

**Non-goals:** narration (no audio is generated or loaded); two-way sync; pushing badges, characters,
parents, children or progress; running a push from CI.

**Must never happen:** a push deletes production content, alters a child's progress, or publishes
something that is not published locally.

## Approaches

| | Trade-off | |
| --- | --- | --- |
| **A. Local database is the source** | Includes edits made in the local admin panel. Content is not in git | **Chosen by the owner** |
| B. JSON files in git are the source | Full history, but admin panel edits are lost unless exported back | Rejected |
| C. `pg_dump` and restore | No code, but breaks foreign keys from children's progress, and reference rows have different ids in each database | Ruled out |

Narration: the owner chose **none for now**. A clip uploaded by hand in the media library still works and
is still pushed.

## Part 1 — Removal

| Area | Removed | Kept |
| --- | --- | --- |
| Server | `modules/admin/ai`, `modules/mcp`, `modules/admin/access-tokens`, `job-breadcrumb`, `assertAiPublishable`, AI usage analytics, `weekly-note` AI path, their OpenAPI paths, env variables and tests | Editors, media library, status workflow, `EXPLAINER_REQUIRED` and `UNREGISTERED_ASSET` publish checks |
| Admin panel | AI Queue, AI assistants, every Generate button, AI usage card, AI guide sections | Curriculum, Stories, Media, Badges, Analytics, Guide |
| Database | `AIGenerationJob`, `AIProviderCall`, `AdminAccessToken`, their enums, every `aiJobId`, `WeeklyReport.aiNote` | Everything else |
| Packages | `@anthropic-ai/sdk`, `@google/genai`, `openai`, `@modelcontextprotocol/*`; the `admin-ai`, `mcp` and `admin-access-tokens` contracts | — |
| Deploy | AI variables in `compose.yml` and `deploy.sh` | — |
| Public copy | The consent and guide text saying an AI service may write the weekly note | The statement that a person approves everything AI drafts, which stays true |

**Also removed (my call):** character sheets (`CharacterSheet`, the Media screen's Characters tab) and
`StoryPage.illustrationPrompt`. Only the image generator read them.

The weekly report keeps its rule-based note. One migration drops everything, because production is not
live and the local database has no AI rows. It refuses to run if any linked content is still awaiting
AI review, rather than silently clearing the gate.

**Added while building:** the Stories screen only started AI jobs, so it had no way to list or publish a story. It now
lists stories, shows one, and moves it through the status workflow (`GET /stories`, `GET /stories/:id`,
`POST /stories/:id/transition` under `/api/admin/content`).

## Part 2 — Content flow

```
Claude Code ──► content/drafts/*.json ──► pnpm content:load ──► local database (draft)
                                                                      │
                                         test, edit, publish in the local admin panel
                                                                      │
production ◄── pnpm content:push --apply ◄── pnpm content:push (preview)
```

### `pnpm content:load <file>`

- Reads a **lesson** (intro, cards, activity, quiz pool) or a **story**, in both languages.
- Checks it with the existing `@kidlearn/types` schemas and the class rules (card count, words per card,
  pool size, questions per difficulty). Any problem is listed with its path and nothing is saved.
- Always saves as `draft`. A slug that is already here is refused; `--replace` updates that
  draft in place, and refuses if the row has left `draft`.
- An image may be a local file path. It is uploaded to Cloudinary under a name made from its contents, so
  a repeat load does not upload it twice, and it is registered in the media library.
- Refuses any database that is not on `localhost`.

### `pnpm content:push`

- **Preview by default.** `--apply` makes the changes, after typing the production host name to confirm.
- Reads the local database. The production address is asked for with hidden input, or given as
  `CONTENT_TARGET_URL` for that one command. It is never saved or printed.
- Refuses if the source is not local, if both are the same database, or if their migrations differ.
- **Sends** published lessons and stories with the world, subject, topic, activity, quiz and media they
  use. Drafts are skipped.
- **Archives** in production what is archived locally. It never deletes a lesson or story, and content
  that exists only in production is listed and left alone.
- **Matching:** worlds, subjects and topics by slug; lessons, stories, activities, quizzes and questions
  by id, which production keeps from local. The same slug under a different id is reported and skipped.
- **Local wins.** A row edited in the production admin panel since the last push is marked in the preview
  where that can be told: a story, activity or quiz edited on both sides, or a single question, is not marked.
- A question removed locally is removed in production only if no child has answered it. Otherwise that
  lesson is skipped with the reason.
- Content whose media is not on Cloudinary, such as the development sample stories, is skipped. A world is sent without such a mascot.
- Everything is applied in one transaction: all of it or none.

### `create-content` skill

A project skill for Claude Code holding the file format, the class rules and the steps: write the file,
load it, check it in the preview, hand it to the owner. Claude never publishes and never runs
`content:push --apply`.

## Part 3 — Documents

Delete `ai-integration-guide.md`. Rewrite `content-authoring-playbook.md` around this flow. Update
`CLAUDE.md`, the requirements (FR-AI-*), database design, runbook, deployment guide, user manual, standards
and progress tracker. Mark files 41, 45, 46, 47 and 49 as superseded instead of rewriting them.

## Testing

- `content:load` and `content:push` get real-database suites. Push runs between two databases and covers:
  first push, repeat push with no changes, update, archive, differing reference ids, answered question,
  slug conflict, rollback on failure, and progress left untouched.
- The migration is run against a copy of the local database.
- All CI gates pass, and the admin panel is checked in a browser.

## Left to the builder

File layout, the preview's exact wording, and how the shared validation is split.
