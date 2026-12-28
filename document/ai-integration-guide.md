# How AI Works in KidLearn — A Developer's Guide

A beginner-friendly tour of every place AI touches KidLearn: what problem it solves, what each
user sees, how the code is built, how we know it works, and what we gave up to get there. Read it
top to bottom once; afterwards use the [file map](#13-file-map) and the [glossary](#2-glossary)
as a reference.

> **Status.** Describes the code on `dev` as of December 2026 (file 41, MCP content authoring,
> spec 45, the provider layer, and spec 47 Phase A, the AI review, included) **and** the target design of the v2 replan — Class 1–5,
> explainer cards and evals. Anything not built yet is marked with the spec that builds it,
> e.g. *(spec 47)*;
> text without a spec number describes code that exists today. The specs are
> [`implementation/41-mcp-content-authoring.md`](./implementation/41-mcp-content-authoring.md)
> and 44–49 in [`implementation/`](./implementation/00-progress-tracker.md); the requirements are
> the FR-AI rows in
> [`project-requirement-details.md §5.13`](./project-requirement-details.md#513-ai-content-generation-pipeline-fr-ai).
> If this guide and the code disagree about something already built, the code wins — fix the guide.

---

## Contents

1. [The problem AI solves](#1-the-problem-ai-solves)
2. [Glossary](#2-glossary)
3. [The big picture: two doors, one review, one gate](#3-the-big-picture-two-doors-one-review-one-gate)
4. [What each user sees](#4-what-each-user-sees)
5. [Door 1 — Generation inside KidLearn](#5-door-1--generation-inside-kidlearn)
6. [Narration and illustrations](#6-narration-and-illustrations)
7. [Door 2 — Bring your own AI over MCP](#7-door-2--bring-your-own-ai-over-mcp)
8. [The gate — AI review report, then a human](#8-the-gate--ai-review-report-then-a-human)
9. [Cost and abuse controls](#9-cost-and-abuse-controls)
10. [Safety and privacy](#10-safety-and-privacy)
11. [Trade-offs we chose](#11-trade-offs-we-chose)
12. [Data model](#12-data-model)
13. [File map](#13-file-map)
14. [Walkthrough: adding a new kind of generated content](#14-walkthrough-adding-a-new-kind-of-generated-content)
15. [Testing AI code](#15-testing-ai-code)
16. [Configuration](#16-configuration)
17. [Common pitfalls](#17-common-pitfalls)

---

## 1. The problem AI solves

KidLearn teaches children in **Class 1 to Class 5** (ages 6–10) on the Bangladesh **NCTB**
primary curriculum, in **English and Bangla** (FR-CURR-01, FR-I18N-01). Five subjects — Bangla,
English and Mathematics in every class, Primary Science and Bangladesh & Global Studies from
Class 3 — each broken into the chapters of the NCTB textbook. The MVP alone is Class 1–3.

Every lesson needs:

- a child-facing title and a short mascot intro, **in every language**;
- **3–6 explainer cards** (FR-LSN-02): each a title, a body of at most 60 words, and either an
  illustration or a data-driven diagram (number line, ten-frame, fraction bar, labelled picture,
  bar chart), with optional narration;
- **5–8 quiz questions** in four interactive formats, each a strict JSON payload, each tagged
  `easy`, `medium` or `hard` and carrying 1–2 hints (FR-QUIZ-09, FR-QUIZ-10);
- audio for anything read aloud — expected for Class 1–2, optional for Class 3–5 (FR-QUIZ-05);
- illustrations, with recurring characters that look the same in every picture.

A story needs several pages of text, illustration prompts and a moral — again in both languages.

Writing this by hand is the bottleneck. A small team cannot fill five classes across five
subjects. **AI drafts the content; a person decides whether it reaches a child.** That second
half matters more than the first. The audience is early readers: a wrong sum in an answer key,
a science "fact" that is not one, a lesson that teaches a different method from the NCTB book the
child carries to school, or Bangla that reads like a machine translation is a real harm, not a
typo. And because English and Bangla are themselves *subjects*, the language has to be right, not
merely understandable.

So the AI integration has to solve six problems at once:

| Problem | How KidLearn answers it |
| --- | --- |
| **Volume** — too much content to write by hand | Generators draft whole lessons, stories and quizzes in one click (or one chat) |
| **Shape** — content is JSON a game engine renders, not prose | Every model answer is validated against the same Zod schemas the app uses, and retried with the errors when it fails |
| **Quality** — accuracy, NCTB fit, natural Bangla | Each task routed to the provider that does it best (FR-AI-11); a model from a *different* provider writes a review report on every draft (FR-AI-12); a golden-set eval harness measures it (FR-AI-13) |
| **Safety** — the audience is 6–10 | Strict prompt rules, provider safety filters, a moderation pre-check, and a **mandatory human review gate** (FR-AI-07). Nothing is generated live for a child (FR-AI-16) |
| **Cost** — model calls cost money and quota | Daily caps per cost bucket and per provider, every call recorded with an estimated cost (FR-AI-14), and an option to use the admin's own AI subscription instead of ours |
| **Resilience** — free tiers run out and providers have outages | Every task has a fallback provider; the pipeline runs on any single key, and with none the MCP door still works |

---

## 2. Glossary

If you have not worked with LLMs before, these are the words this guide uses.

| Term | Meaning here |
| --- | --- |
| **LLM** | Large language model — Gemini, Claude, GPT. Takes text in, returns text out. |
| **Provider** | A company whose models we call with our own key: Google (Gemini, Cloud TTS), Anthropic (Claude), OpenAI. Each has an **adapter** in our code (`providers/`). |
| **Task** | One kind of AI work: `lesson`, `explainer`, `story`, `quiz`, `parentNote`, `review`, `image`, `tts`, `moderation`. Routing is per task. |
| **Routing table** | Which provider does each task first, and which one it falls back to (`providers/router.ts`). |
| **Fallback** | Trying the next provider in a task's route when the first one is rate-limited, erroring or timing out — never when it refused on safety grounds. |
| **Prompt** | The text we send. A **system prompt** sets the rules ("you write for Class 1–5 children"); a **user prompt** is the specific request ("a Class 2 lesson on adding within 20"). |
| **Prompt version** | An id such as `lesson.v5` that changes whenever a prompt's text changes, stored on every job and call *(spec 46)*. |
| **Structured output** | Asking the model to answer with JSON matching a JSON Schema, instead of free text. |
| **Token** | The unit models bill by — roughly ¾ of an English word. Input and output tokens are counted separately. |
| **Refusal / safety block** | The provider declines to answer because the prompt or answer tripped a safety filter. |
| **Moderation** | A cheap, dedicated classifier (OpenAI's Moderation endpoint) that flags harmful text categories. Not a writer. |
| **AI review report / judge** | A second model, from a different provider than the author, that scores a draft against a rubric and lists issues (FR-AI-12). It advises; it never approves. |
| **Eval / golden brief** | A fixed generation request with known expectations; the **golden set** is the versioned collection of them, run to compare providers and prompt versions (FR-AI-13, *spec 47*). |
| **Explainer card** | One card of lesson step 2: short text plus an illustration or a `DiagramSpec` (FR-LSN-02, *spec 44*). |
| **DiagramSpec** | A small JSON description of a diagram (`number-line`, `ten-frame`, `fraction-bar`, `labelled-image`, `bar-chart`) that the app draws as SVG. A model can write one safely; it is data, not markup. |
| **TTS** | Text-to-speech. We use Google Cloud TTS to turn text into MP3 narration. |
| **MCP** | Model Context Protocol — an open standard that lets an AI assistant (Claude Desktop, Cursor, Gemini CLI…) call **tools** on a remote server. KidLearn is an MCP server. |
| **AI job** | One row in `AIGenerationJob`: a record of one generation — what was asked, what came back, what the AI reviewer said, and what a human decided. |
| **Provider call** | One row in `AIProviderCall`: one HTTP call to one provider — model, tokens, estimated cost, latency, outcome. A job usually has several. |
| **Draft** | Content with `status: draft`. Children never see it; only `published` content is served to the Student Portal. |

---

## 3. The big picture: two doors, one review, one gate

There are two ways AI-written content enters KidLearn, one AI review step every draft passes
through, and exactly one way out.

```mermaid
flowchart LR
    subgraph Door1["Door 1 — in-app generation (our keys)"]
        A1[Admin clicks<br/>Generate in the CMS] --> G[Express<br/>/api/admin/ai/generate/*]
        G --> RT{Provider router<br/>routing table}
        RT --> P1[(Claude)]
        RT --> P2[(Gemini)]
        RT --> P3[(OpenAI)]
    end

    subgraph Door2["Door 2 — MCP (admin's own AI)"]
        A2[Admin chats with<br/>Claude / Cursor / Gemini CLI] --> C[Their AI assistant<br/>runs the model]
        C -->|"tool call: submit_lesson_draft"| M[Express<br/>POST /mcp]
    end

    G --> V{Zod validation<br/>same schemas}
    M --> V
    V -->|invalid| R[Errors sent back<br/>to the model to fix]
    V -->|valid| AR["AI review<br/>moderation + judge<br/>from another provider"]
    AR --> D[(Postgres<br/>content rows = draft<br/>job = awaiting_review<br/>+ review report)]

    D --> Q[AI Queue<br/>/admin/ai-queue]
    Q -->|human approves| P[status = published]
    Q -->|human rejects| X[status = rejected<br/>+ reason]
    P --> S[Student Portal<br/>shows only published]
```

The router and the three adapters came with spec 45, the AI review step with spec 47.

Four ideas carry the whole design:

1. **The model is a pluggable part.** Looking up the topic, building the schema, validating,
   saving rows, reviewing and auditing are shared by every provider and both doors. A provider
   adapter only turns "this schema and these prompts" into one HTTP call; Door 2 replaces even
   that with the admin's own assistant.
2. **AI never publishes.** Every generator writes `draft` rows. Only a human pressing *Approve*
   moves them to `published`, and a database-level check refuses to publish AI content without an
   approved job — even if someone tries through the ordinary CMS.
3. **One AI review, one human gate.** Every draft, from either door, gets a structured review
   report written by a model from a *different* provider than the one that wrote it, plus a
   moderation pre-check. The report is evidence for the human, never a decision.
4. **Every generation leaves an audit trail.** The `AIGenerationJob` row keeps the inputs, the
   resolved prompts and their version, every raw attempt, the review report, who asked, which
   provider or tool wrote it, and who approved it (FR-AI-08). Each underlying provider call is
   its own `AIProviderCall` row with tokens, estimated cost and latency (FR-AI-14).

---

## 4. What each user sees

### Children

Nothing that says "AI", and **nothing generated while they use the app** (FR-AI-16). The
Student Portal reads only `published` content. Everything a child sees that a model helped
write — explainer cards, questions, hints, stories, narration, pictures — was generated in the
back office days earlier and approved by a person.

Two child-facing features sound like live AI and are not:

- **Hints** (FR-QUIZ-09) are drafted by AI *with the quiz*, reviewed with it, and stored in the
  question payload. After a wrong attempt the app shows the stored hint. *(specs 46, 48)*
- **Adaptive difficulty** (FR-QUIZ-10) is fixed server-side rules: questions carry an
  `easy`/`medium`/`hard` tag, and the server picks the quiz mix from the child's recent accuracy
  in that subject. No model runs at play time. *(spec 48)*

No child or parent data is ever sent to an AI provider (NFR-SAFE-08, [§10](#10-safety-and-privacy)).

### Parents

The weekly report's encouraging note becomes **AI-written** (FR-AI-15, *spec 49*). Today it is a
fixed rule list (`noteKey` + i18n in `children/weekly-report.service.ts`). In the target design
the weekly job sends a model only that week's **aggregate figures** — active days, minutes, lessons
and stories completed, accuracy per subject, badges — never the child's name or anything a child
typed. The child's first name is inserted by a template *after* generation. If the call fails,
is refused or fails validation, the existing rule-based note is used instead, so a parent always
gets a note. The note is shown to parents only.

### Admins — Door 1 (in-app generation)

```mermaid
sequenceDiagram
    actor Admin
    participant CMS as Admin CMS (Next.js)
    participant API as Express API
    participant Router as Provider router
    participant Providers as Claude · Gemini · OpenAI
    participant Queue as AI Queue

    Admin->>CMS: Curriculum → "Generate lesson"<br/>(class, subject, NCTB topic, focus, languages)
    CMS->>API: POST /api/admin/ai/generate/lesson
    API->>Router: lesson + explainer cards
    Router->>Providers: Claude (fallback Gemini)
    API->>Router: quiz questions + hints, one call each
    Router->>Providers: Gemini Flash (fallback OpenAI mini)
    API->>Router: moderation pre-check + review judge
    Router->>Providers: OpenAI moderation · judge ≠ author's provider
    API-->>CMS: 202 { jobId, status: "awaiting_review" }
    Admin->>Queue: Opens /admin/ai-queue/{jobId}
    Note over Queue: Reads the AI review report, then the draft;<br/>edits if needed; generates narration & pictures
    Admin->>Queue: Approve (or Reject with a reason)
    Queue->>API: POST /api/admin/ai/jobs/{id}/approve
    API-->>Queue: Lesson, quiz, questions → published
```

Today the whole job goes to Gemini (lesson body in one call, then one call per question) and
there is no review report; the routing and the review step are *specs 45–47*.

Screens involved:

| Screen | Route | What it does |
| --- | --- | --- |
| Generate lesson dialog | `/admin/curriculum` → `GenerateLessonDialog.tsx` | Starts a lesson job (explainer cards: *spec 46*) |
| Generate quiz button | `/admin/curriculum` → `GenerateQuizButton.tsx` | Starts a quiz job for an existing lesson |
| Generate story dialog | `/admin/stories` → `GenerateStoryDialog.tsx` | Starts a story job |
| Story media panel | `/admin/stories` → `StoryMediaPanel.tsx` | Narration and illustrations per page |
| AI Queue | `/admin/ai-queue` | Every job awaiting review, with a badge count in the sidebar |
| Job detail | `/admin/ai-queue/[id]` | AI review report, raw output, linked content, blockers, approve / reject |
| AI usage card | `/admin/analytics` | Calls, tokens, estimated cost and failures per provider and task *(spec 49)* |

Job detail also shows provenance: which provider and model wrote the draft — for example
*"Generated in KidLearn by Claude (claude-sonnet-5-5)"*, read from the job's `provider` and
`model`. The AI review panel names the provider, model and prompt version that judged it, and the
queue row carries the lowest score, a moderation flag, "Not moderated" when only the judge ran, or
"Not reviewed by AI".

### Admins — Door 2 (their own AI assistant)

1. Open **AI assistants** (`/admin/ai-assistants`) and create an **access token** (`klat_…`).
2. Paste the token and the MCP URL into Claude Desktop, Cursor, VS Code, Gemini CLI, etc.
   The page shows a ready-made config snippet per client (`_components/client-setup.ts`).
3. Chat: *"Write a Class 2 maths lesson on adding within 20, in English and Bangla."* The
   assistant calls `list_curriculum`, writes the lesson, and calls `submit_lesson_draft`.
4. The draft appears in the same AI Queue, labelled *"Written by Claude Desktop 1.4
   (self-reported) via MCP"*, followed by the requesting admin's name, with the same AI review report a Door 1 draft gets.

When no provider in a task's route is configured on the server, that task's *Generate* button
turns into *"Write with your AI assistant"* — see `GenerateOrAssistantAction.tsx`:

```tsx
// apps/web/features/admin/ai/GenerateOrAssistantAction.tsx
export function GenerateOrAssistantAction({ capabilities, task, children }) {
  if (capabilities?.text[task] !== false) return <>{children}</>; // a provider serves it (or still loading)
  if (!capabilities.mcp.enabled) return null;                      // neither door open
  …
}
```

The capability flags are provider-neutral — "is *any* provider in this task's route configured?":
`{ text: { lesson, story, quiz }, image, narration, providers: [{ id, configured }], mcp }`.
`providers` lists names and a boolean only, never a key fragment.

The web app learns what is available from `GET /api/admin/ai/capabilities`
(`capabilities.ts`) — it never guesses from environment variables of its own.

For the step-by-step admin workflow (prompts to paste, NotebookLM for research, review tips),
read [`content-authoring-playbook.md`](./content-authoring-playbook.md).

---

## 5. Door 1 — Generation inside KidLearn

### 5.1 Request pipeline

Every generate route is a chain of small Express middlewares, each with one job:

```ts
// apps/server/src/modules/admin/ai/ai.routes.ts
adminAiRouter.post(
  "/generate/lesson",
  requireProvider("lesson"),          // 503 if no provider in the lesson route has a key
  requireGenerationBudget("lesson"),  // 429 if today's "text" budget is spent
  validate({ body: GenerateLessonSchema }),
  async (req, res, next) => {
    try {
      const result = await generateLesson(req.body, {
        requestedById: adminContext(req).id,   // who asked — for the audit trail
      });
      res.status(202).json({ data: result });  // 202: a job, not finished content
    } catch (error) {
      next(error);
    }
  },
);
```

`requireProvider(task)` (`require-provider.middleware.ts`) answers `503
AI_PROVIDER_NOT_CONFIGURED` only when **no** provider in the task's route has a key; the four
generate routes pass `lesson`, `story`, `quiz` and `image`. A provider whose cap is spent does not
count here — the router skips it. The budget middleware counts jobs across all providers; the
per-provider caps are enforced inside the router ([§9](#9-cost-and-abuse-controls)).

The whole router sits behind `requireAdmin` (mounted from `admin.routes.ts`), so only a signed-in
admin reaches it. The order matters: the provider check runs before the budget check so an admin
on a server with no key gets "use MCP instead", not "wait until tomorrow".

### 5.2 The layers

```mermaid
flowchart TB
    R[ai.routes.ts<br/>HTTP + middleware] --> GEN[generators/lesson.ts<br/>look up topic, build prompts + schema]
    GEN --> RUN[run-generation-job.ts<br/>job row, retry loop, validate, review, persist]
    RUN --> ROUTE["providers/router.ts<br/>pick provider for the task,<br/>cap check, fallback, record call"]
    ROUTE --> AN[anthropic adapter]
    ROUTE --> GE["gemini adapter<br/>(providers/gemini.ts)"]
    ROUTE --> OA[openai adapter]
    AN --> X1[(Anthropic API)]
    GE --> X2[(Gemini API)]
    OA --> X3[(OpenAI API)]
    GEN -.uses.-> P[prompts/lesson.ts<br/>+ prompt version]
    GEN -.uses.-> S[schemas/lesson.ts<br/>Zod]
    RUN -.calls.-> REV[review/judge.ts<br/>moderation + judge]
    RUN -.calls back.-> PER[persistLesson<br/>writes draft rows in a transaction]
```

Generators call the router; the router calls an adapter; only the adapter imports an SDK.
`providers/gemini.ts` wraps `providers/gemini-text.ts` and `providers/gemini-image.ts` (both over
`providers/google-genai-client.ts`), `providers/cloud-tts.ts` wraps `providers/google-tts.ts`, and
`providers/anthropic.ts` and `providers/openai.ts` call their own SDKs. `types.ts`
(`StructuredGeneration`, `TokenUsage`, `GenerationStopReason`) is the contract every text adapter
returns.

Each generator (`lesson`, `story`, `quiz`, and *explainer* in spec 46) follows the same recipe: a
**prepare** step (database lookups, no model call), a **generate** callback, a **schema**, and a
**persist** callback. That split is what lets Door 2 reuse everything except the model call, and
what lets the eval harness ([§5.10](#510-evals-fr-ai-13)) run the generate step without touching
the database.

The provider interface is deliberately small:

```ts
// apps/server/src/modules/admin/ai/providers/types.ts (abridged)
interface TextProvider {
  readonly id: "anthropic" | "gemini" | "openai";
  isConfigured(): boolean;
  defaultModel(): string;
  generateStructured(request: {
    task: AiTask;
    model: string;
    system: string;
    user: string;
    schema: z.ZodType;          // the adapter converts it to its own JSON Schema dialect
    promptVersion: string;
    feedback?: string;          // retry feedback, see §5.7
  }): Promise<StructuredGeneration>;  // raw, usage, stopReason — as in types.ts today
}

interface ImageProvider      { generate(request: { prompt: string; model: string }): Promise<GeneratedImage> }
interface TtsProvider        { supports(locale: Locale): boolean;
                               synthesize(request: { text: string; locale: Locale }): Promise<GeneratedAudio> }
interface ModerationProvider { moderate(text: string): Promise<{ flagged: boolean; categories: string[] }> }
// each also has id, isConfigured() and defaultModel()
```

A provider that does not answer throws `ProviderError` with a `kind` — `rate_limited`,
`server_error`, `timeout`, `client_error` or `not_configured`; `provider-errors.ts` maps SDK errors
onto it by HTTP status and error class. A text refusal is **not** an error: it is a returned
`stopReason: "refusal"`. Image and audio calls have no stop reason, so their refusals throw
`ContentRefusedError` instead.

Generators never import an adapter. They ask the router for a task (`router.text("lesson", …)`,
`router.image(…)`, `router.tts(…)`, `router.moderation(…)`), and the router decides who answers.

### 5.3 Routing: the right model for each job

> **History (2026-12-16).** File 37a moved every AI task onto Gemini and removed Claude, to stay
> inside free tiers with one key. With free-tier keys now available from Anthropic, Google and
> OpenAI, resolution 11 of the requirements reverses that: each task goes to the provider that
> does it best (FR-AI-11), and a second provider reviews every draft (FR-AI-12). 37a's constraint
> survives as a rule — **the pipeline must work on any single key**, and caps stay sized below each
> provider's free quota. Spec 45 shipped the routing below (`providers/router.ts`).

The routing table (`DEFAULT_ROUTES` in `providers/router.ts`), with the reason for each choice:

| Task | Primary | Fallback | Why this split |
| --- | --- | --- | --- |
| `lesson` — objectives, intro | Claude | Gemini, then OpenAI | Long, constraint-heavy, bilingual writing: many rules at once (word limits, class level, NCTB terms, tone) is where Claude is strongest. Gemini is already wired and has a generous free tier |
| `explainer` — 3–6 cards, diagram specs, illustration prompts | Claude | Gemini, then OpenAI | Same call shape as the lesson body, and the cards must read as one consistent explanation — one writer, one pass |
| `story` | Claude | Gemini, then OpenAI | Narrative quality: an arc, a moral shown rather than told, a voice that holds across pages |
| `quiz` — questions, hints, difficulty tags | Gemini Flash | OpenAI mini, then Claude | Many small structured calls (one per question on Gemini), so per-call latency and cost dominate. Flash is fast, cheap and has native JSON Schema output; OpenAI's strict `json_schema` mode guarantees the shape |
| `parentNote` | Gemini Flash | Claude, then OpenAI | Short, templated, aggregate-only input — the cheapest capable model is the right one. The rule-based note is the last fallback |
| `image` | Gemini image | OpenAI image | Already wired with character sheets. The fallback receives the identical prompt text ([§6](#6-narration-and-illustrations)) |
| `tts` | Google Cloud TTS | OpenAI TTS (English only) | Google has Bangla voices; OpenAI's voices are English-centred, so a Bangla clip has no fallback and fails visibly instead of sounding wrong |
| `review` — the judge | Claude, OpenAI, Gemini — **minus the author's** | — | Two models from different companies rarely share the same blind spot; a model reviewing its own output tends to approve its own mistakes |
| `moderation` | OpenAI Moderation | — | Free, fast, purpose-built, and independent of both author and judge |

> **Deviation from spec 45's Requirement 4.** The spec gave `lesson`, `explainer` and `story` a
> two-provider route, Claude then Gemini. The shipped routes add OpenAI last
> (`["anthropic", "gemini", "openai"]`): without it a server holding only `OPENAI_API_KEY` could
> not write a lesson, which contradicts FR-AI-11's "runs on whichever keys exist". `hints` routes
> like `quiz` (Gemini, OpenAI, Claude); `review` lists Claude, OpenAI, Gemini, and the caller removes
> the author's provider from it.

Three rules sit on top of the table:

- **Unconfigured providers are skipped.** A route is an ordered list; the router walks it and uses
  the first provider that has a key and has cap left today. With only `GEMINI_API_KEY` set, every
  text task runs on Gemini — exactly the pre-spec-45 behaviour.
- **The table is configuration, not code.** Each task's route can be overridden with an env var,
  `AI_ROUTE_<TASK>=anthropic,gemini` ([§16](#16-configuration)). Model ids are env vars too.
- **The table is a hypothesis.** The "why" column is our starting judgement. The evals
  ([§5.10](#510-evals-fr-ai-13)) are how it gets confirmed or changed: a routing change is an env
  var backed by an eval report in the repository, not an opinion.

What runs with which keys:

| Keys set | Text generation | Images | AI review report |
| --- | --- | --- | --- |
| None | Off — MCP only (Door 2) | Off — upload by hand | Moderation and judge skipped, recorded as `skipped` |
| One text provider | Every text task on that provider (every text route lists all three) | If it is Google or OpenAI | Judge skipped ("no second provider"); moderation only with OpenAI |
| Two or more | Routed as in the table | Gemini, else OpenAI | Full report |

`GOOGLE_TTS_API_KEY` is separate and required at boot.

### 5.4 Prompts: the rules the model must follow

One system prompt is shared by every text generator, every provider — and, as we will see, by
Door 2 too. Today's version still describes the 3–6 audience:

```ts
// apps/server/src/modules/admin/ai/prompts/lesson.ts (today, abridged)
export const KIDLEARN_SYSTEM_PROMPT = `You are a curriculum writer for KidLearn, an educational platform for children aged 3 to 6
(grades: Nursery, KG-1, KG-2). You write warm, simple, encouraging content designed to be
READ ALOUD to a child who cannot yet read.
…
- Output ONLY by calling the provided tool with JSON conforming exactly to its schema.`;
```

Spec 46 rewrites it for the new audience. The rules it carries:

- **Audience:** Class 1–5 (ages 6–10) on the NCTB primary curriculum; text is read by the child
  first and can be heard on demand, so it must work on the page *and* aloud.
- **Class fit:** sentence length, vocabulary and number range follow the target class (the
  per-class table lives in a shared constant the prompt and the authoring guide both read).
- **NCTB alignment:** teach what the chapter teaches, with the textbook's terms and method — a
  Class 2 child is taught to add with carrying the way their book shows it.
- **Accuracy:** every fact, sum and answer key correct; when unsure, leave it out.
- **Safe:** no violence, fear, injury, negative pressure, religious, political or brand content.
- **Local, not foreign:** everyday Bangladeshi settings are welcome (the curriculum is
  Bangladeshi); no idioms that only make sense elsewhere.
- **Bilingual:** every child-facing string in every requested language, natural and native —
  Bangla in plain চলিত ভাষা, never a word-for-word translation. A Bangla *subject* lesson teaches
  in Bangla; an English one teaches English.
- **Output only through the schema** — the last line, which is phrased per door (§7.5).

The last line is a fossil worth knowing about: "calling the provided tool" dates from the
pre-37a Claude pipeline, where structured output *was* a tool call. It survived the move to
Gemini and becomes literally true again for the Anthropic adapter (§5.6).

The user prompt is built per request from the admin's form (`buildLessonUserPrompt`): class,
subject, NCTB topic, focus, languages, and exactly which fields to produce.

**The resolved prompts are saved on the job** (`input.systemPrompt`, `input.userPrompt`, or
`input.userPrompts` for a quiz). A lesson's card and question prompts quote the text written just
before them, so they are saved per attempt instead, in `rawOutput.attempts[].prompts`. Prompt builders change over time; a reviewer reading a job from last
month needs to see what *that* job was actually asked.

### 5.5 Prompt versioning

Saving the resolved text answers "what was this job asked?". It does not answer "did last week's
prompt change make lessons better?" — for that, prompts need names. *(spec 46)*

- Every prompt module exports a version id next to its builder, e.g. `LESSON_PROMPT_VERSION =
  "lesson.v5"`, bumped by hand whenever the text changes. The judge prompt is versioned the same
  way (`review.v2`).
- A test hashes each prompt's rendered text for a fixed input and compares it with a committed
  snapshot; if the text changed and the version did not, it fails. Forgetting to bump is the
  likeliest mistake, so a machine checks it.
- The version is stored on the job (`promptVersion`) and on every `AIProviderCall`, so analytics
  and evals can group by it.

### 5.6 Structured output: Zod is the single source of truth

We do not ask a model for prose and then parse it. We hand it a JSON Schema and tell it to answer
in JSON. The schema is **generated from the same Zod object the server validates with**, so the
two can never drift.

```ts
// apps/server/src/modules/admin/ai/schemas/localized.ts
// Builds { en: string, bn: string } — only the keys for the languages this request asked for.
export function localized(languages: readonly Locale[], description: string, max?: number) {
  const value = max === undefined ? z.string().min(1) : z.string().min(1).max(max);
  const shape = Object.fromEntries(languages.map((language) => [language, value]));
  return z.object(shape).strict().describe(description);
}
```

`zod-to-json-schema` turns the Zod object into one JSON Schema. Each provider accepts a
**different subset** of JSON Schema, so `providers/schema-adapters.ts` adapts that one schema per
provider:

| Provider | How we ask for JSON | Adaptation |
| --- | --- | --- |
| Gemini | `responseJsonSchema` + `responseMimeType: "application/json"` | `toGeminiSchema` keeps only `GEMINI_ACCEPTED_KEYWORDS` and rewrites `const` as a one-value `enum` |
| OpenAI | Chat Completions `response_format: json_schema` with `strict: true`, named after the task | `toOpenAiSchema`: the strict subset (structure and enums, no value constraints), `oneOf` → `anyOf`, every object closed with `additionalProperties: false`, every property listed in `required` and the optional ones made `anyOf [x, null]`; `stripOpenAiNulls` removes those `null`s before Zod parses |
| Anthropic | Structured output: `output_config: { format: { type: "json_schema", schema }, effort: "low" }`; the answer is the text block's JSON | `toAnthropicSchema`: the same strict subset, `oneOf` → `anyOf`, closed objects; `minItems` kept only when it is 0 or 1 |

> **Deviation from spec 45's Requirement 3.** The spec asked for a forced tool (`tool_choice`
> naming one tool whose `input_schema` is the schema). Current Sonnet and Opus models answer a forced
> `tool_choice` with a `400`, so `providers/anthropic.ts` uses JSON structured output instead. The
> lowest `effort` keeps the call cheap: thinking cannot be switched off on those models and is
> billed as output, and the schema, not the reasoning, carries the constraints.

Whatever the adapter does, **the server validates the full Zod schema afterwards**, so nothing is
lost: the JSON Schema only steers the model.

The Gemini text adapter (`providers/gemini-text.ts`, wrapped by `providers/gemini.ts`) sends:

- the system prompt as `systemInstruction`, and the converted schema as `responseJsonSchema`;
- `maxOutputTokens: 16000` as a runaway guard, and thinking at `MINIMAL` because thinking is billed;
- `CHILD_SAFETY_SETTINGS` — the strictest threshold on every category.

It returns the parsed JSON (malformed JSON becomes `null`, which then fails Zod and is retried),
token usage, and a stop reason of `stop`, `max_tokens` or `refusal`. Every adapter returns the same
three things — each provider reports a safety refusal differently, and mapping all of them to
`refusal` is what keeps the runner's retry rules provider-neutral:

| Adapter | `stop` | `max_tokens` | `refusal` |
| --- | --- | --- | --- |
| Gemini | normal finish | length finish | the safety family of finish reasons |
| Anthropic | `end_turn`, `stop_sequence` | `max_tokens`, `model_context_window_exceeded` | `refusal`, with the `stop_details` category in the message |
| OpenAI | normal finish | `finish_reason: "length"` | `message.refusal` set, or `finish_reason: "content_filter"` |

The Anthropic and OpenAI adapters share Gemini's 16 000-token output ceiling and 90 s timeout,
load their SDKs lazily on the first call (an unconfigured provider costs nothing at boot), and set
`maxRetries: 0`: the router is the retry policy, and every request is one ledger row.

Two non-obvious details:

- **The schema adapters are tested per provider.** `providers/schema-adapters.test.ts` feeds
  every generation schema through every adapter and asserts the output stays inside that provider's
  subset. A schema change that one provider would reject fails CI, not production.
- **Quiz questions are generated one per call.** The four-format quiz-question union is 12 KB and
  15 levels deep; Gemini rejects it with `400 INVALID_ARGUMENT`. So `planQuestionFormats` picks the
  formats on our side (rotating through all four) and `generateQuestions` asks the router for each
  question with that one format's schema (`generate-questions.ts`). The workaround exists for
  Gemini, but for now every provider gets one call per question; whether OpenAI takes a whole quiz
  in one call is decided in spec 46 from eval numbers.

Quiz generation also gains **difficulty tags and hints** *(specs 46, 48)*: each question carries
`difficulty: "easy" | "medium" | "hard"` and 1–2 localised hints that nudge without giving the
answer away. Because the server picks each child's mix from the tags (FR-QUIZ-10), a generated quiz
is a *pool* spread across the three tiers, larger than the 5–8 questions a child is served; the
pool size is spec 48's to fix.

### 5.7 The job runner: validate, retry once, fall back, persist, audit

`runGenerationJob` is the heart of Door 1. Every text generator goes through it.

```mermaid
stateDiagram-v2
    [*] --> pending: job row created<br/>(budget re-checked in a Serializable tx)
    pending --> generating
    generating --> generating: 429 / 5xx / timeout →<br/>next provider in the route
    generating --> generating: attempt 1 failed Zod →<br/>retry with the errors as feedback
    generating --> failed: refusal / max_tokens /<br/>2 Zod failures / route exhausted /<br/>persist error
    generating --> awaiting_review: valid JSON + AI review report<br/>+ draft rows saved
    awaiting_review --> approved: human approves
    awaiting_review --> rejected: human rejects (with reason)
    pending --> failed: stuck past the stale limit (process died)
    approved --> [*]
    rejected --> [*]
    failed --> [*]
```

The retry is the interesting part. If the first answer fails validation, we do **not** just ask
again — we tell the model exactly what was wrong:

```ts
// apps/server/src/modules/admin/ai/run-generation-job.ts
export function buildRetryFeedback(flattenedIssues: string): string {
  return [
    "Your previous response failed schema validation. Errors:",
    flattenedIssues,               // e.g. "- introScript.bn: Required"
    "Respond again with corrected JSON. Keep every field that was already valid unchanged.",
  ].join("\n");
}
```

```ts
// the loop, abridged
for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {   // MAX_ATTEMPTS = 2
  const feedback = attempt === 1 ? undefined : buildRetryFeedback(attempts[0].issues ?? "");
  const generated = await options.generate(feedback);
  const result = options.schema.safeParse(generated.raw);
  attempts.push({ attempt, raw: generated.raw, usage: generated.usage, … });

  if (result.success) { parsed = result.data; break; }

  // A refusal or a cut-off answer would fail identically a second time — don't pay twice.
  const unretryable = describeUnretryableStop(generated);
  if (unretryable !== undefined) return fail(unretryable);
}
```

**Fallback is a different axis from retry.** Retry answers "the model got the shape
wrong"; fallback answers "the provider did not answer". The rules:

| What happened | What the router does | Why |
| --- | --- | --- |
| `429`, `5xx`, timeout, network error | Try the next provider in the task's route, same prompts | The request was fine; this provider could not serve it right now |
| Provider unconfigured, or its daily cap spent | Skip it, as if absent | Same as above, decided before the call |
| **Safety refusal** — text `stopReason: "refusal"`, or `ContentRefusedError` from an image or audio call | **Fail the job. Never fall back.** | A refusal is a signal about the content. Shopping it around until some model agrees would defeat the point of having filters |
| `max_tokens` | Fail | The same request would overflow anywhere; the brief needs to be smaller |
| Other `4xx` (bad request, schema rejected) | Fail | It is our bug; another provider would hide it |
| Zod failure | Retry once **on the same provider** with the errors, asking again only for the parts that failed (a single question, or a step and what was written from it) | The feedback is about that model's answer, and the valid parts are already paid for |

This table is `walk` in `providers/router.ts`. A fallback call's row records `fallbackFrom`, the
provider it stood in for. When the chain runs out, the router throws an `ApiError`:

| Why the chain ran out | Error |
| --- | --- |
| No provider in the route has a key | `503 AI_PROVIDER_NOT_CONFIGURED` |
| Every configured provider has spent today's cap | `429 RATE_LIMITED` |
| Anything else — every configured provider failed | `503 AI_PROVIDER_UNAVAILABLE`, listing each provider's reason |

Inside a job's `generate` step that error does not reach the admin as an HTTP response: the job
is already accepted (`202`), so the runner records it as the job's failure.

One generation job shares one `CallScope` (`newCallScope`) across its calls: it carries the job
id and the attempt number onto every ledger row, and for the retry it **pins** each task to the
provider that answered attempt 1 — the feedback is about that provider's answer. A Zod failure
marks that attempt's call rows `schema_invalid` (`markCallsSchemaInvalid`) rather than adding rows.

So one generate step costs at most two attempts × the providers in its route — bounded, and every
one of those calls is an `AIProviderCall` row with its outcome. The job records which provider
answered the accepted attempt (`provider`, `model` on the job — the attempt's first call, so the
lesson body ahead of its questions), and `rawOutput` records each attempt's `calls` (task,
provider, model, `fallbackFrom`) plus a top-level `fallback` boolean.

Then:

1. **AI review** — the parsed content goes to moderation and the judge
   ([§5.9](#59-the-ai-review-judge-fr-ai-12)). This runs *before* persisting, on the parsed JSON,
   so the report can be saved in the same transaction as the rows. A failed or skipped review does
   not fail the job — the draft still reaches the queue, with the report marked `failed` or
   `skipped` and the reason.
2. `persist(parsed, jobId, tx)` writes the content rows **inside one transaction** — all of the
   lesson, its cards, its quiz and its questions, or none of them.
3. The job moves to `awaiting_review` and `rawOutput` gets the audit record: every attempt's raw
   answer, validation issues, token usage per attempt and in total, the parsed result, and the ids
   of the rows created.

Why only two attempts? Each retry is a paid call. In practice the first retry with the error list
fixes almost every schema slip; a model that fails twice usually misunderstood the request, and a
human should look.

### 5.8 Persisting as a draft

```ts
// apps/server/src/modules/admin/ai/generators/lesson.ts — persistLesson (today, abridged)
const quiz = await tx.quiz.create({ data: { title: internalTitle, aiJobId: jobId } });

for (const [index, question] of parsed.quizQuestions.entries()) {
  const definition = withPlaceholderAssets(question);
  const checked = safeParseQuizQuestion(definition);  // defence in depth: re-parse before JSONB
  if (!checked.success) throw new Error(…);
  await tx.quizQuestion.create({ data: { quizId: quiz.id, definition: checked.data, aiJobId: jobId, … } });
}

await tx.lesson.create({
  data: { topicId, worldId, slug, quizId: quiz.id, aiJobId: jobId,
          translations: { create: input.languages.map(…) } },
});
```

Points to notice:

- Rows are created with the default `status: draft` and **stamped with `aiJobId`**. That foreign
  key is how the review gate finds everything a job created, and how the publish check knows a
  row is AI-written.
- **Explainer cards** *(specs 44, 46)* are stored on `Lesson.explainer` as one versioned JSON
  payload validated by the shared `ExplainerCards` schema — the same pattern as quiz and activity
  payloads, with every child-facing string `Localized` (`{ en, bn }`) inside it. It replaces
  today's per-language `LessonTranslation.videoAssetId` / `videoPosterAssetId`. The model writes
  all languages of every card in one structured output, so the English and Bangla versions of a
  card are written together and cannot drift apart. Card narration is `Localized` audio refs
  inside the same payload. A card with a `diagram` needs no picture; a card with an image starts
  on a placeholder `MediaRef`, carrying the illustration prompt the model wrote for it.
- **Placeholder assets.** A quiz question or card can need image and audio URLs, but the model
  cannot make real ones. The prompt tells it to use `https://placeholder.kidlearn.invalid/...`, and
  `withPlaceholderAssets` rewrites any URL it invents onto that host anyway. `.invalid` is a
  reserved TLD that can never resolve, so a placeholder can never load a stranger's file. The
  review gate refuses to approve while any placeholder remains ([§8](#8-the-gate--ai-review-report-then-a-human)).

### 5.9 The AI review judge (FR-AI-12)

Built by spec 47 Phase A in `review/judge.ts`; only the calibration set is still to come.

The human reviewer is the gate, but a human reading forty questions in two languages will miss a
wrong answer key. The judge is a second pair of eyes that never gets tired: a model from a
**different provider** reads every draft against a rubric and writes a structured report the
reviewer reads first.

**Two checks, side by side:**

1. **Moderation pre-check.** Every child-facing string in the draft is flattened and sent to
   OpenAI's Moderation endpoint. It is free, fast, and answers a narrow question ("does this text
   fall into a harmful category?") better than a general model asked the same. Flagged categories
   go into the report. Without an OpenAI key it is recorded as `skipped`.
2. **Judge.** A structured-output call, routed as task `review`, to the first configured provider
   in the review route that is **not the author's**. It receives the brief (class, subject, NCTB
   chapter, focus, languages), the per-class rules, and the parsed draft — not the author's
   conversation.

**The report shape** — Zod, shared with the web app through `packages/types`, and itself produced
with structured output:

```ts
// packages/types/src/api/admin-ai.ts — ReviewReport (abridged)
const Scored = z.object({
  score: z.number().int().min(1).max(5),   // anchored in the judge prompt: 1 misleads a child,
  rationale: z.string().min(1).max(500),   // 3 usable after edits, 5 publish as written
});

export const buildReviewReportSchema = (languages: readonly Locale[]) => z.object({
  classFit: Scored,           // reading level, sentence length, number range for the target class
  nctbAlignment: Scored,      // teaches what the NCTB chapter teaches, with its terms and method
  factualAccuracy: Scored,    // every fact, sum, answer key and hint is correct
  languageQuality: z.object(  // one score per requested locale: natural চলিত Bangla, plain English
    Object.fromEntries(languages.map((language) => [language, Scored])),
  ).strict(),
  safety: Scored.extend({ concerns: z.array(z.string()) }),
  issues: z.array(z.object({
    severity: z.enum(["high", "medium", "low"]),
    path: z.string(),         // where in the draft, e.g. "quizQuestions[2].hints[0].bn"
    locale: LocaleSchema.optional(),
    message: z.string(),
    suggestion: z.string().optional(),
  })),
});
```

`languageQuality` is built per request, like `localized()`, rather than as an open record:
several providers' schema subsets reject open-ended `additionalProperties`.

The server wraps the model's answer in an envelope the model does not write:
`{ status: "complete" | "skipped" | "failed", reason?, judge: { provider, model, promptVersion },
moderation: { status, flagged, categories, reason? }, report? }`. That envelope is what lands in
`AIGenerationJob.reviewReport`. The two `reason`s are separate because moderation and the judge fail
independently: a draft can be judged with no OpenAI key, or moderated with no second provider.

Rules the judge lives by:

- **Author ≠ judge.** The router excludes the author's provider from the review route. For a Door 2
  draft the author is unknown — the self-reported client name is never trusted (§10) — so the
  review route is used as configured. The author is `AIGenerationJob.provider`, who wrote the lesson
  body; its quiz questions are a separate call and may come from another provider, so with only
  Claude and Gemini configured Gemini can judge a lesson whose questions it wrote.
- **It has a time budget.** Three minutes in the app; `AI_REVIEW_TIMEOUT_MS` (45 seconds) for an MCP
  submission, whose client is waiting on the tool call. Out of time is `skipped`, with the draft saved
  as usual. The request already sent is left to finish and is recorded, but no further provider is
  asked. Moderation and the judge run side by side, and whatever has been answered by then is kept: a
  flag from one language, or a finished report beside a moderation call that hung.
- **It never approves, rejects or blocks.** The report has no "verdict" a button reads. Low scores
  and moderation flags are shown prominently on the job detail, but the decision is the human's
  (FR-AI-07). See [§11](#11-trade-offs-we-chose) for why the judge does not get a veto.
- **It costs a call, so it is capped.** Judge calls count against the judge provider's daily cap.
  When the cap is spent the report is `skipped` with that reason, and the draft still goes to the
  queue.
- **It is evaluated too** *(spec 47 Phase B)*. A small calibration set of drafts a human has scored measures how often
  the judge agrees with the human per dimension; the number is reported with every eval run
  ([§5.10](#510-evals-fr-ai-13)). A judge nobody has checked is just another unreviewed model.

### 5.10 Evals (FR-AI-13)

*(spec 47 — nothing in this section is built yet.)*

"Claude writes better lessons" is an opinion until it is measured. The eval harness measures it,
per task, per provider, per prompt version.

```
apps/server/src/modules/admin/ai/evals/
  golden/v1/                 versioned golden briefs, one JSON file each
    class-1-bangla-vowel-signs.json
    class-2-maths-addition-within-20.json
    class-3-science-plants.json
    …
  calibration/               drafts with human scores, for judge agreement
  fixtures/                  recorded provider responses, for CI
  run-evals.ts               the CLI behind `ai:eval`
  score.ts                   deterministic metrics
  reports/                   committed markdown results
```

A **golden brief** is the same input the generate form sends (class, subject, topic, focus,
languages) plus expectations a script can check: an answer key for maths, terms that must appear,
terms that must not. The set covers every MVP class × subject, and grows when a bad draft reaches
the queue — the brief that produced it becomes a golden brief.

**What a run measures:**

| Metric | How |
| --- | --- |
| Schema pass rate, first attempt and after retry | Zod, exactly as the runner does |
| Deterministic content checks | Card count 3–6 and ≤ 60 words each; question count and difficulty spread; hints that contain the answer text; Bangla fields that are mostly Latin script; maths answer keys recomputed |
| Judge scores | Mean per rubric dimension, judged by a provider other than the author |
| Moderation flags, refusals | Counts |
| Cost | Sum of estimated cost per brief, from `AIProviderCall` pricing |
| Latency | p50 / p95 per call and per job |
| Judge agreement | Against the human-scored calibration set |

**How to run it** (needs real keys, so it runs on a developer's machine, never in CI):

```bash
pnpm --filter server ai:eval --task lesson --providers anthropic,gemini
pnpm --filter server ai:eval --task quiz --max-cost-usd 1
```

A run calls the **generate** step of each generator directly — no job rows, no database, no draft
anyone could publish — and refuses to continue past `--max-cost-usd`. It writes a markdown report
to `evals/reports/<date>-<task>.md`: the golden-set version, prompt versions, models, and the
metrics table per provider. **Reports are committed**, so a routing or prompt change arrives in a
pull request with the numbers that justify it, and the history of those numbers lives in git.

**What CI runs.** The parts that need no model: `score.ts` and the report renderer run against
recorded provider responses in `fixtures/` as ordinary Vitest suites inside `pnpm test`. That
proves the harness, the scoring and every adapter's parsing are correct; it does not — and cannot
— prove a model's quality. Model quality is the committed report's job.

### 5.11 Observability and cost (FR-AI-14)

*(The ledger is built — spec 45. The admin usage card is spec 49.)*

Token usage inside a job's `rawOutput` cannot answer "what did AI cost us this week, and what
failed?" once there are three providers and fallbacks, so every request is recorded on its own.

**Every provider call is recorded** by the router, whatever the outcome, as one `AIProviderCall`
row and one `logger.info` line with the same fields (`providers/record-call.ts`,
`recordProviderCall`). The row is written **outside** any transaction, so a failed job keeps the
calls it was billed for; a ledger write that itself fails is logged, not thrown — the provider has
already answered, and failing the job over bookkeeping would throw the answer away. Neither the
row nor the log line carries prompt or output text (NFR-SAFE-08):

| Field | Example |
| --- | --- |
| `task` | `quiz` |
| `provider`, `model` | `gemini`, the configured model id |
| `promptVersion` | the step's own version, `quiz.v1`; `unversioned` on image, speech and moderation calls |
| `jobId` | the job it served — null for the parent note and evals |
| `attempt`, `fallbackFrom` | `1`, `null` — or the provider it replaced |
| `inputTokens`, `outputTokens` | from the provider's usage report; characters for TTS, images for image calls |
| `estimatedCostUsd` | from the pricing table below |
| `latencyMs` | wall clock around the call |
| `outcome` | `ok` · `schema_invalid` · `refusal` · `max_tokens` · `rate_limited` · `server_error` · `timeout` · `client_error` |

`schema_invalid` is never written by the router: the call answered `ok`, and `runGenerationJob`
flips that attempt's rows after Zod rejects the answer — one row per request, never two.

**Estimated cost comes from a price table kept in code**, one entry per model, keyed
`<provider>:<model id>`, with the date each price was read. Three kinds of entry — per million
tokens, per image, per million characters:

```ts
// apps/server/src/modules/admin/ai/providers/pricing.ts (abridged)
export const MODEL_PRICES: Record<string, ModelPrice> = {
  "anthropic:claude-sonnet-5-5": { kind: "tokens", inputUsdPerMTok: 2, outputUsdPerMTok: 10, readOn: "2026-11-03" },
  "anthropic:claude-haiku-5-5":  { kind: "tokens", inputUsdPerMTok: 0.1, outputUsdPerMTok: 0.5, readOn: "2026-11-03" },
  "anthropic:claude-opus-5-5":   { kind: "tokens", inputUsdPerMTok: 4, outputUsdPerMTok: 20, readOn: "2026-11-03" },
  // { kind: "image", usdPerImage, readOn } and { kind: "characters", usdPerMChars, readOn } for the rest
};
```

Only Anthropic's list prices are filled in today. Gemini, Cloud TTS and OpenAI prices are **pending
spec 45's Requirement 0** ([§16](#16-configuration)); until they are copied in, those calls record
`estimatedCostUsd: null`. A model missing from the table records `null` and logs a warning — never
a crash.
The figure is the **list price, not the bill**: free-tier calls bill $0, but showing what they
*would* cost is what tells you which task to move if a free tier disappears.

**Admins see it** *(spec 49)* on an AI usage card in `/admin/analytics`: calls, tokens, estimated
cost, failure and fallback rates per provider and task for the last 7 and 30 days, and today's cap
use per provider.

---

## 6. Narration and illustrations

Text is only half a lesson. Media runs through the same job table and the same review gate, but
uses different providers.

| | Narration | Illustrations |
| --- | --- | --- |
| Provider | Google Cloud Text-to-Speech; OpenAI TTS as the English fallback | Gemini image model; OpenAI image model as the fallback |
| Key | `GOOGLE_TTS_API_KEY` (**required** at boot); `OPENAI_API_KEY` optional | `GEMINI_API_KEY` and/or `OPENAI_API_KEY` (both optional) |
| Code | `generators/narration.ts` → `router.tts` → `providers/cloud-tts.ts` (`providers/google-tts.ts`) or `providers/openai.ts` | `generators/illustration.ts` → `router.image` → `providers/gemini.ts` (`providers/gemini-image.ts`) or `providers/openai.ts` |
| Job type / budget | `audio` | `image` |
| Output | MP3 uploaded to the media library | An image (PNG by default) uploaded to the media library |

### Narration

```ts
// apps/server/src/modules/admin/ai/providers/google-tts.ts (abridged)
const response = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
  method: "POST",
  // Key in a header, not the query string, so it never lands in a proxy log or an error message.
  headers: { "content-type": "application/json", "x-goog-api-key": env.GOOGLE_TTS_API_KEY },
  signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  body: JSON.stringify({
    input: { text },
    voice: { languageCode: voice.languageCode, name: voice.name }, // one voice per locale
    audioConfig: { audioEncoding: "MP3" },
  }),
});
```

`generateNarrationBatch` plans every missing clip first (`planNarrationBatch`), checks the audio
budget **for the whole batch** before calling anything — so a story is never half-narrated — and
skips clips that already exist or are already in flight.

**Explainer card narration** *(specs 44, 46)* goes through the same batch. Each card's body is one
clip per locale, stored as a `Localized` audio ref inside the lesson's explainer payload, and — like story pages — it carries **word timings** in the existing
`NarrationTimings` shape (`packages/types/src/api/stories.ts`), so the card can highlight each word
as it is read, the way `NarratedText` does for stories. Read-aloud is on by default for Class 1–2
and off for Class 3–5 (FR-PROF-08), so narration is expected on Class 1–2 cards and optional above.

The OpenAI fallback covers English only. A Bangla clip with Google TTS unavailable fails and stays
missing, which the reviewer sees; a Bangla line in an English voice would be worse than silence.

### Illustrations and character consistency (FR-AI-09)

Explainer cards add a second kind of picture to story scenes: a single clear illustration of the
concept (three mangoes on a plate, the parts of a plant). Many maths cards need none at all — a
`DiagramSpec` is drawn by the app as SVG, costs nothing, and is always exactly right, so the
explainer prompt tells the model to prefer a diagram whenever the concept is a quantity.

The hard problem with AI pictures is that "Milo the rabbit" looks different in every image. Our
answer is **character sheets**: a stored, written description of each recurring character, per
world, injected into every illustration prompt.

```ts
// apps/server/src/modules/admin/ai/illustration-prompt.ts
const STYLE_PREFIX =
  "Children's book illustration, soft rounded cartoon style, bright cheerful colors, " +
  "thick outlines, no text in image, friendly expressions, suitable for children aged 6-10.";

export function buildIllustrationPrompt(prompt: string, sheets: readonly CharacterSheetRef[] = []) {
  const characterBlock = sheets.length === 0 ? "" :
    `Recurring characters (draw EXACTLY as described, identical in every image):\n${sheets
      .map((sheet) => `- ${sheet.name}: ${sheet.description}`).join("\n")}\n`;
  return `${STYLE_PREFIX}\n${characterBlock}Scene: ${prompt}`;
}
```

Spec 46 retunes the style for ages 6–10: a clean, modern children's-book look with accurate
proportions and believable everyday Bangladeshi settings, still flat colour, no text in the image
unless the picture *is* a letter or a label the card asked for, and nothing babyish — a Class 4
child should not feel talked down to.

`buildIllustrationPrompt` lives in a provider-neutral module (`illustration-prompt.ts`), because
**the OpenAI image fallback must receive exactly the same text** — style prefix, character-sheet
block and scene. Consistency lives in that text; if the fallback got a shorter prompt, a story
illustrated half by each provider would have two different Milos.

The pieces fit together like this:

```mermaid
flowchart LR
    SG[Story generator] -->|characterDescriptions| J[(AI job rawOutput)]
    J -->|admin: promote characters| CS[(CharacterSheet<br/>per world)]
    CS --> IP[buildIllustrationPrompt<br/>provider-neutral]
    PG[Story page or explainer card<br/>illustrationPrompt] --> IP
    IP --> IR{Image route}
    IR --> GI[Gemini image model]
    IR -.fallback, same prompt.-> OI[OpenAI image model]
```

The story schema enforces the link: a refinement in `schemas/story.ts` fails any page whose
`illustrationPrompt` does not name at least one declared character, so the illustrator always has
a sheet to apply. `promoteJobCharacters` (`character-sheet.service.ts`) turns a story job's
character descriptions into reusable sheets.

> **Trade-off:** a text description gets the colours and outfit right most of the time, not
> every time. Image-reference conditioning would be more consistent but costs more and ties us
> harder to one provider — a text prompt is the one thing every image model accepts. The human
> reviewer is the final check here too.

---

## 7. Door 2 — Bring your own AI over MCP

### 7.1 Why a second door?

Door 1 has real limits:

- **Cost.** Our keys run on small daily budgets (default 3 text jobs a day).
- **Choice.** Admins already pay for Claude or Gemini subscriptions and have favourite tools.
- **Iteration.** A one-click generator cannot be *talked to*. In a chat, an admin can say "make
  question 3 easier" before submitting.

MCP lets any compatible AI assistant call tools on our server. **KidLearn is the MCP server; the
admin's assistant is the client and runs the model on the admin's subscription.** We hold no
text-model key for this path at all — which is why it keeps working with no provider keys
configured.

### 7.2 Architecture

```mermaid
flowchart LR
    subgraph Client["Admin's machine / cloud"]
        AI[Claude Desktop · Cursor ·<br/>VS Code · Gemini CLI]
    end

    subgraph Server["api.kidlearn.net (Express)"]
        direction TB
        RL1[per-IP rate limit] --> AU[resolveMcpPrincipal<br/>Bearer klat_… token]
        AU --> RL2[per-admin rate limit]
        RL2 --> MS[buildMcpServer caller<br/>fresh server per request]
        MS --> T1[read tools<br/>curriculum only]
        MS --> T2[submit tools<br/>validate → AI review → draft]
        MS --> T3[media tools<br/>narration / pictures]
    end

    AI -- "POST /mcp (JSON-RPC)" --> RL1
    T2 --> DB[(AIGenerationJob<br/>source = mcp<br/>awaiting_review)]
    DB --> Q[Same AI Queue]
```

It is **stateless**: `POST /mcp` only, JSON responses, no session store. Every request builds a
fresh `McpServer` with the caller bound in, so a tool can never act for the wrong admin.

`mcp.routes.ts` chains three middlewares before the handler: a per-IP rate limit (so tokens
cannot be guessed at database speed), `authenticate` (token → admin, re-checked every request),
and a per-admin rate limit shared across that admin's tokens. The handler then reads the
self-reported client name (`"Claude Desktop 1.4"` — a label, never trusted) and hands the
request to the MCP SDK with the caller attached.

The router is mounted only when `MCP_ENABLED=true` (`app.ts`), outside `/api`, so an MCP client
is configured with one plain URL.

### 7.3 Authentication: admin access tokens

MCP clients cannot do our cookie-based sign-in, so an admin mints a **personal access token** from
a normal signed-in session.

| Property | Value |
| --- | --- |
| Format | `klat_` + random secret |
| Stored as | SHA-256 hash only (`AdminAccessToken.tokenHash`); the secret is shown once |
| Lifetime | 7 days by default, 30 at most |
| Scope | `mcp:drafts` — can write drafts, can **never** approve, publish, edit or delete |
| Limit | 10 active tokens per admin |
| Revocation | From the AI assistants page; also revoked when `seed:admin` rotates the password |

`resolveMcpPrincipal` (`apps/server/src/modules/mcp/mcp.auth.ts`) runs on every request:

- The `Authorization: Bearer` value must start with `klat_`; its SHA-256 hash is looked up.
- Unknown, revoked and expired tokens all get the same `401` — which one it was is not the
  caller's to learn.
- The admin behind it is re-checked the way `requireAdmin` checks a session: a removed admin, or
  one who has a Google account linked, gets `403`.
- The token must carry the `mcp:drafts` scope.

Nothing is cached between requests: revoke a token and the very next call fails.

> OAuth (needed for ChatGPT and claude.ai web connectors) is Phase C of file 41, deferred on
> 2026-12-18.
> `capabilities.mcp.oauth` is hard-coded `false` until then.

### 7.4 The tools

| Tool | Kind | Purpose |
| --- | --- | --- |
| `get_authoring_guide` | read | The rules: audience, classes, NCTB alignment, languages, shapes, workflow. The assistant is told to call it first. |
| `list_curriculum` | read | Subject, topic and world ids, with each one's classes — "never invent an id" |
| `get_lesson` | read | A lesson's text and explainer cards, so quiz questions match what was taught |
| `list_characters` | read | A world's character sheets, to reuse in stories and card pictures |
| `get_quiz_format_schema` | read | The exact JSON Schema + example for one quiz format |
| `submit_lesson_draft` | write draft | A whole lesson — intro, explainer cards, quiz questions with hints and difficulty |
| `submit_story_draft` | write draft | A whole illustrated story |
| `submit_quiz_questions` | write draft | Questions for an existing lesson |
| `get_draft_status` / `list_my_drafts` | read | Where the caller's drafts are; a rejection carries the reviewer's reason. The AI review report's issues are not included yet |
| `request_narration` | starts generation | Server-side TTS for one of the caller's own drafts |
| `request_illustrations` | starts generation | Server-side images for one of the caller's own drafts |

**Spec 46 moves Door 2 to the new content model in two phases.** Since Phase A the tools, the
authoring guide and the three MCP **prompts** (`write_lesson`, `write_story`, `write_quiz`) are
written for Class 1–5 and NCTB, a lesson has no narration script and must be sent in both languages,
and the per-class rules the guide prints are the same constant the Door 1 prompt reads. Phase B adds
explainer cards (with `DiagramSpec`s) to `submit_lesson_draft`; until then an admin adds the cards in
the lesson editor. The prompts still hand the assistant the very same brief Door 1 sends its
provider, filled in for one topic.

**Tools that can approve, publish, edit or delete do not exist.** That is the scope boundary,
enforced by absence rather than by a permission check someone could get wrong.

### 7.5 One rule book for both doors

The MCP instructions are built **from the Door 1 system prompt and the same schema constants**,
so a rule changed for one door changes for both:

```ts
// apps/server/src/modules/admin/ai/prompts/mcp.ts
// The system prompt ends by telling the model to answer through "the provided tool";
// over MCP that tool is a submit_* call.
const HARD_RULES = KIDLEARN_SYSTEM_PROMPT.replace(
  "Output ONLY by calling the provided tool with JSON conforming exactly to its schema.",
  "Submit content ONLY through the submit_* tools, as JSON conforming exactly to their schemas.",
);
```

`buildAuthoringGuide()` also interpolates `LEARNING_OBJECTIVE_BOUNDS`, `QUIZ_QUESTION_BOUNDS`,
`STORY_PAGE_BOUNDS` and friends — and, from spec 46, the explainer card bounds — so the numbers the
assistant reads are the numbers Zod enforces. The MCP guide carries a prompt version too, so a
Door 2 job records which rule book its assistant was given.

### 7.6 What a submit does

```mermaid
sequenceDiagram
    participant AI as Admin's assistant
    participant Tool as submit_lesson_draft
    participant Review as AI review
    participant DB as Postgres

    AI->>Tool: { topicId, languages, lesson: {…}, clientRequestId }
    Tool->>DB: clientRequestId seen before?
    alt duplicate (a retry after a timeout)
        Tool-->>AI: the original jobId, isDuplicate: true
    else new
        Tool->>Tool: prepareLesson (same as Door 1)
        Tool->>Tool: Zod parse (same schema as Door 1)
        alt invalid
            Tool-->>AI: isError + "Your previous response failed schema validation…"
            Note over AI: The model fixes those fields<br/>and calls the tool again
        else valid
            Tool->>Review: moderation + judge on the parsed draft
            Review-->>Tool: review report (or skipped / failed)
            Tool->>DB: one Serializable transaction:<br/>MCP cap check · job row (awaiting_review) · report · draft rows
            Tool-->>AI: { jobId, reviewUrl }
        end
    end
```

Compare that with Door 1's state machine. Over MCP the model has already run on the client, so
there is no `pending` or `generating` state, nothing to reap, and **the retry loop is run by the
client's model at no cost to us** — it receives the same `buildRetryFeedback` text a Door 1
provider would. The AI review step is the one place Door 2 spends our quota: one moderation call
and one judge call per valid submission. The submit waits for them, for at most
`AI_REVIEW_TIMEOUT_MS`. Their ledger rows are buffered and written after the job row exists
(`providers/call-buffer.ts`), so a burst of submissions can overshoot a daily cap by a few calls.

```ts
// apps/server/src/modules/mcp/tools/drafts.ts (abridged)
const prepared = await prepareLesson(request);                    // shared with Door 1
const content = validateContent(caller, tool,
  buildLessonGenerationOutputSchema(request.languages), lesson);  // shared schema
if (!content.ok) return content.result;                           // errors → the model, nothing saved

const result = await recordSubmittedDraft({
  type: "lesson", input: prepared.jobInput, submitted: lesson, parsed: content.value,
  ...submitter(caller, clientRequestId),
  persist: (value, jobId, tx) => persistLesson({ …, parsed: value, jobId, tx }), // shared with Door 1
});
```

`recordSubmittedDraft` (`record-submitted-draft.ts`) is the MCP counterpart of `runGenerationJob`.
It writes the job with `source: "mcp"`, the self-reported `client`, and `rawOutput: { submitted,
parsed, entities }` — the verbatim payload is kept for the audit trail.

**Idempotency.** Networks time out. If the assistant retries a submit whose first attempt actually
committed, a naïve server would queue the lesson twice. The optional `clientRequestId` plus a
unique index on `(requestedById, clientRequestId)` makes the retry return the first job instead.

### 7.7 Media over MCP stays server-side

Chat clients cannot produce TTS audio, and image bytes do not fit comfortably in a JSON-RPC body
(the API caps JSON at 100 KB). So `request_narration` and `request_illustrations` ask **our**
server to run TTS and image generation, through the same routes as Door 1. They are restricted to
the caller's own drafts that are still awaiting review — otherwise a draft-only token could spend
the shared audio and image budget on anyone's content. Those media jobs are in-app generation jobs
— `source: "in_app"`, because our provider wrote them and they count against our budgets — with
`requestedById` set to the admin, and the provider that answered in the job's own `provider`
column.

---

## 8. The gate — AI review report, then a human

FR-AI-07 is a hard requirement: **no AI content is ever published automatically.** The gate is
built in layers so that no single bug can bypass it. The AI review report sits in front of it as
evidence; it is not one of the layers.

### Before the gate — the AI review report

The job detail screen shows the report **above** the draft: moderation result, the five rubric
scores with their rationales, and the issue list, each issue linked to the field it points at
(`path`). The reviewer reads where the judge pointed first, then reads everything else anyway.

What the report never does: approve, reject, or block. A "5 / 5" does not shorten the human's job,
and a "1 / 5" does not stop a human who has checked and disagrees. If the report is `skipped` or
`failed`, the screen says so in words — a missing review must never look like a clean one.

The reviewer also checks the things only the new content model has: that hints help without
giving the answer away, that difficulty tags are honest, and that every card's diagram or picture
shows what its text says.

### Layer 1 — generators only create drafts

Look at `ai.routes.ts`: everything above the comment `// The human gate` creates drafts;
nothing above it can publish. The MCP token scope has no publish tool at all. The judge writes a
report column, never a status.

### Layer 2 — approval checks blockers, then walks the content to `published`

`approveJob` (`apps/server/src/modules/admin/ai/review/decide.ts`) runs in one Serializable
transaction, retried on a serialisation conflict:

1. Read the job; it must be `awaiting_review`.
2. Collect every content row stamped with this job's `aiJobId` (`linkedContentRows`).
3. Check the blockers below; any blocker fails the call with `409 APPROVAL_BLOCKED` and the list.
4. Mark the job `approved` with the reviewer's id and time.
5. Walk each linked row through the status chain to `published` (`walkChain`).
6. Attach the approved audio and images to the rows they belong to (`attachAssets`).

`readBlockers` (`review/blockers.ts`) refuses approval when:

- a linked row is no longer `draft` (someone changed it since the job ran), or
- a quiz question — or, from spec 44, an explainer card — still points at
  `placeholder.kidlearn.invalid` (its real image or audio was never added).

If a reviewer edits the draft in the CMS before approving, `recordEditDecision` marks the job
`edit_then_approve` — the audit trail then shows the human changed what the AI wrote. Comparing
those edits with the report's issues is also how the judge earns (or loses) trust over time.

Rejecting needs a reason. It moves the linked rows to `rejected` and stores the note, which an
MCP assistant can read back through `get_draft_status` before its next attempt.

### Layer 3 — the publish check itself knows about AI

Even the ordinary "publish" button in the CMS, which has nothing to do with the AI Queue, runs
this check on every hop to `published`:

`assertAiPublishable` (`apps/server/src/modules/content/content-status.service.ts`) collects the
`aiJobId` of every row being published. Hand-written rows have none and pass straight through.
For each job it finds, the job must be `approved` with a decision of `approve` or
`edit_then_approve`; anything else throws `409 AI_REVIEW_REQUIRED`.

So the rule is enforced where status changes, not where the button lives. A new screen that
forgets about AI still cannot publish unreviewed AI content.

---

## 9. Cost and abuse controls

| Control | Where | Protects |
| --- | --- | --- |
| Per-bucket daily cap (`text` / `audio` / `image`) | `rate-guard.ts` `assertWithinDailyCap` | Our total AI spend and free-tier quota |
| Per-provider daily caps (`AI_<BUCKET>_JOBS_PER_DAY_<PROVIDER>`) | router, via `rate-guard.ts` `readProviderBudget`, counting today's `AIProviderCall` rows | Each provider's free tier separately; a spent provider is skipped, not failed |
| Per-admin MCP draft cap (`MCP_DRAFTS_PER_DAY`, default 30) | `rate-guard.ts` `assertWithinMcpDraftCap` | Reviewers, from a queue flooded by one enthusiastic assistant |
| Parent-note cap (`AI_PARENT_NOTES_PER_DAY`, default 0 = off) *(spec 49)* | weekly report service | The text bucket, from the weekly run; over the cap a child gets the rule-based note |
| Per-IP and per-admin request rate limits on `/mcp` | `mcp.routes.ts` | Token guessing; runaway clients |
| 16 000 output tokens per call; thinking `MINIMAL` on Gemini, `effort: "low"` on Claude | `providers/gemini-text.ts`, `providers/anthropic.ts`, `providers/openai.ts` | One call eating the day's allowance |
| 90 s provider timeout (`PROVIDER_TIMEOUT_MS`); no SDK-level retries on Claude or OpenAI | `providers/google-genai-client.ts`, shared by every adapter | A hung call holding a job open — and, with fallback, the cue to try the next provider |
| Bounded fallback: 2 attempts × providers in the route | `providers/router.ts` | A bad day at one provider turning into unbounded calls |
| No fallback on refusal | `providers/router.ts` | Paying several providers to refuse the same thing |
| Judge and moderation counted like any other call | router | The review step quietly doubling spend |
| `--max-cost-usd` on eval runs | `evals/run-evals.ts` *(spec 47)* | A golden-set run burning a week's quota |
| Estimated cost on every call; AI usage card | `AIProviderCall` (`providers/pricing.ts`); `/admin/analytics` *(spec 49)* | Spend nobody looks at |
| Stale-job reaper (limit derived from the longest job) | `stale-jobs.ts` | Jobs stranded in `generating` by a killed process |

A few subtleties worth understanding:

- **The cap is checked twice.** Once as middleware (fast, friendly 429) and again inside the
  Serializable transaction that creates the job row. The first check alone would let five
  parallel requests all read "2 used of 3" before any of them wrote a row.
- **Failed jobs that never called a provider do not count.** Otherwise an outage would burn the
  day's budget and lock admins out of retrying. A job that failed *after* a call was billed, so it
  does count.
- **Two kinds of cap, two questions.** The bucket cap (`AI_TEXT_JOBS_PER_DAY`) counts *jobs* and
  answers "how much generation do we want per day?". The per-provider cap
  (`AI_TEXT_JOBS_PER_DAY_<PROVIDER>`) counts *calls* to one provider and answers "how close are we
  to that provider's free quota?". The bucket cap counts in-app (`source: "in_app"`) jobs; the
  per-provider cap counts today's `AIProviderCall` rows (in `APP_TIMEZONE`) for that provider and
  the bucket's tasks (`BUCKET_BY_TASK` — every text task, judge and moderation included, is
  `text`). A quiz is one Gemini request per question, and that is what Google's quota sees.
- **Which cap answers.** A spent per-provider cap is skipped silently; the admin sees a `429` only
  from the bucket cap, or when every configured provider in the route has spent its own.
- **The caps are global for providers but per admin for MCP.** Provider caps protect shared
  quota; the MCP cap protects the review queue, which one admin's assistant could fill.
- **The reaper runs on demand, not on a timer** — before reading job state. No cron to deploy or
  forget.

---

## 10. Safety and privacy

**Content safety, in depth:**

1. **Prompt rules** — `KIDLEARN_SYSTEM_PROMPT`: no fear, violence, religion, politics, brands;
   class-appropriate, accurate, native phrasing in every language.
2. **Provider filters** — Gemini runs with `BLOCK_LOW_AND_ABOVE` on harassment, hate, sexual and
   dangerous content (`CHILD_SAFETY_SETTINGS`). Anthropic and OpenAI apply their own built-in
   policies, which are not tunable the same way — one reason the layers below exist. A safety
   refusal from any provider fails the job with the reason, and is **neither retried nor sent to
   a fallback provider**.
3. **Schema validation** — structurally wrong content cannot be saved.
4. **Moderation pre-check** — a dedicated classifier over every child-facing string.
5. **Cross-provider review report** — a second company's model reads the draft for
   class fit, accuracy, language and safety.
6. **Human review** — the only gate that is always on, for both doors, and the only one that
   decides.
7. **Nothing live for children** (FR-AI-16) — because all of the above happens before publishing,
   no model output reaches a child unreviewed. Hints are stored, difficulty is rules.

> **Important:** external MCP clients apply their own safety policies, which we cannot
> configure. For Door 2, moderation and the review report are KidLearn's automated checks, and
> the human reviewer is the only KidLearn-controlled gate. The provenance label ("Generated by
> Anthropic" vs "Written by … via MCP") tells the reviewer which kind of draft they are reading.

**Privacy — no child or parent data reaches an AI** (NFR-SAFE-08).

- Content prompts — to every provider — contain curriculum text and the admin's form input,
  nothing else. The judge sees the same draft and brief.
- **The parent note** *(spec 49)* is the one prompt built from child activity, so it is built
  narrowly: a typed input of aggregate figures only (active days, minutes, lessons and stories
  completed, accuracy per subject name, badges, streak). No name, no birth date, no free text, no
  ids. The model writes the note with a placeholder where the name goes; after the output passes
  its schema and length cap, the server substitutes the child's first name from a template. The
  name never leaves our server. A test asserts the input builder's output contains none of the
  child row's identifying fields. The weekly run sends nothing for a child whose parent has not
  accepted the current consent text.
- The parent note is the one AI output that reaches a user **without a human approving it** — a
  person cannot review a note per child per week. That is why it is parent-only, aggregate-only,
  schema-checked, length-capped, and falls back to the rule-based note on any failure.
- MCP tools read only curriculum, worlds, characters, quizzes and the caller's own jobs.
  `mcp/data-boundary.db.test.ts` asserts no tool module touches child, parent, progress, session
  or account data.
- Invalid MCP submissions are not stored; only the admin id, tool name and issue count are
  logged. `AIProviderCall` rows and their log lines record metadata — never prompt text.

**Prompt injection.** `get_lesson` returns admin-written text to an external model, and the judge
reads model-written drafts. The risk is low (admins and our own generators wrote them), tool
results are returned as data, never as instructions, and the judge's output is a score that can
change nothing on its own.

**The self-reported client name is never trusted.** It is shown to reviewers with
"(self-reported)" and is never used to decide anything — not routing, not which provider judges a
draft. A client calling itself "Gemini" never reads as a Gemini job (`job-labels.ts`).

---

## 11. Trade-offs we chose

| Decision | What we gain | What we give up |
| --- | --- | --- |
| **Human review on everything children see** | Safety for a 6–10 audience; accountability | Throughput is limited by reviewer time, not model speed |
| **Structured JSON output validated by Zod** | Content the game engines can render; one source of truth | Each provider's schema subset forces workarounds (questions one per call on Gemini, keyword stripping, nullable rewriting for OpenAI) |
| **Several providers instead of one** (reverses 37a) | The best model per task; no single outage or free-tier cut stops content; a second company to judge the first; a measured comparison instead of a guess | Three SDKs, three schema dialects, three sets of failure modes and prices to keep current. Mitigated by a small adapter interface, per-adapter tests, and "works on any single key" |
| **Routing in configuration, justified by evals** | Moving a task is an env var and a committed report, not a deploy of new code | The table can drift from the evidence if nobody re-runs evals; the reports are dated so staleness shows |
| **Fallback on outages, never on refusals** | Resilience without laundering a safety block through a more permissive model | A genuinely over-cautious refusal fails the job; the admin rephrases the brief |
| **Cross-model judge** | Catches errors the author is blind to; gives reviewers a place to start | Costs a call per draft; can be confidently wrong; skipped on single-key setups |
| **Judge advises, never blocks** | No model gets a veto; reviewers stay responsible | Reviewers may over-trust a high score (automation bias). Mitigated by showing rationales, not just numbers, and by measuring judge–human agreement |
| **Moderation as a separate step** | Cheap, independent, deterministic categories | Needs an OpenAI key; it judges harm, not pedagogy |
| **Evals on a developer's machine, fixtures in CI** | CI needs no keys and is never flaky on model output; real numbers still exist, committed | Quality regressions are caught when someone runs the evals, not on every PR |
| **Synchronous jobs** (the request waits for the model) | No queue infrastructure, simple to reason about | A lesson takes several provider calls — now plus a judge call — while the admin waits; a killed process needs the reaper |
| **Two attempts max, retry with errors** | Fixes most schema slips at bounded cost | A model that is wrong twice fails, and the admin must regenerate |
| **Keep in-app generation *and* add MCP** | One-click generation for admins without a subscription; no regression | Two code paths to keep consistent — mitigated by sharing prompts, schemas, review and persistence |
| **MCP: admin's subscription runs the model** | No text-model bill for us; admins pick their best model; chat iteration | No control over the model's safety filters or Bangla quality; the review report and reviewers carry more weight |
| **Stateless MCP, `POST` only** | One API container, no session store, scales trivially | Clients on the older protocol only send their name once, so `User-Agent` stands in for provenance |
| **Access tokens before OAuth** | Works today in Claude Desktop, Cursor, VS Code, Gemini CLI | Not yet usable from ChatGPT or claude.ai web connectors; tokens can leak (hence short life, narrow scope, hash-only storage) |
| **Media generated server-side, even for MCP** | No SSRF surface from fetching remote images; consistent voices and art style | Pictures still need a Gemini or OpenAI key (or manual upload) |
| **Diagrams as data, not pictures** | Exact, free, translatable, re-renderable on web and mobile | Only five diagram kinds; anything else needs an illustration |
| **Character sheets as text** | Cheap, provider-neutral consistency — the same text to every image model | Not pixel-perfect; reviewer catches drift |
| **Pre-generated hints instead of a live tutor** | Every word a child reads was approved; no live-model cost or latency at play time; works offline-tolerant | Hints cannot respond to *why* a child got it wrong — only to the question |
| **Rule-based adaptive difficulty instead of a model** | Predictable, explainable to parents, testable, free | Coarser than a learned model; three tiers and fixed thresholds |
| **AI parent note without per-note human review** | A warmer note than a rule list, at no reviewer cost | An unreviewed AI output reaches parents — hence aggregate-only input, strict validation, and the rule-based fallback |
| **Estimated cost at list price** | Shows what free-tier usage *would* cost; one number across providers | It is not the bill, and the price table must be updated by hand |
| **Daily caps instead of billing** | Predictable cost, simple | A busy day hits the wall; raise the env var |
| **Lazy-load every provider SDK** | Fast boot; a server without a key never loads that SDK | Slightly awkward typing (string literals cast to SDK enums) |

---

## 12. Data model

```mermaid
erDiagram
    AdminUser ||--o{ AIGenerationJob : "requested (requestedById)"
    AdminUser ||--o{ AIGenerationJob : "reviewed (reviewerId)"
    AdminUser ||--o{ AdminAccessToken : owns
    AIGenerationJob ||--o{ AIProviderCall : "calls (jobId, SET NULL)"
    AIGenerationJob ||--o{ Lesson : aiJobId
    AIGenerationJob ||--o{ Quiz : aiJobId
    AIGenerationJob ||--o{ QuizQuestion : aiJobId
    AIGenerationJob ||--o{ Story : aiJobId
    AIGenerationJob ||--o{ MediaAsset : aiJobId
    World ||--o{ CharacterSheet : has

    AIGenerationJob {
        uuid id
        enum type "lesson|story|quiz|audio|image"
        enum source "in_app|mcp"
        enum status "pending|generating|awaiting_review|approved|rejected|failed"
        enum decision "approve|edit_then_approve|reject"
        enum provider "nullable — who wrote the accepted output; NULL for MCP"
        string model "nullable"
        string promptVersion "spec 46"
        json reviewReport "envelope + ReviewReport"
        json input "params + resolved prompts"
        json rawOutput "attempts, usage, parsed, entities"
        json client "self-reported MCP client"
        string clientRequestId "idempotency key"
        string reviewNote
    }
    AIProviderCall {
        uuid id
        uuid jobId "nullable — parent note, evals; SET NULL on job delete"
        string task "lesson|explainer|story|quiz|hints|parentNote|review|moderation|image|tts"
        enum provider "anthropic|gemini|google_tts|openai"
        string model
        string promptVersion
        int attempt
        enum fallbackFrom "nullable — the provider this call stood in for"
        int inputTokens
        int outputTokens
        decimal estimatedCostUsd "nullable"
        int latencyMs
        enum outcome "ok|schema_invalid|refusal|max_tokens|rate_limited|server_error|timeout|client_error"
        datetime createdAt "indexed with provider (caps) and with task"
    }
    AdminAccessToken {
        string prefix "klat_ + 7 chars, for display"
        string tokenHash "SHA-256, unique"
        string[] scopes "mcp:drafts"
        datetime expiresAt
        datetime revokedAt
    }
```

`AIGenerationJob` is the spine. Every content row an AI wrote points back at it through
`aiJobId`, which is indexed on every table. `AIProviderCall` is the ledger beneath it: one row per
HTTP call, including calls that belong to no job (the weekly parent note, spec 49). It has no
prompt or output text (NFR-SAFE-08) — that stays in the job's `input` and `rawOutput` — and, like
every table, row-level security enabled. `AIJobSource` was `gemini | mcp` before spec 45; the
value was renamed `in_app`, because it names the door, not the model.
The content side changes too — `Lesson.explainer` replaces the per-language video columns (spec 44),
and quiz question payloads gain `difficulty` and `hints` (specs 46, 48) — but those live in the
content payloads, not the AI tables. Full schema notes: [`database-design.md §9`](./database-design.md#9-domain-e--ai-pipeline--media).

---

## 13. File map

```
apps/server/src/modules/admin/ai/
  ai.routes.ts                 generate/*, jobs/*, capabilities
  capabilities.ts              which doors and providers are open, for the web app
  require-provider.middleware.ts  requireProvider(task): 503 when no provider in the task's route has a key
  require-generation-budget.middleware.ts
  rate-guard.ts                daily caps: buckets, MCP per admin, per provider (BUCKET_BY_TASK, readProviderBudget)
  providers/                   provider-neutral layer — the only code that imports a provider SDK
    types.ts                   Text/Image/Tts/ModerationProvider, AI_TASKS, ProviderError, ContentRefusedError
    router.ts                  DEFAULT_ROUTES, AI_ROUTE_* overrides, caps, fallback, CallScope, call recording
    anthropic.ts               Anthropic text adapter (JSON structured output)
    gemini.ts                  Gemini text + image adapters over gemini-text.ts and gemini-image.ts
    gemini-text.ts             Gemini structured call — schema, thinking level, finish-reason mapping
    gemini-image.ts            Gemini image call
    google-genai-client.ts     lazy SDK client, PROVIDER_TIMEOUT_MS, CHILD_SAFETY_SETTINGS
    cloud-tts.ts               Cloud TTS adapter (google_tts, both locales) over google-tts.ts
    google-tts.ts              Cloud TTS REST call
    openai.ts                  OpenAI adapters: strict json_schema text, images, English TTS, moderation
    schema-adapters.ts         one Zod → JSON Schema, adapted per provider; stripOpenAiNulls
    provider-errors.ts         toProviderError — SDK errors to ProviderError kinds
    pricing.ts                 MODEL_PRICES, estimateCostUsd
    record-call.ts             recordProviderCall (AIProviderCall row + log line), markCallsSchemaInvalid
  illustration-prompt.ts       provider-neutral buildIllustrationPrompt
  generate-questions.ts        one quiz question per call (Gemini)
  run-generation-job.ts        Door 1 job lifecycle + retry
  record-submitted-draft.ts    Door 2 job write
  stale-jobs.ts                reaper
  placeholder-assets.ts        .invalid placeholder URLs
  prompts/                     system + per-type prompts; mcp.ts builds the MCP guide from them
    explainer.ts               (spec 46) explainer card prompt
    versions.test.ts           (spec 46) prompt text hash vs version id
  schemas/                     per-request Zod output schemas (explainer.ts: spec 46)
  generators/                  lesson, story, quiz, narration, illustration (explainer: spec 46)
  review/                      queue, job detail, blockers, approve/reject, asset attach
    judge.ts                   moderation pre-check + cross-provider judge
    child-facing-text.ts       what moderation reads: every string a child would see
  evals/                       (spec 47) golden set, fixtures, run-evals.ts, score.ts, reports/

apps/server/src/modules/mcp/
  mcp.routes.ts                POST /mcp, rate limits, client info
  mcp.auth.ts                  token → admin principal
  mcp.server.ts                builds the per-request server + prompts (Class 1–5: spec 46)
  mcp.service.ts               every read the tools make (curriculum only)
  tools/                       curriculum, drafts, media tools; schema helpers

apps/server/src/modules/children/weekly-report.service.ts   rule-based note today; AI note (spec 49)
apps/server/src/modules/admin/access-tokens/   mint / list / revoke tokens
apps/server/src/modules/content/content-status.service.ts  assertAiPublishable

apps/web/app/(admin)/admin/ai-queue/           queue + job detail screens
apps/web/app/(admin)/admin/ai-assistants/      tokens + client setup snippets
apps/web/app/(admin)/admin/analytics/          AI usage card (spec 49)
apps/web/app/(admin)/context/ai-capabilities.tsx
apps/web/features/admin/ai/                    GenerateOrAssistantAction — Generate, or "write with your AI assistant"
apps/web/features/admin/review/                ReviewPanel, and the links from an issue to the draft
apps/web/features/admin/api/ai-api.ts          client for /api/admin/ai/*

packages/types/src/api/admin-ai.ts             HTTP contracts for AI routes, ReviewReport included
packages/types/src/api/admin-access-tokens.ts
packages/types/src/lesson/                     (spec 44) ExplainerCards + DiagramSpec
packages/db/prisma/schema.prisma               AIGenerationJob, AIProviderCall, AdminAccessToken, CharacterSheet
```

---

## 14. Walkthrough: adding a new kind of generated content

Suppose you want AI to draft **activities** (drag-and-drop, tracing). Follow the existing recipe:

1. **Schema** — `schemas/activity.ts`: a function `buildActivityGenerationOutputSchema(languages)`
   using `localized()` for child-facing strings and the activity payload schema from
   `@kidlearn/types`. Add it to `schema-adapters.test.ts` so every provider's dialect accepts it;
   if one rejects it as too deep, split the call like `generate-questions.ts` does.
2. **Prompt** — `prompts/activity.ts`: reuse `KIDLEARN_SYSTEM_PROMPT`, write a
   `buildActivityUserPrompt`, export `ACTIVITY_PROMPT_VERSION = "activity.v1"`. Put every count in
   a shared constant, not a literal.
3. **Route the task** — add `activity` to the routing table with a primary, a fallback and a
   one-line *why*. Start with the provider whose existing task looks most similar.
4. **Generator** — `generators/activity.ts` with three exports:
   - `prepareActivity(input)` — lookups and conflicts, **no model call**;
   - `persistActivity({ parsed, jobId, tx, … })` — create rows as `draft` with `aiJobId: jobId`,
     placeholder assets through `withPlaceholderAssets`;
   - `generateActivity(input, context)` — wires the two into `runGenerationJob`, asking the router
     for the `activity` task. Never import an adapter.
5. **Job type** — add `activity` to `AIJobType` (migration) and to `BUCKET_BY_TYPE` in
   `rate-guard.ts`. The `satisfies Record<AIJobType, CostBucket>` will fail to compile until you do.
6. **Route** — `POST /generate/activity` in `ai.routes.ts` with `requireProvider("activity")`,
   `requireGenerationBudget`, `validate`. Request schema in `admin-ai.schema.ts`.
7. **OpenAPI** — register it in `src/openapi/paths/admin-ai.ts` in the same change, or
   `coverage.test.ts` fails.
8. **AI review** — give the judge's rubric anything activity-specific (is the drop target
   unambiguous? is the trace path the letter it claims?) and bump the judge's prompt version.
9. **Evals** — add golden briefs for activities under a new golden-set version, run
   `ai:eval --task activity` against at least two providers, and commit the report. That report
   is what justifies the routing choice in step 3.
10. **Review gate** — make sure `linkedContentRows` and `walkChain` (`review/job.ts`,
    `review/decide.ts`) know the new table, and that publishing activities calls `assertAiPublishable`.
11. **MCP (optional)** — a `submit_activity_draft` tool in `mcp/tools/drafts.ts` that calls the
    same `prepareActivity`, the same schema, and `recordSubmittedDraft` with `persistActivity`. Add
    the shape to `buildAuthoringGuide()`.
12. **UI** — a dialog wrapped in the capability-aware action component, all strings through i18n.
13. **Tests** — see below.

---

## 15. Testing AI code

We never call a real model in tests.

| What | How | Example |
| --- | --- | --- |
| Prompt builders and schemas | Plain unit tests | `schemas/lesson.test.ts`, `prompts/mcp.test.ts` |
| Prompt versions | Hash of rendered text vs committed snapshot *(spec 46)* | `prompts/versions.test.ts` |
| Each provider adapter | Mock that provider's SDK or `fetch`; assert the request shape, the schema dialect, safety settings, and the mapping of its stop/refusal signals onto `stop` · `max_tokens` · `refusal` | `providers/gemini-text.test.ts`, `providers/google-genai-client.test.ts`, `providers/google-tts.test.ts`, `providers/anthropic.test.ts`, `providers/openai.test.ts` |
| Error and price mapping | SDK errors and HTTP statuses onto `ProviderError` kinds; cost arithmetic per price kind | `providers/provider-errors.test.ts`, `providers/pricing.test.ts` |
| Schema dialects | Every generation schema through every adapter, and the OpenAI null-stripping round trip | `providers/schema-adapters.test.ts` |
| Router | Stub adapters; table-driven: configured/unconfigured, cap spent, 429 → fallback, refusal → no fallback, exhausted-chain errors, every call recorded | `providers/router.test.ts` |
| Call ledger and per-provider caps | Real Postgres: rows survive a failed job, today's calls counted per provider and bucket | `providers/provider-ledger.db.test.ts` |
| `requireProvider` | 503 only when no provider in the route has a key | `require-provider.middleware.test.ts` |
| Generators and the retry loop | Stub the text provider to return bad JSON then good JSON | `generators/lesson.test.ts` |
| Judge | Stub moderation and judge providers; assert author ≠ judge, `skipped` with one provider, `failed` never fails the job | `review/judge.test.ts`, `run-generation-job.db.test.ts` |
| Eval harness | Replay **recorded provider responses** from `evals/fixtures/` through the adapters and `score.ts`; snapshot the rendered report | `evals/score.test.ts` *(spec 47)* |
| Parent note privacy | Assert the input builder emits aggregates only, and the name is inserted after generation | `children/weekly-note.test.ts` *(spec 49)* |
| Routes | Supertest + `assertContract` on every success response | `ai.routes.test.ts`, `ai-review.routes.test.ts` |
| Review queue, transactions, races | Real Postgres (`*.db.test.ts`) | `review/queue.db.test.ts`, `record-submitted-draft.db.test.ts` |
| A server with no text or image key | Real Postgres; `/generate/*` → 503, MCP drafts still submit | `ai.routes.no-gemini.db.test.ts` |
| MCP end to end | A real MCP client against the router | `mcp.routes.db.test.ts` with `shared/testing/mcp-client.ts` |
| Privacy boundary | Assert no tool touches child/parent data | `mcp/data-boundary.db.test.ts` |
| MCP disabled | Router absent | `mcp.disabled.db.test.ts` |

**Recording fixtures.** A fixture is a real provider response captured once by hand (with the eval
CLI's record mode, spec 47), with nothing secret in it — the request carries curriculum only.
Re-record when an adapter's request shape changes; a fixture that no longer matches the request
the adapter builds fails its test rather than silently passing.

```bash
pnpm --filter server test                 # unit + route suites + eval replay (no database, no keys)
pnpm --filter server test:db:local        # *.db.test.ts against local Postgres on 5433
pnpm --filter server ai:eval --task lesson  # real models, real keys, your machine only (spec 47)
```

Rules for stubbed vs real-database suites: [`standards/general.md §5`](./standards/general.md#5-testing-standards--shared-rules).

---

## 16. Configuration

All server-side, validated at boot by `apps/server/src/config/env.ts`. Production values live in
SSM, not `compose.yml` (see [`runbook.md` → "AI assistants over MCP"](./runbook.md#ai-assistants-over-mcp-file-41)).
**Every provider key is optional** except `GOOGLE_TTS_API_KEY`, which stays required: Bangla
narration has no other provider (spec 45 D10).

| Variable | Default | Effect |
| --- | --- | --- |
| `GEMINI_API_KEY` | unset | Gemini text and image generation. Unset and no other provider → buttons become "Write with your AI assistant" |
| `GEMINI_TEXT_MODEL` | `gemini-3.6-flash` | Gemini text model |
| `GEMINI_IMAGE_MODEL` | `gemini-2.5-flash-image` | Gemini image model |
| `ANTHROPIC_API_KEY` | unset | Claude — first in the lesson, explainer and story routes; a judge candidate |
| `ANTHROPIC_TEXT_MODEL` | `claude-sonnet-5-5` | The one Claude model, for every text task routed to Anthropic |
| `OPENAI_API_KEY` | unset | OpenAI — quiz text fallback, image fallback, English TTS fallback, the only moderation provider, a judge candidate |
| `OPENAI_TEXT_MODEL` | `gpt-5.4-mini` | OpenAI text model |
| `OPENAI_IMAGE_MODEL` | `gpt-image-2.5-sunburst` | OpenAI image model |
| `OPENAI_TTS_MODEL` | `gpt-4o-mini-tts` | English narration fallback, MP3. **OpenAI has deprecated this model, with shutdown on 2027-01-06** — replace the default before then |
| `OPENAI_TTS_VOICE_EN` | `coral` | The OpenAI voice for English clips; there is no Bangla one |
| `OPENAI_MODERATION_MODEL` | `omni-moderation-latest` | Moderation pre-check |
| `AI_REVIEW_TIMEOUT_MS` | 45000 | How long an MCP submission waits for moderation and the judge; in-app generation has a fixed three minutes |
| `AI_ROUTE_LESSON`, `_EXPLAINER`, `_STORY`, `_QUIZ`, `_HINTS`, `_IMAGE`, `_TTS`, `_REVIEW`, `_MODERATION`, `_PARENT_NOTE` | empty — the table in §5.3 | Ordered, comma-separated providers replacing one task's chain, e.g. `AI_ROUTE_QUIZ=openai,gemini`. Validated at boot against what each provider can serve (no Anthropic image route, for example). Unconfigured entries are skipped at call time |
| `GOOGLE_TTS_API_KEY` | **required** | Narration — the server will not boot without it |
| `GOOGLE_TTS_VOICE_EN` / `_BN` | `en-US-Standard-C` / `bn-IN-Standard-A` | One voice per locale |
| `AI_TEXT_JOBS_PER_DAY` | 3 | Lesson + story + quiz jobs per day, all admins, all providers |
| `AI_AUDIO_JOBS_PER_DAY` | 100 | Narration clips per day |
| `AI_IMAGE_JOBS_PER_DAY` | 15 | Illustrations per day |
| `AI_TEXT_JOBS_PER_DAY_ANTHROPIC` / `_GEMINI` / `_OPENAI` | 40 / 200 / 100 | Per-provider daily caps on text **requests** (judge and moderation included), counted on `AIProviderCall`. A spent provider is skipped for the rest of the day |
| `AI_IMAGE_JOBS_PER_DAY_GEMINI` / `_OPENAI` | 15 / 10 | The same, for image requests |
| `AI_AUDIO_JOBS_PER_DAY_GOOGLE_TTS` / `_OPENAI` | 100 / 50 | The same, for narration requests |
| `MCP_ENABLED` | false | Mounts `/mcp` and the access-token routes |
| `MCP_RESOURCE_URL` | derived from `BETTER_AUTH_URL` | The URL shown to admins; must end in `/mcp` and be HTTPS when enabled |
| `MCP_DRAFTS_PER_DAY` | 30 | Per admin |
| `MCP_RATE_LIMIT_PER_MINUTE` | 60 | Per admin |
| `AI_PARENT_NOTES_PER_DAY` *(spec 49)* | 0 | AI weekly notes per day, all children; `0` turns the AI note off and every report uses the rule-based note. Off until the spec 42 Phase C consent text is live |

Days are counted in `APP_TIMEZONE`, not UTC. Every `GEMINI_*` variable kept its name and meaning
through spec 45, so a server with only `GEMINI_API_KEY` behaves as it did before. The model
defaults are the ids current when spec 45 was implemented; override them to pin a snapshot.

The per-provider cap defaults are **provisional**: they are guesses until each provider's free
tier is read and recorded below (spec 45, Requirement 0). Whatever the answers, set a monthly
spend limit in each provider's console before a key goes into SSM — the caps stop a runaway loop,
not a bill — and note the limit in [`runbook.md`](./runbook.md).

**Free tiers and spend limits (spec 45 Requirement 0) — pending.** Date checked: *not yet*.

| Question | Anthropic | OpenAI | Gemini (AI Studio) |
| --- | --- | --- | --- |
| Free tier or trial credit for a new API organisation? How much; does it expire? | pending | pending | free tier (file 37a) |
| Models it covers | pending | pending | pending |
| Rate and daily limits on that tier | pending | pending | aistudio.google.com/rate-limit |
| Hard monthly spend limit? Where, and a hard stop or an alert? | pending | pending | pending |
| Is the Moderation endpoint free? | — | pending | — |
| Data-use terms for API traffic (training opt-out default) — NFR-SAFE-08 | pending | pending | pending |

---

## 17. Common pitfalls

- **Importing a provider SDK at the top of a file.** `@google/genai` takes seconds to evaluate,
  and the other SDKs are not free either. Import types only; load the SDK lazily on first use, as
  `google-genai-client.ts` does. That is why you see string literals cast to `ThinkingLevel` and
  `SafetySetting`.
- **Calling a provider from a generator.** Generators ask the router for a task. An adapter
  imported directly skips routing, caps, fallback and call recording — the spend becomes invisible.
- **Adding a Zod feature one provider rejects.** Deep unions, keywords outside Gemini's
  `GEMINI_ACCEPTED_KEYWORDS`, or optional fields under OpenAI strict mode. `schema-adapters.test.ts`
  catches the dialect; test a new schema against each real API once, by hand, before building on it.
- **Falling back on a refusal.** It turns a safety filter into a vote. The router refuses to; do
  not add a `catch` that retries elsewhere.
- **Retrying a refusal.** It costs money and fails the same way. `describeUnretryableStop` already
  handles it — do not add a retry around `runGenerationJob`.
- **Letting the judge decide.** No code path may approve, reject, publish or block on a report
  score. If a score feels important enough to block on, that is a blocker a human checks, written
  in `review/blockers.ts`.
- **Judging with the author's provider.** The router excludes it; do not override the review
  route to "save a key". With one provider the report is `skipped`, honestly.
- **Changing a prompt without bumping its version.** Evals and analytics group by version; an
  unbumped change makes two different prompts look like one. The hash test exists to catch this.
- **Comparing eval reports across golden-set versions.** Scores on `golden/v1` and `golden/v2` are
  different exams. Compare like with like; re-run the old provider on the new set.
- **Reading estimated cost as the bill.** It is list price for every call, including free-tier
  ones. Use it to compare and to plan, not to reconcile an invoice.
- **Writing content rows without `aiJobId`.** The review gate will not find them, and
  `assertAiPublishable` will treat them as hand-written. Always stamp the job id.
- **Checking a budget only in middleware.** Re-check inside the transaction that creates the job
  row, or parallel requests overshoot.
- **Giving an MCP tool more power "just this once".** No MCP tool approves, publishes, edits
  published content or deletes. Keep it that way; it is the cheapest security property we have.
- **Generating anything while a child plays.** Hints come from the payload, difficulty from rules
  (FR-AI-16). A feature that needs a model at play time needs a requirements change first.
- **Sending user data to a model.** Content prompts carry curriculum only; the parent note
  carries aggregates only. If you find yourself adding a child's name to a prompt, stop and read
  the NFR-SAFE rows in [`project-requirement-details.md §6`](./project-requirement-details.md#6-non-functional-requirements) first.

---

### Further reading

- [`implementation/41-mcp-content-authoring.md`](./implementation/41-mcp-content-authoring.md) — the MCP design, its decisions (D1–D8) and the
  choices made during implementation (I1–I17)
- [`implementation/00-progress-tracker.md`](./implementation/00-progress-tracker.md) — specs 44–49: explainer cards, the provider layer,
  generation v2, the judge and evals, hints and difficulty, the parent note and observability
- [`content-authoring-playbook.md`](./content-authoring-playbook.md) — the admin's day-to-day workflow with Claude, Gemini CLI and
  NotebookLM
- [`admin-account-guide.md`](./admin-account-guide.md) — creating admin accounts
- [`project-requirement-details.md §5.13`](./project-requirement-details.md#513-ai-content-generation-pipeline-fr-ai) — FR-AI-01 … FR-AI-16, and §12 resolutions 9–11
- [`standards/backend.md §7`](./standards/backend.md#7-api-documentation--openapi) — API documentation rules every new route must follow
