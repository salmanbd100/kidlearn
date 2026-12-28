# KidLearn — Case Study

> **What this is:** one read that explains what KidLearn is for, what constrained it, which decisions shaped it, and how the AI system is engineered. It is written for reviewers, recruiters and engineers joining the project. Every claim links to the document or code that holds the detail.
>
> **Status (2026-12-16):** v1 (ages 3–6, video lessons, Gemini only) is built and deployed to the dev environment. v2 (this document's subject) is specified and being implemented spec by spec — [`implementation/42–49`](./implementation/00-progress-tracker.md). Anything not built yet is marked *(spec NN)*. Numbers in §6 are filled in from the eval report once spec 47 ships; none are estimated here.

---

## 1. The problem

Bangladeshi parents who want their primary-school children to practise at home face a gap:

- The polished learning apps we found were in English, priced for Western markets, and taught a curriculum other than the one the child is examined on.
- Most Bangla-language practice material we found was PDFs and video channels — not interactive, not tracked, and surrounded by ads and external links.
- Parents cannot see what their child actually did or where they struggle.

KidLearn is a free, bilingual (English and Bangla) learning platform for **Class 1–5 (ages 6–10)** that follows the national **NCTB** primary syllabus, with a distraction-free student portal, a parent dashboard, and an AI content pipeline that lets one person produce and maintain a curriculum's worth of lessons.

## 2. Constraints

| Constraint | Consequence |
| --- | --- |
| **Users are children.** COPPA/GDPR, no ads, no external links, no social features. | Safety is tested, not promised: a test fails if a student screen links off-site; Postgres row-level security is tested against a real database; no child data reaches any AI provider ([NFR-SAFE](./project-requirement-details.md#62-safety--privacy-nfr-safe)). |
| **Two languages, everywhere.** Every lesson, question, story and audio clip exists in English and Bangla. | Content is data with per-language rows; a missing translation fails a parity test. AI must write natural Bangla, not translated English — so Bangla quality is a scored review criterion. |
| **One builder, no content team.** | Content production has to be mostly automated, but a human approves everything a child sees. |
| **About $14 a month.** Vercel Hobby, one small EC2 box, Supabase free tier, free-tier AI keys. | No queue infrastructure, no managed AI platform, hard daily caps per provider, and a design that keeps working when any single provider is missing ([§9](./project-requirement-details.md#9-deployment-strategy-vercel-frontend--single-aws-box)). |
| **Phones and tablets first**, on modest networks. | Text and SVG diagrams instead of video; everything degrades gracefully. |

## 3. Three decisions that reshaped the product

v1 was specified for ages 3–6. Building and using it changed three things — recorded as resolutions 9–11 in [the requirements](./project-requirement-details.md#12-assumptions--resolved-conflicts).

**Retarget to Class 1–5.** At three, a screen is rarely the right learning tool, and serving pre-readers forced every surface to be voice-first: required audio on every question, oversized targets, pre-placed puzzle pieces. Moving to ages 6–10 lets text carry the lesson, with read-aloud on demand for early readers, and it aligns the product with a syllabus parents already care about.

**Remove video.** Each lesson needed a 1–3 minute narrated video in two languages, made outside the app. It was the most expensive content to produce, the hardest to correct (a typo means re-rendering), and the one AI could not reliably generate. It is replaced by **illustrated explainer cards**: 3–6 cards of short text with an AI illustration or a data-driven diagram (number line, ten-frame, fraction bar, labelled picture, bar chart) rendered as SVG from JSON. Cards are generated, reviewed, translated and fixed like any other payload ([FR-LSN-02](./project-requirement-details.md#55-lesson-experience-fr-lsn), *spec 44*).

**Go multi-provider.** v1 moved everything onto Gemini to stay inside free tiers. v2 uses Claude, Gemini and OpenAI, each where it is strongest, and uses the *difference* between providers as a safety feature: a draft written by one provider is reviewed by another. The free-tier constraint stays as a rule: the pipeline runs on any single key.

## 4. Architecture in one picture

```mermaid
flowchart LR
  child([Child]) --> web
  parent([Parent]) --> web
  admin([Admin]) --> web
  subgraph Vercel
    web["Next.js 16<br/>student · parent · admin · public site"]
  end
  subgraph EC2["AWS EC2 · Docker · Caddy"]
    api["Express 5 API<br/>server-authoritative progress"]
    ai["AI layer<br/>router · providers · judge · cost log"]
    jobs["Weekly reports · backups"]
  end
  web -- "REST + session cookie" --> api
  api --> db[("Postgres<br/>JSONB content · RLS")]
  api --> ai
  jobs --> ai
  ai --> providers["Claude · Gemini · OpenAI<br/>Google Cloud TTS"]
  assistant([Admin's own AI assistant]) -- "MCP · drafts only" --> api
  admin -.->|"human review → publish"| api
```

The shape that matters: **content is data** (versioned JSON payloads rendered by generic engines), **progress is server-authoritative** (the client reports events; the server pays rewards), and **AI only ever writes drafts**.

## 5. The AI system

Detail is in the [AI integration guide](./ai-integration-guide.md); this is the summary.

### 5.1 Right model for the job *(spec 45)*

One provider-neutral layer: text, image and speech interfaces with Gemini, Anthropic and OpenAI adapters, and a routing table that sends each task to a primary provider with a fallback.

| Task | Primary | Fallback | Why |
| --- | --- | --- | --- |
| Lesson plan and explainer cards | Claude | Gemini | Long, structured, pedagogical writing in two languages |
| Stories | Claude | Gemini | Narrative quality and tone control |
| Quiz questions and hints | Gemini Flash | OpenAI | Many small structured calls; fast and cheap |
| Illustrations | Gemini image | OpenAI image | Already tuned with character sheets |
| Narration | Google Cloud TTS | OpenAI TTS (English) | Bangla voice support |
| Review report | A different provider than the author | — | Cross-model review catches one model's blind spots |
| Moderation pre-check | OpenAI Moderation | — | Free and purpose-built |
| Weekly parent note | Gemini Flash | Claude | Short, templated, aggregate input |

Structured output comes from one Zod schema per payload, translated per provider (Gemini response schema, OpenAI strict JSON schema, Anthropic tool input). Validation failures are retried once with the errors fed back; a 429, 5xx or timeout falls back to the next provider; a **safety refusal is never retried elsewhere**.

### 5.2 Two gates before a child sees anything *(spec 47)*

1. **AI review report.** A second provider scores every draft for class fit, NCTB alignment, factual accuracy, English and Bangla quality, and safety, with a rationale and a list of issues. It informs the reviewer; it cannot approve.
2. **Human approval.** Every draft — whether from the in-app generators or from an admin's own assistant over MCP — waits in one review queue. Nothing is auto-published ([FR-AI-07](./project-requirement-details.md#513-ai-content-generation-pipeline-fr-ai)).

### 5.3 Evals, not vibes *(spec 47)*

A versioned golden set of briefs per class and subject is run against each provider and prompt version. It measures schema-pass rate, review scores, cost and latency, and writes a report to the repository. Prompts carry a version recorded on every job, so a quality change can be traced to the prompt that caused it. CI runs the deterministic parts against recorded fixtures; the live run needs keys and is run on demand.

### 5.4 Observability and cost *(spec 45, 49)*

Every provider call records provider, model, prompt version, tokens, estimated cost, latency and outcome. Admins see usage and cost per provider and task, and per-provider daily caps trip before any free quota does.

### 5.5 Where AI meets children and parents — carefully *(spec 48, 49)*

- **Nothing is generated live for a child** ([FR-AI-16](./project-requirement-details.md#513-ai-content-generation-pipeline-fr-ai)). Hints are AI-drafted ahead of time, approved with the quiz, and stored in the payload.
- **Adaptive difficulty is rules, not a model.** Questions are tagged easy, medium or hard; the server picks the mix from the child's recent accuracy.
- **The parent's weekly note is AI-written from aggregate figures only** — no name, no free text. The child's name is inserted by a template afterwards, and the rule-based note is the fallback.

## 6. Results

Filled in from the eval report and production telemetry as specs 45–49 ship. Planned measures:

| Measure | Source |
| --- | --- |
| Schema-pass rate per provider and task, first attempt and after retry | Eval report *(spec 47)* |
| Review-report scores per provider (class fit, accuracy, Bangla quality) | Eval report *(spec 47)* |
| Cost and p50/p95 latency per generated lesson | Provider call log *(spec 45)*, read on the admin Analytics screen's AI usage card *(spec 49)* |
| Failure and fallback rate per provider; daily cap use | AI usage card *(spec 49)* |
| Share of weekly parent notes written by AI vs the rule-based fallback | `parentNote` calls on the AI usage card *(spec 49)* |
| Share of drafts approved without edits, edited, rejected | Review decisions (FR-AI-08) |
| Time from brief to published lesson | Job timestamps |

## 7. How it is built

- **Spec-driven.** Each piece of work is a numbered spec in [`implementation/`](./implementation/00-progress-tracker.md) with requirement IDs and acceptance criteria; one spec, one pull request to `dev`.
- **One CI gate.** Lint, build, typecheck, the full test suite with coverage, real-Postgres suites and three Docker builds, required on `main` and `dev`.
- **Contracts that cannot drift.** Request and response schemas are shared Zod; the OpenAPI document is generated from them, and a test fails if any route is undocumented.
- **AI-assisted engineering, human-gated.** Claude Code works in the repository with project skills; every change still goes through review and CI.

## 8. What I would do next

- A teacher role and classroom assignments (Phase 2), which turns the parent dashboard into a deployment for schools.
- Offline lesson packs for low-connectivity homes.
- An evaluation loop fed by real outcomes: which explainer cards precede correct quiz answers, and feeding that back into generation briefs.
