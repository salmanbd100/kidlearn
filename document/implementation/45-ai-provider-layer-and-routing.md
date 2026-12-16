# 45 — AI Provider Layer, Routing, Per-Provider Caps and Call Ledger

> **Estimated effort:** 11–13 hours, in three phases that each ship as their own pull request (see
> Step-by-Step Plan): A — provider interfaces, Gemini adapter behind them, call ledger (4–5 h);
> B — Anthropic and OpenAI adapters, routing table, fallback, per-provider caps (4–5 h);
> C — capabilities, admin UI, configuration and docs (2–3 h).
> **Depends on:** 41 Phases A–B (merged — `AIJobSource`, `requestedById`, the MCP door this file
> must keep working with no keys). Independent of 44. Lands before 46, 47 and 49, which all route
> through it.
> **Requirement IDs:** FR-AI-11, FR-AI-14, FR-AI-08, FR-AI-04, FR-AI-05, FR-AI-10 (unchanged with no
> keys), NFR-SAFE-08. Reverses file 37a's "Claude is gone" decision — record it in requirements §12
> (resolution 11) if not already there.
> **Source:** the v2.0 replan of 2026-12-16 — use Claude, Gemini and OpenAI each where it is
> strongest, without making any one of them required.
> **Status tracking:** update [`00-progress-tracker.md`](./00-progress-tracker.md) when starting/finishing

## Goal

Today every model call is hard-wired to Google: `gemini-text.ts` for structured text, `gemini.ts`
for images, `google-tts.ts` for narration. Usage survives only inside a job's `rawOutput`; nothing
records model id, latency, cost or which provider answered; caps count `source: "gemini"` jobs.

This file puts a **provider-neutral layer** between the generators and the SDKs:

- three interfaces — `TextProvider.generateStructured`, `ImageProvider.generate`,
  `TtsProvider.synthesize` — with Gemini, Anthropic and OpenAI adapters where each offers the
  capability;
- a **routing table** per task (lesson, explainer, story, quiz, hints, image, tts, review,
  moderation, parent note) with a primary and fallbacks, overridable from the environment;
- **fallback** on 429 / 5xx / timeout, **never** on a safety refusal (FR-AI-11);
- **per-provider daily caps**;
- an **`AIProviderCall` ledger** row for every request — provider, model, prompt version, tokens,
  estimated cost, latency, outcome (FR-AI-14) — and the job's own `provider`/`model`.

Every text and image provider stays optional (`GOOGLE_TTS_API_KEY` stays required, D10). With one text key the pipeline runs on that provider alone; with none the
Generate routes answer `503 AI_PROVIDER_NOT_CONFIGURED` exactly as today and MCP authoring
(file 41) works unchanged.

Generators keep their prompts and schemas in this file; file 46 rewrites them.

## Context & Current State

### The seam that already exists

`apps/server/src/modules/admin/ai/types.ts` defines `StructuredGeneration { raw, usage, stopReason,
refusal? }`, `TokenUsage`, `GenerationStopReason = "stop" | "max_tokens" | "refusal"` and
`GenerationContext`. `run-generation-job.ts` depends only on that shape through its `generate`
callback (`MAX_ATTEMPTS = 2`, retry-with-feedback, unretryable refusal / max_tokens, audit record in
`rawOutput`). That is the boundary to keep: generators call a router instead of `generateStructured`,
and `runGenerationJob` does not learn about providers beyond recording which one answered.

### Google-specific code — checked

| File | What is Gemini-specific |
| --- | --- |
| `google-genai-client.ts` | lazy `import("@google/genai")` (the SDK's ~10 s module evaluation is kept off boot), `PROVIDER_TIMEOUT_MS = 90_000`, `CHILD_SAFETY_SETTINGS` (`BLOCK_LOW_AND_ABOVE` on four categories), throws `geminiNotConfigured()` without a key |
| `gemini-text.ts` | `GEMINI_TEXT_MODEL`, `responseJsonSchema` built by `zodToJsonSchema` + a keyword allow-list (`ACCEPTED_KEYWORDS`), `thinkingLevel: MINIMAL`, `MAX_OUTPUT_TOKENS = 16000`, finish-reason → `stopReason` mapping (safety family → `refusal`) |
| `generate-questions.ts` | one call per question because the four-format union "(12 KB, 15 levels deep) is rejected by responseJsonSchema" |
| `gemini.ts` | illustrations via `GEMINI_IMAGE_MODEL`, `STYLE_PREFIX`, character sheets |
| `google-tts.ts` | Cloud TTS REST with `GOOGLE_TTS_API_KEY`, one voice per locale (`GOOGLE_TTS_VOICE_EN/BN`) |
| `require-gemini.middleware.ts` | `requireGemini` on the lesson, story, quiz and illustration generate routes (`ai.routes.ts:53,72,91,128`) |
| `capabilities.ts` | `{ geminiText, geminiImage, narration: true, mcp }`; `narration` is hard-coded because `GOOGLE_TTS_API_KEY` is required at boot (`config/env.ts:74`) |
| `rate-guard.ts:66–76` | counts `type ∈ bucket`, `source: "gemini"`, today, excluding failed-before-first-call |
| `config/env.ts:68–80` | `GEMINI_*`, `GOOGLE_TTS_*`, `AI_TEXT|AUDIO|IMAGE_JOBS_PER_DAY`; `isGeminiConfigured` |
| `apps/web/app/(admin)/context/ai-capabilities.tsx`, `features/admin/ai/GeminiOrAssistantAction.tsx`, `GenerateQuizButton.tsx`, `StoryMediaPanel.tsx` | read `geminiText`/`geminiImage` |

`AIGenerationJob.source` is `enum AIJobSource { gemini mcp }` (`schema.prisma:466`), where `gemini`
has always meant "our server called the model". `database-design.md` already lists the target
columns (`provider`, `model`, `AIProviderCall`, `AIProvider`, `AIProviderCallOutcome`).

## Decisions

| # | Decision | Why | Rejected alternative |
| --- | --- | --- | --- |
| D1 | Rename `AIJobSource.gemini` → **`in_app`** (`ALTER TYPE … RENAME VALUE`); add `AIGenerationJob.provider AIProvider?` and `model String?` for the provider that wrote the **accepted** output | "gemini" becomes false the moment Claude writes a lesson; the source answers "which door", the provider "which model" | Keep `gemini` and document it — a lie in the schema; add `anthropic`/`openai` sources — mixes two questions in one column |
| D2 | `enum AIProvider { anthropic gemini google_tts openai }` | Cloud TTS is a separate Google product with its own key, quota and price; folding it into `gemini` would make the per-provider cap count TTS against text. (`database-design.md` lists three values — update it to four in this PR) | `google` for both — the cap and the cost card could not tell them apart |
| D3 | Routing is a typed table in code (`providers/router.ts`), each task's chain overridable by `AI_ROUTE_<TASK>=provider,provider` | The defaults are a reviewed decision; env lets an operator react to a quota or outage without a deploy | A database table and admin UI — configuration with no second user |
| D4 | Fall back only on `rate_limited`, `server_error`, `timeout` and "not configured / cap spent" (skipped before the call); **never** after a `refusal` or `max_tokens`; a `schema_invalid` answer stays with the same provider for `runGenerationJob`'s one retry | FR-AI-11. A refusal is a content judgement — asking a second model until one agrees is the opposite of a safety control | Fall back on anything — launders refusals |
| D5 | Two kinds of cap (`ai-integration-guide.md §9`): the existing bucket caps `AI_<BUCKET>_JOBS_PER_DAY` count **jobs** (all providers, in-app source); new per-provider caps `AI_<BUCKET>_JOBS_PER_DAY_<PROVIDER>` (e.g. `AI_TEXT_JOBS_PER_DAY_ANTHROPIC`) count **calls** to that provider today on `AIProviderCall`, and a spent provider is skipped | A provider's free quota is spent per request, not per job — `generate-questions` makes 6–8 Gemini calls per quiz, and that is what Google's quota sees. The bucket cap still answers "how much generation do we want per day" | Count distinct jobs per provider — under-counts exactly the call-heavy task that exhausts a quota |
| D6 | `AIProviderCall` rows are written **outside** the job's persist transaction, one per request, even when the job later fails | The ledger is for cost and reliability; a failed job's calls were still billed | Write in the persist transaction — loses exactly the failures worth seeing |
| D7 | Cost is **estimated** from a price table in code (`pricing.ts`, USD per million tokens / per image / per million characters), dated, never shown as a bill | Providers' usage APIs differ and lag; an estimate is enough to compare providers and set caps | Fetch billing APIs — three integrations for a number an estimate gives |
| D8 | SDKs loaded lazily, like `@google/genai`; each adapter has its own client module | Boot time and memory on a `t4g.small`; an unconfigured provider costs nothing | Static imports |
| D9 | Model ids are env-configured with defaults chosen **at implementation time** from current docs (Context7 / vendor docs), not fixed here | Ids and tiers change monthly; this file names roles ("a Sonnet-class model", "a Flash-class model", "a mini model") | Hard-code today's ids in the spec |
| D10 | `GOOGLE_TTS_API_KEY` stays **required at boot**, as today (`ai-integration-guide.md §16`); OpenAI TTS is an English-only fallback on 429/5xx/timeout | Bangla narration has no other provider of known quality, and a server that cannot voice Bangla is not one we deploy. "Any single key" (FR-AI-11) is about the text and image providers | Make it optional — a Bangla clip would silently have no source; revisit if a Bangla-capable second provider is evaluated (Open Question 2) |

## Detailed Requirements

### Requirement 0 — Verify the free tiers and spend limits before writing code (blocking)

The replan assumes usable free or trial access to all three providers. That is **unverified** for
Anthropic and OpenAI at the time of writing, and decides the default caps and routing.

Record in the PR description and in `ai-integration-guide.md §16` (with the date checked):

| Question | Anthropic | OpenAI | Gemini (AI Studio) |
| --- | --- | --- | --- |
| Is there a free tier or trial credit for a new API organisation today? How much, and does it expire? | | | already free-tier (file 37a) |
| Which models does it cover (the Sonnet/Haiku-class and the mini / moderation / image / TTS models this file routes to)? | | | |
| Rate and daily limits on that tier | | | aistudio.google.com/rate-limit |
| Can a **hard** monthly spend limit be set, so a leaked key or runaway loop cannot bill beyond it? Where (organisation / workspace / project)? Is it a hard stop or an alert? | | | |
| Is the Moderation endpoint free? | — | | — |
| Data-use terms for API traffic (training opt-out default) — must satisfy NFR-SAFE-08 | | | |

If a provider has no free or trial access, it stays in the code and the routing table but ships
**unconfigured** on both environments; the default chains in Req. 4 still work, because routing
skips unconfigured providers. The answers also set the `AI_*_PER_DAY_<PROVIDER>` defaults (Req. 6).
Set a hard spend limit at the provider on every key put into SSM, and note the limit in
`runbook.md`; a provider that offers only alerts is configured with alerts **and** a low cap here.

### Requirement 1 — Provider interfaces and call recording (Phase A)

The file layout is the one `ai-integration-guide.md §13` already documents:

```
apps/server/src/modules/admin/ai/providers/
  types.ts            TextProvider / ImageProvider / TtsProvider / ModerationProvider, ProviderError, AiTask
  router.ts           routing table, AI_ROUTE_* overrides, per-provider caps, fallback, calls record-call
  gemini.ts           Gemini adapter — wraps today's gemini-text.ts + gemini.ts (Req. 2)
  anthropic.ts        Anthropic adapter (Req. 3)
  openai.ts           OpenAI adapter — text, image, English TTS, moderation (Req. 3)
  schema-adapters.ts  one Zod → JSON Schema (zod-to-json-schema), adapted per provider
  pricing.ts          per-model price table → estimatedCostUsd (D7)
  record-call.ts      one AIProviderCall row + one structured log line per request (D6)
apps/server/src/modules/admin/ai/illustration-prompt.ts   provider-neutral buildIllustrationPrompt
```

The interface is the guide's §5.2 sketch, made concrete:

```ts
// providers/types.ts
export type TextProviderId = "anthropic" | "gemini" | "openai";
export type ProviderId = TextProviderId | "google_tts";          // = Prisma AIProvider
export type AiTask =
  | "lesson" | "explainer" | "story" | "quiz" | "hints"
  | "image" | "tts" | "review" | "moderation" | "parentNote";

export interface TextProvider {
  readonly id: TextProviderId;
  isConfigured(): boolean;
  generateStructured(request: {
    task: AiTask;
    model: string;
    system: string;
    user: string;
    schema: ZodTypeAny;        // the adapter converts it via schema-adapters.ts
    promptVersion: string;     // file 46 fills real ids; "unversioned" until then
    feedback?: string;         // retry feedback (run-generation-job.ts buildRetryFeedback)
  }): Promise<StructuredGeneration>;   // types.ts: raw, usage, stopReason, refusal?
}
export interface ImageProvider { readonly id: ProviderId; isConfigured(): boolean;
  generate(request: { prompt: string; model: string }): Promise<{ bytes: Buffer; mimeType: string }> }
export interface TtsProvider { readonly id: ProviderId; isConfigured(): boolean; supports(locale: Locale): boolean;
  synthesize(request: { text: string; locale: Locale }): Promise<{ audio: Buffer; mimeType: string }> }
export interface ModerationProvider { readonly id: ProviderId; isConfigured(): boolean;
  moderate(text: string): Promise<{ flagged: boolean; categories: string[] }> }
```

- `ProviderError` carries `kind: "rate_limited" | "server_error" | "timeout" | "client_error" |
  "not_configured"`; adapters map SDK errors and HTTP statuses into it. A safety refusal is **not**
  an error: it is a returned `stopReason: "refusal"`, as today.
- Generators never import an adapter; they call `router.text("lesson", request)`,
  `router.image(...)`, `router.tts(...)`, `router.moderation(...)` (guide §5.2).
- `record-call.ts` is called by the router around every request, success or failure, and writes the
  row in Req. 5 plus one `logger.info` line with the same fields (no prompt or output text —
  NFR-SAFE-08). The AI module logs nothing today; this is its first structured log.

### Requirement 2 — Gemini and Cloud TTS behind the interface (Phase A)

- `providers/gemini.ts` implements `TextProvider` and `ImageProvider` over today's `gemini-text.ts`
  `generateStructured` and `gemini.ts` image call; `google-genai-client.ts` (lazy SDK,
  `PROVIDER_TIMEOUT_MS`, `CHILD_SAFETY_SETTINGS`) is unchanged. `gemini-text.ts`'s
  `toResponseJsonSchema` / `ACCEPTED_KEYWORDS` move into `schema-adapters.ts` as the Gemini
  adaptation. Whether the two old files are then folded into `providers/gemini.ts` (as the guide's
  file map says) or left as thin modules is the implementer's call; update guide §13 to what ships.
- `buildIllustrationPrompt` and `STYLE_PREFIX` move from `gemini.ts` to `illustration-prompt.ts`, so
  the OpenAI image fallback receives the identical prompt text (guide §6).
- `google-tts.ts` gets a `TtsProvider` wrapper (`id: "google_tts"`, `supports` both locales).
- `generate-questions.ts`'s one-call-per-question loop stays and runs only when the routed provider
  is Gemini; whether OpenAI takes a whole quiz in one call is file 46's, decided from eval numbers.
- Existing generator suites must pass with only import paths and the router seam changed — the
  proof that Phase A is behaviour-neutral.

### Requirement 3 — Anthropic and OpenAI adapters (Phase B)

Check the current SDK shapes and model ids with Context7 (`@anthropic-ai/sdk`, `openai`) when
implementing; do not copy shapes from this file (D9).

| Adapter | Structured output (guide §5.6) | Refusal mapping | Notes |
| --- | --- | --- | --- |
| `anthropic.ts` (text) | one tool whose `input_schema` is the adapted schema, `tool_choice` forcing it; `raw` = the tool call's `input` | the provider's refusal stop reason → `refusal`; length stop → `max_tokens` | `system` parameter; no image or TTS |
| `openai.ts` text | `json_schema` response format, `strict: true`; `schema-adapters.ts` lists every property in `required`, makes optional ones nullable, sets `additionalProperties: false`, and the adapter strips the `null`s before Zod parses | the response's refusal field → `refusal` | the strict translation is the risky part |
| `openai.ts` image | image endpoint, base64 bytes | content-policy rejection → `refusal` | prompt from `illustration-prompt.ts` |
| `openai.ts` TTS | speech endpoint | — | `supports("en")` only; a Bangla clip has no fallback and fails visibly (guide §5.3) |
| `openai.ts` moderation | moderation endpoint | — | used by file 47 |

- Lazy SDK import per adapter (D8); `PROVIDER_TIMEOUT_MS` shared; an output-token ceiling equivalent
  to Gemini's `MAX_OUTPUT_TOKENS = 16000` per adapter.
- Unit tests per adapter with the SDK mocked at the module boundary (a third-party client, not
  Prisma — `general.md §5`'s exception is about the database): request shape, usage mapping, each
  `ProviderError` kind, refusal and `max_tokens` mapping.
- **`schema-adapters.test.ts`** feeds every generation schema `packages/types` and
  `admin/ai/schemas/` export (lesson body, story, each quiz format, the full quiz union, file 44's
  explainer) through every adapter and asserts the output stays inside that provider's subset, and
  that the OpenAI null-stripping round-trips to a value the Zod schema accepts. A schema one
  provider would reject fails CI, not production (guide §5.6).

### Requirement 4 — Routing and fallback (Phase B)

`providers/router.ts` holds the table from guide §5.3:

```ts
export const DEFAULT_ROUTES: Record<AiTask, readonly ProviderId[]> = {
  lesson:     ["anthropic", "gemini"],
  explainer:  ["anthropic", "gemini"],
  story:      ["anthropic", "gemini"],
  quiz:       ["gemini", "openai", "anthropic"],
  hints:      ["gemini", "openai", "anthropic"],
  parentNote: ["gemini", "anthropic", "openai"],
  image:      ["gemini", "openai"],
  tts:        ["google_tts", "openai"],          // openai only where supports(locale)
  review:     ["anthropic", "openai", "gemini"], // file 47 passes exclude: [authorProvider]
  moderation: ["openai"],
};
```

- `AI_ROUTE_<TASK>` (e.g. `AI_ROUTE_QUIZ=openai,gemini`; `AI_ROUTE_PARENT_NOTE` for `parentNote`)
  replaces a chain; `env.ts` validates every entry is a known provider offering the capability.
- The router walks the chain: skip unconfigured providers and providers whose per-provider cap is
  spent (Req. 6); call through `record-call.ts`; then apply the guide's §5.7 table exactly:

| What happened | Router |
| --- | --- |
| 429, 5xx, timeout, network error | next provider, same prompts; the next call row records `fallbackFrom` |
| provider cap spent / not configured | skip, as if absent |
| `stopReason: "refusal"` | return it — the job fails, **no** fallback (FR-AI-11) |
| `max_tokens` | return it — the job fails |
| other 4xx | throw — our bug; another provider would hide it |
| Zod failure | not the router's: `runGenerationJob` retries once **on the same provider** with feedback |

- Exhausted chain → `ApiError(503, "AI_PROVIDER_UNAVAILABLE")` listing each provider's reason;
  `runGenerationJob` records it as the job's failure.
- `runGenerationJob` pins the provider for its retry (`router.text(task, request, { pin })`) and
  stores the provider and model of the accepted attempt on the job, and whether it was a fallback
  (in `rawOutput`).
- Generators (`generators/{lesson,story,quiz,illustration,narration}.ts`, `generate-questions.ts`)
  pass their task; prompts unchanged in this file.

### Requirement 5 — Schema: source rename, job provider, call ledger (Phase A)

```prisma
enum AIJobSource { in_app mcp }                       // ALTER TYPE … RENAME VALUE 'gemini' TO 'in_app'
enum AIProvider { anthropic gemini google_tts openai }
enum AIProviderCallOutcome {
  ok schema_invalid refusal max_tokens rate_limited server_error timeout client_error
}

model AIGenerationJob {
  // …
  source   AIJobSource @default(in_app)
  provider AIProvider?        // the provider that wrote the accepted output; NULL for MCP jobs
  model    String?
  calls    AIProviderCall[]
}

model AIProviderCall {
  id               String                @id @default(uuid())
  jobId            String?
  job              AIGenerationJob?      @relation(fields: [jobId], references: [id], onDelete: SetNull)
  task             String
  provider         AIProvider
  model            String
  promptVersion    String?
  attempt          Int                   @default(1)
  fallbackFrom     AIProvider?
  inputTokens      Int?                  // characters for TTS, images for image calls (guide §5.11)
  outputTokens     Int?
  estimatedCostUsd Decimal?              @db.Decimal(10, 6)
  latencyMs        Int
  outcome          AIProviderCallOutcome
  createdAt        DateTime              @default(now())

  @@index([jobId])
  @@index([provider, createdAt])
  @@index([task, createdAt])
}
```

- The outcome names are the guide's §5.11 list plus `client_error` (other 4xx), and **are final
  here**: `database-design.md` lists a provisional set (`refused`, `invalid_output`) — change it to
  these in this PR.
- `schema_invalid` is recorded by `runGenerationJob` updating the attempt's own call row after the
  Zod parse — one row per request, never a second row for the same call.
- The migration adds `ALTER TABLE "AIProviderCall" ENABLE ROW LEVEL SECURITY;` like every table
  (`row-level-security.db.test.ts` fails otherwise).
- No prompt or output text in this table (NFR-SAFE-08) — it stays in the job's `input`/`rawOutput`.
- Rename every `"gemini"` source literal: `rate-guard.ts:70`, `openapi/examples.ts:289`,
  `AiJobSourceSchema` in `packages/types/src/api/admin-ai.ts`, web `ai-queue/job-labels.ts` and the
  AI Queue provenance label ("Generated in KidLearn by Claude", from `provider`). `AiJobSummarySchema`
  gains `provider` and `model` (nullable); route tests through `assertContract`; OpenAPI examples
  updated.
- `database-design.md`: flip the "(spec 45)" marks to shipped; four `AIProvider` values (D2).

### Requirement 6 — Per-provider caps (Phase B)

- `rate-guard.ts`: `readDailyBudget(type)` keeps the bucket total, now `source: "in_app"`.
  `readProviderBudget(provider, bucket)` counts today's `AIProviderCall` rows for that provider and
  the bucket's tasks (D5). The router skips a spent provider; the 429 comes only from the bucket cap
  or when every configured provider in the chain is spent.
- Env: `AI_TEXT_JOBS_PER_DAY_<ANTHROPIC|GEMINI|OPENAI>`, `AI_IMAGE_JOBS_PER_DAY_<GEMINI|OPENAI>`,
  `AI_AUDIO_JOBS_PER_DAY_<GOOGLE_TTS|OPENAI>`, defaults sized below each free tier from
  Requirement 0's answers. Judge and moderation calls count against their provider's text cap
  (guide §5.9); file 47 wires that.
- `rate-guard.test.ts` plus a `*.db.test.ts` for the per-provider count against real
  `AIProviderCall` rows (a stub cannot prove the task/provider/day filter).

### Requirement 7 — Configuration (Phase C)

`config/env.ts` and the server's env template (`apps/server/.env.example` — variable names only),
matching `ai-integration-guide.md §16`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | unset | optional |
| `ANTHROPIC_TEXT_MODEL` | chosen at implementation (D9) | lesson, explainer, story, judge |
| `OPENAI_API_KEY` | unset | optional |
| `OPENAI_TEXT_MODEL`, `OPENAI_IMAGE_MODEL`, `OPENAI_TTS_MODEL`, `OPENAI_TTS_VOICE_EN` | chosen at implementation | |
| `GEMINI_*` | unchanged | same names and meaning |
| `GOOGLE_TTS_API_KEY` | **required**, as today (D10) | |
| `AI_ROUTE_<TASK>` | the table in Req. 4 | override a chain |
| `AI_*_JOBS_PER_DAY_<PROVIDER>` | Req. 6 | per-provider caps |

- `isProviderConfigured(id)` beside `isGeminiConfigured`; `vitest.setup.ts` sets **no** Anthropic
  or OpenAI key, so existing suites stay on Gemini mocks. `ai.routes.no-gemini.db.test.ts` gains a
  case booting with only `ANTHROPIC_API_KEY`.
- SSM parameter list in `document/deployment/05-aws-storage-secrets-images.md` and `runbook.md` gain
  the new keys (SSM, not compose — file 41 I13), with the provider-side spend limit beside each.

### Requirement 8 — `requireProvider` and capabilities (Phase C)

- `require-gemini.middleware.ts` → `require-provider.middleware.ts`: `requireProvider(task)` answers
  `503 AI_PROVIDER_NOT_CONFIGURED` only when **no** provider in the task's route is configured, and
  runs before the budget check (guide §5.1). The four routes use `lesson`, `story`, `quiz`, `image`.
- `AiCapabilitiesSchema` (`packages/types/src/api/admin-ai.ts:248`) replaces `geminiText` /
  `geminiImage` with `text: { lesson, story, quiz }`, `image`, `narration`, and
  `providers: { id, configured }[]` (names only, never key fragments), keeping `mcp`. An admin-only
  breaking change, shipped in one PR with its web readers: `ai-capabilities.tsx`,
  `GeminiOrAssistantAction.tsx` (renamed `GenerateOrAssistantAction`), `GenerateQuizButton.tsx`,
  `StoryMediaPanel.tsx`, `layout.test.tsx`, `AiAssistantsScreen.test.tsx`. OpenAPI path and example;
  `assertContract` in the capabilities test.

## Step-by-Step Plan

### Phase A — Interfaces, Gemini, ledger (4–5 h, PR 1)

1. Requirement 0 answered and recorded **before** the PR is opened.
2. Migration (Req. 5): source rename, `AIProvider`, `AIProviderCallOutcome`, `AIProviderCall`, job
   `provider`/`model`; RLS line.
3. Interfaces and `record-call.ts`, TDD against a fake provider.
4. Move the Gemini and Cloud TTS code behind the interfaces; generators call a one-provider router.
   Existing suites green with import changes only.

### Phase B — Adapters, routing, caps (4–5 h, PR 2)

5. Anthropic and OpenAI adapters with the schema-translation test.
6. Routing table, env overrides, fallback rules (D4) with tests for each outcome kind.
7. Per-provider caps + db test.
8. Manual: with each single key set in turn, generate a lesson, a quiz, an illustration and
   narration on a local server; read the `AIProviderCall` rows; force a 429 (cap 0 on the primary)
   and watch the fallback; force a refusal and watch it **not** fall back.

### Phase C — Config, capabilities, UI, docs (2–3 h, PR 3)

9. `env.ts`, the env template, SSM list, runbook (Req. 7).
10. `requireProvider`, capabilities shape, web consumers (Req. 8).
11. `ai-integration-guide.md` §5, §9, §16 and the tracker's Shared Technical Decisions "AI providers"
    bullet; `/sync-docs`.

## Acceptance Criteria

- [ ] `pnpm verify` green and `gates` green on each PR; each targets `dev`.
- [ ] Requirement 0's table is filled in, dated, in `ai-integration-guide.md §16`, and every
      configured key has a provider-side spend limit noted in `runbook.md`.
- [ ] No generator imports a provider SDK or adapter directly; `rg "@google/genai|@anthropic-ai|from \"openai\"" apps/server/src --glob '!**/providers/**'` is empty.
- [ ] With only `GEMINI_API_KEY`, behaviour matches today; with only `ANTHROPIC_API_KEY` (plus the
      required `GOOGLE_TTS_API_KEY`), lesson, story and quiz generation and narration work and
      images report not configured; with no keys,
      `/generate/*` → 503 and MCP drafts still submit.
- [ ] A 429, 5xx or timeout from the primary falls back and both calls appear in `AIProviderCall`;
      a refusal fails the job without a second provider being called.
- [ ] Every provider request writes exactly one `AIProviderCall` row with provider, model, task,
      tokens (where reported), estimated cost, latency and outcome; failed jobs keep theirs.
- [ ] `AIJobSource` is `in_app | mcp`; jobs record `provider` and `model`; the AI Queue shows them.
- [ ] Per-provider caps skip a capped provider; the total cap still returns 429.
- [ ] Capabilities response passes `assertContract`; the CMS hides Generate when no provider serves
      the task.

## Testing

- **Unit:** each adapter (SDK mocked at module boundary), error mapping, refusal mapping, OpenAI
  strict-schema translation round-trip, router chain walking and D4 rules, pricing arithmetic.
- **`*.db.test.ts`:** ledger rows survive a failed job; per-provider call counting; boot with
  one text key and with none; RLS on `AIProviderCall`.
- **Route + contract:** generate routes' 503 per task; capabilities; job DTOs with `provider`/`model`.
- **Web:** capabilities-driven visibility of Generate actions; provenance label from `provider`.

## Out of Scope

- New prompts, explainer and hint generation, prompt version ids (file 46).
- The review judge and moderation pre-check wiring (file 47) — this file only provides
  `router.moderation` and the `exclude` option.
- Usage and cost dashboard (file 49 reads `AIProviderCall`).
- Any provider call on behalf of a child or parent at request time (FR-AI-16).

## Open Questions for Review

1. If Requirement 0 finds no free Anthropic access, keep Claude first in the lesson chain (used only
   once a paid key with a hard limit is added) or put Gemini first by default?
2. Bangla TTS fallback: accept "no narration" when Cloud TTS is unavailable, or evaluate another
   provider's Bangla voice?
