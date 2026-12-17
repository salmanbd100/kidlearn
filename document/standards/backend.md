# kidlearn — Backend & Database Standards

> **What this is:** how the API server is laid out and the rules every route, service, query and migration follows — including the two that protect children (the `status: "published"` guard, §4) and the one that keeps `/docs` honest (OpenAPI registration, §7).
>
> **Load this document when the task touches `apps/server`, `packages/db`, `packages/types`, Express, Prisma, API routes, or database schema.**
>
> **Terms used below:** `FR-…` / `NFR-SAFE-…` are requirement IDs from [`project-requirement-details.md`](../project-requirement-details.md) (§5 and §6); "file 38" means the spec `document/implementation/38-*.md`.
>
> **Always load alongside it:** [`standards/general.md`](./general.md) — monorepo layout, TypeScript, imports, naming, testing, GitHub flow.
>
> **Also read:**
> - [`document/database-design.md`](../database-design.md) — the authoritative schema design. Load for any `packages/db` schema or migration work.
>
> **Enforcement legend:** **[BIOME]** / **[TS]** / **[CI]** / **[REVIEW]** — see [`general.md`](./general.md).

---

## Table of Contents

1. [Express / Server Structure](#1-express--server-structure)
2. [Route Handlers & Validation](#2-route-handlers--validation)
3. [Database Access](#3-database-access)
4. [Content-Status Guard — Hard Rule](#4-content-status-guard--hard-rule)
5. [Error Handling & Environment](#5-error-handling--environment)
6. [Backend Testing](#6-backend-testing)
7. [API Documentation — OpenAPI](#7-api-documentation--openapi)
8. [Backend Review Checklist](#8-backend-review-checklist)

---

## 1. Express / Server Structure

```
apps/server/src/
├── modules/        # One directory per business domain — everything it owns
│   ├── index.ts    # The `/api` aggregator: every resource router is mounted here
│   ├── children/   # children.routes.ts, children.schema.ts, dashboard.service.ts, …
│   ├── rewards/    # services only — no routes of its own
│   ├── mcp/        # the MCP endpoint admins author content through (file 41)
│   └── admin/      # plus a directory per sub-surface (ai/, media/, content/, content-editors/, access-tokens/)
├── openapi/        # The OpenAPI document — see §7
├── shared/
│   ├── middleware/ # Middleware that reaches no further than config/ and errors/
│   ├── errors/     # `ApiError`, the envelopes, `ERROR_CODES`
│   ├── utils/      # Pure utility functions
│   ├── testing/    # The real-database test harness and row factories (general.md §5)
│   └── types/      # Ambient declarations (`express.d.ts`)
├── config/         # Configured singletons: env, prisma, auth, logger
├── scripts/        # One-off CLIs run with tsx — `seed-admin.ts`
├── app.ts          # Express wiring — middleware order and mounts, no port binding
└── server.ts       # Bootstrap only: listen, and drain on SIGINT/SIGTERM
```

A module is a **business domain**, not a file type. Everything the domain owns
sits in one directory — its routes, its Zod request schemas, its services, the
middleware only it uses, and every suite that covers them — under one dotted
naming family so the folder sorts into a readable group:

| File | Suffix | Example |
|---|---|---|
| Express router | `.routes.ts` | `children.routes.ts` |
| Zod request schemas | `.schema.ts` | `children.schema.ts` |
| Business logic | `.service.ts` | `dashboard.service.ts` |
| Middleware owned by one module | `.middleware.ts` | `load-owned-child.middleware.ts` |

Tests take the name of the file under test plus `.test` — `children.routes.test.ts`.
In `shared/middleware/` the directory already says what the files are, so those
keep a bare name (`require-admin.ts`); the suffix exists to disambiguate inside a
mixed module folder.

Three rules keep the layout from drifting back into a grab-bag:

- **Shared stays shared.** A utility, middleware or error type used by more than
  one module lives under `shared/`, never inside the module that happened to need
  it first.
- **`shared/` never imports a module.** That inversion is what kept `services/`
  top-level for as long as it existed. A middleware that needs a domain service
  is not shared — it belongs to that domain.
- **No speculative layers.** `controllers/`, `repositories/`, `use-cases/`, `dto/`
  and `factories/` are not part of this structure. A route delegates to a service;
  that is the whole indirection budget.

Modules may import each other's services — `me` reads `rewards`, `children` reads
`progress`. The constraint is acyclic, not isolated: if two modules need each
other, the shared piece belongs in `shared/` or in a third module. A module with
no routes is legitimate when its services only make sense together, which is what
`rewards` is.

---

## 2. Route Handlers & Validation

### Route handlers are thin

Route handlers validate the request and delegate to a service function. No business logic lives inline in a route handler. The test of correctness: you should be able to call every service function from a test without an HTTP layer. **[REVIEW]**

```ts
// Correct
router.get("/:id", validateParams(LessonParamsSchema), async (req, res) => {
  const lesson = await findLessonById(req.params.id);
  if (!lesson) return res.status(404).json({ error: "Not found" });
  res.json(lesson);
});

// Wrong — business logic inline
router.get("/:id", async (req, res) => {
  const lesson = await prisma.lesson.findUnique({ ... }); // business logic here
  ...
});
```

Service functions are plain async functions and must not import or reference Express types. **[REVIEW]**

### Validation

- All incoming request bodies and params are validated with Zod at the route boundary before any service call. A missing Zod schema on a route that accepts user input is a bug. **[REVIEW]**
- Zod schemas for request/response shapes that are shared between the frontend and backend live in `packages/types`. **[REVIEW]**
- Invalid input returns `400` with a structured error body before it reaches the database. **[REVIEW]**

---

## 3. Database Access

- The `prisma` singleton from `@kidlearn/db` is the only Prisma client in `apps/server`; `config/prisma.ts` re-exports it, and that re-export is what the stubbed test suites mock. Never instantiate `new PrismaClient()`. **[REVIEW]**
- No raw SQL. Use Prisma's query API exclusively. **[REVIEW]**
- Prisma model types (`Parent`, `Child`, Prisma namespace) are imported from `@kidlearn/db` — never redeclared in application code. **[REVIEW]**
- `packages/db` owns both `DATABASE_URL` (pooled, port 6543, runtime) and `DIRECT_URL` (direct, port 5432, migrations). Apps never hold database credentials themselves.
- Activity, quiz and explainer-card JSON payloads are stored as versioned `JSONB` (explainer cards from spec 44). The schema for those payloads is defined once in `packages/types` and consumed by the frontend renderer, the backend validator, and the AI generation prompts. **[REVIEW]**

#### Recorded exception — scripts that run before their migration

**Status: active as of 2026-12-17 (file 44).** A one-off operator script that must run against
rows the regenerated client can no longer name — an enum value the next migration drops — may
use `$queryRaw`/`$executeRaw` tagged templates (never `$queryRawUnsafe`). Covers
`apps/server/src/scripts/purge-video-assets.ts` and nothing else; a new script is added here by
name. Its SQL is checked by hand against a scratch database and the check recorded in
`runbook.md`, since the test database is already migrated past it. **Exit condition:** the
script is deleted once every environment has applied the migration it prepares for.

### Row-level security on every table

Supabase's Data API serves the `public` schema to anyone holding the project's anon key,
which is public by design. Every table therefore has RLS enabled and **no policies**, which
refuses every role but the owner; Prisma connects as the owner and is unaffected. A
migration that creates a table ends with `ALTER TABLE "<Table>" ENABLE ROW LEVEL SECURITY;`
— `prisma migrate dev --create-only`, then add the line. **[CI]** —
`apps/server/src/shared/testing/row-level-security.db.test.ts` fails on any table without it.

### Migrations on tables that already hold rows

`prisma migrate deploy` runs while the live API keeps serving, so a migration must not
take a long lock on a table that has rows — `SessionEvent` and `QuizResponse` grow with
every child at play. **[CI]** — `packages/db/src/migrations.test.ts` applies this to every
migration after `20260912010000`.

- **An index on an existing table is `CREATE INDEX CONCURRENTLY`, alone in its own
  migration.** A plain `CREATE INDEX` blocks writes for the whole build. Prisma 6 does not
  wrap a migration in a transaction, but Postgres runs a multi-statement script as one
  implicit transaction, and `CONCURRENTLY` refuses to run inside one. Write it with
  `prisma migrate dev --create-only` and edit the SQL.
- **A foreign key added to an existing table is `NOT VALID`, then `VALIDATE CONSTRAINT`.**
  `ADD CONSTRAINT … FOREIGN KEY` on its own scans every row under a lock that blocks
  writes; `NOT VALID` is instant and `VALIDATE` checks the rows under a lock that does not.
  This includes dropping and re-adding a key to change its `ON DELETE`.
- A table created in the same migration is exempt — it has no rows to lock.
- **Before a Prisma upgrade:** Prisma 8 runs a whole `migrate` in one transaction, which
  no `CONCURRENTLY` survives. Re-read this rule as part of that upgrade.

Three earlier migrations break this (`20260822010000`, `20260911000000`,
`20260912010000`). They ran when the tables were small, and editing an applied migration
changes its checksum, so they stay.

---

## 4. Content-Status Guard — Hard Rule

Every Prisma query that serves student-facing content **must** include `where: { status: "published" }`. A missing filter is a content-safety bug, not a style issue. It must have an explicit test. **[REVIEW] [CI]**

```ts
// Correct
const lesson = await prisma.lesson.findUnique({
  where: { id, status: "published" },
});

// Wrong — exposes draft/review content to students
const lesson = await prisma.lesson.findUnique({ where: { id } });
```

Content moves through `draft → in_review → approved/rejected → published`. AI-generated content must pass human admin review before publication — never auto-publish. **[REVIEW]**

### AI provider calls — hard rules (specs 45, 47)

The generation pipeline routes each task to Anthropic Claude, Google Gemini or OpenAI (FR-AI-11). Until spec 45 lands the code calls Gemini directly through `admin/ai/`'s clients; these rules are the target that spec builds, and every new AI call follows them from then on.

- **Provider calls go only through the provider layer** — the `TextProvider` / `ImageProvider` / `TtsProvider` interfaces in `modules/admin/ai/providers/`, chosen by the routing table. No module imports a provider SDK or calls a provider's HTTP API directly; a new provider is a new adapter, not a new call site. The routing table, not the caller, decides primary and fallback; fallback happens on 429, 5xx or timeout, **never on a safety refusal**. Any provider may be unconfigured, so a caller never assumes a particular key exists. **[REVIEW]**
- **Every provider call is recorded** — provider, model, prompt version, tokens, estimated cost, latency and outcome (FR-AI-14), including failures and fallbacks. A call that is not recorded is not counted against the per-provider daily cap, which is the bug. **[REVIEW]**
- **No personal data in a prompt** (NFR-SAFE-08). Prompts carry curriculum text, admin input and — for the weekly parent note only — aggregate figures. No child or parent name, email, ID, free text or anything joinable back to a person; a name the output needs is inserted by a template after generation. **[REVIEW]**
- **Prompts are versioned.** A prompt's text lives in code with a version id, and that id is stored on the job and on every provider call it makes (FR-AI-13). Changing a prompt's wording bumps its version. **[REVIEW]**
- **A prompt or routing change runs the evals.** `pnpm --filter server ai:eval` over the golden briefs (spec 47), with the updated markdown report committed in the same change; its deterministic, fixture-based parts run in CI (`general.md §5`). **[REVIEW]**
- **Model output is untrusted input.** It is parsed against the shared Zod schema in `packages/types` before it is stored, exactly as a request body is, and nothing a model wrote reaches a child without human approval (FR-AI-07, FR-AI-16). **[REVIEW]**

---

## 5. Error Handling & Environment

### Error handling

- A single error-handler middleware (last `app.use` in `app.ts`) catches all thrown errors from route handlers. Route handlers do not send error responses directly — they throw. **[REVIEW]**
- HTTP status codes are semantic. Never return `200` with an error payload in the body. **[REVIEW]**

| Status | When to use |
|---|---|
| `200` | Success |
| `201` | Resource created |
| `400` | Validation failure (bad input) |
| `401` | Unauthenticated |
| `403` | Authenticated but forbidden |
| `404` | Resource not found |
| `409` | Conflict (duplicate, state mismatch) |
| `413` | Request body over the size limit (error handler) |
| `429` | Rate limit or AI budget exhausted (`security.ts`, `rate-guard.ts`, the progress services); `RATE_LIMITED` from the AI router when every configured provider in a task's route has spent its daily cap |
| `500` | Unhandled server error (caught by error handler) |
| `503` | A dependency is absent or down — `AI_PROVIDER_NOT_CONFIGURED` when no provider in the task's route has a key (`requireProvider(task)`, `require-provider.middleware.ts`, and the router); `AI_PROVIDER_UNAVAILABLE` when every configured provider in the route failed (`providers/router.ts`). Inside a generation job either becomes the job's failure, not a response |

### Environment validation

Required environment variables are validated at startup by the Zod schema in `config/env.ts`. The server must fail fast at boot with a clear error message if a required variable is missing — never discover a missing variable deep inside a request handler. **[REVIEW]**

---

## 6. Backend Testing

> Shared testing rules — co-location, no mocking `@kidlearn/db`, no snapshot tests, test naming, CI gate — are in [`general.md §5`](./general.md#5-testing-standards--shared-rules). This section covers only what is backend-specific.

| Layer | What to test | How |
|---|---|---|
| `packages/db` | Schema constraints, cascade deletes, index correctness, the migration-locking rule (§3) | Vitest reading `schema.prisma` and the migration SQL (`schema.test.ts`, `migrations.test.ts`); the database itself is exercised by the server's `*.db.test.ts` suites |
| `apps/server` — services | All business logic paths, edge cases, error conditions | Vitest; anything that rests on the database is a `*.db.test.ts` against the harness ([`general.md §5`](./general.md#the-test-database-harness)) |
| `apps/server` — routes | Request validation, correct status codes, auth guards | Vitest + supertest integration tests |
| Activity/quiz JSON validators | Every activity type, every quiz format, malformed and edge-case payloads | Vitest unit — content-safety critical |

### Content-safety tests — mandatory

The `status: "published"` filter must have an explicit test for every student-facing route. This test is a CI gate. A PR that removes or disables it does not merge.

```ts
it("does not return unpublished lessons to students", async () => {
  await createLesson({ status: "draft" });
  const res = await request(app).get("/lessons");
  expect(res.body).toHaveLength(0);
});
```

---

## 7. API Documentation — OpenAPI

The server publishes an OpenAPI 3.0 document, served as a [Scalar](https://scalar.com) API reference at `/docs` and raw at `/docs.json`. It is assembled at boot in `apps/server/src/openapi/` — there is no checked-in spec file, because a derived artifact in the repository is one more thing to forget to regenerate.

**Send works off the Google session with no token to paste, and nothing configures that.** Scalar builds its request as `new Request(url, init)` and never sets `credentials`, so it takes the spec default of `same-origin`; `/docs` is served from the same origin as `/api/*`, which is the origin better-auth set the session cookie on, so the browser attaches the httpOnly `better-auth.session_token` itself. No `Cookie` header is set by anyone — script cannot set that header at all, which is precisely why this holds only while the reference and the API share an origin.

Two changes would silently break it, so neither is made: setting `proxyUrl` (every request becomes cross-origin, and Scalar switches to an `X-Scalar-Cookie` header meant for its own proxy to translate — ours would never see a cookie), and serving the reference from anywhere but the API's origin. The `apiKey`/`in: cookie` scheme in `components.ts` still describes the auth honestly, but it is what makes Scalar's generated snippet print a bogus `'Set-Cookie'` header; the request it actually sends is correct.

### The rule

**An endpoint is registered in `src/openapi/paths/<resource>.ts` in the same change that adds it.** Not in a follow-up, not "before the PR" — the same change. **[CI]**

This is enforced, not requested: `src/openapi/coverage.test.ts` walks the live Express routers and diffs their registrations against the registry in both directions. An undocumented route fails `pnpm --filter server test` and names itself. A registry entry whose route was deleted fails too.

### Where each half of a contract lives

| | Where | Why |
|---|---|---|
| **Request** schemas | `apps/server/src/modules/<domain>/<domain>.schema.ts` — or `packages/types/src/api/<resource>.ts`, re-exported from the module schema, when `apps/web` sends the request too (`GenerateLessonSchema` and its siblings in `admin-ai.ts`) | The same Zod object `validate()` runs at the boundary. The spec imports it; it is never restated. A request the client builds is inferred from it, so the client never redeclares the shape. |
| **Response** schemas | `packages/types/src/api/<resource>.ts` | Shared with `apps/web`, so the client never redeclares a response shape (§2). |

Both halves are converted to JSON Schema by `src/openapi/to-json-schema.ts`. Nothing in `src/openapi/` may describe a shape by hand that a Zod schema already describes — a hand-written duplicate is a second source of truth and will drift.

### Rules for response schemas

- **Timestamps are `IsoDateTimeSchema`, never `z.date()`.** The services type these as `Date`, but `res.json()` sends an ISO string. A schema mirroring the TypeScript type is wrong about every timestamp in the API.
- **They document and test; they never police.** No route parses or strips an outgoing body at runtime. Drift is caught by the route tests, not by rejecting a response in front of a user.
- **Every successful response is asserted in its route test** with `assertContract(Schema, res.body, "<operation>")` from `src/openapi/assert-contract.ts`. Because the schemas are `.strict()`, this also catches an accidentally-leaked field — which is a content-safety failure (§4, NFR-SAFE-02), not just an inaccurate document.
- `packages/types` must not depend on `@kidlearn/db`, so Prisma enums are mirrored there by hand. Any mirror needs a compile-time assertion on the server side that it still matches — see `src/openapi/paths/children.ts` for the pattern.

### What a new operation must document

Every status code the route can actually produce, including the ones its middleware produces rather than its handler: `requireParent` → 401; `requireConsent` → 403 `CONSENT_REQUIRED`; `requireActiveChild` → 403; `loadOwnedChild` → **404, never 403**.

State the reasoning where a response is deliberately counter-intuitive. The `404` for another parent's child, and the `404` for unpublished content, both exist so that a probe cannot confirm a row exists (§4, NFR-SAFE-02) — an operation description that does not say so invites someone to "fix" it into a `403`.

**Every operation carries an `operationId`, unique across the document.** It is the method name a generated client gets and the anchor a `/docs` link points at, and both fail silently without one — a generator invents a name from the path, a duplicate makes it drop or rename a method. `document.test.ts` asserts presence and uniqueness. **[CI]**

The convention is `verbResource` in camelCase: `listChildren`, `activateChild`, `getLesson`, `transitionAdminLesson`, `reorderAdminTopics`. An admin operation that shadows a student one is prefixed — `getAdminLesson` beside `getLesson`.

**Every tag belongs to exactly one `x-tagGroups` entry** in `components.ts`. The extension drives the sidebar, and a reader that honours it builds its whole navigation from the groups: a tag no group names is silently dropped, taking its operations off the page while leaving them in the document. `document.test.ts` asserts the two lists agree in both directions. **[CI]**

### Examples

Hand-written `2xx` examples live in `src/openapi/examples.ts` and are passed as `jsonResponse`'s third argument. They are for the reads a client is actually built against — a lesson with its activity payload and quiz, a dashboard summary — not for every operation: a reader generates a usable sample for a two-field body on its own, and an example nobody reads is an example that drifts.

Error examples work the same way but through `errorResponse`'s third argument, and are worth supplying only where the failure carries a payload a client acts on — `VALIDATION_FAILED` is the case that matters. `ErrorEnvelope.details` is `z.unknown()` deliberately, so nothing depends on it, which means it renders as an empty schema and the example is the **only** place a reader can see the shape at all.

**Every example is parsed against its own Zod schema** in `document.test.ts`. Not belt-and-braces: JSON Schema conversion drops refinements, so a sample body can satisfy the rendered schema and still be something the API could never send — the first version of the lesson example had a two-option MCQ, which `.min(3)` forbids. **[CI]**

Restate in a `description` any rule that JSON Schema cannot express. Zod `.refine()` and `.superRefine()` are dropped silently in conversion, so a rule like `UpdateChildBodySchema`'s "at least one field required" is invisible in the spec unless it is written out.

### Exposure

`/docs` is always available outside production. In production it is off unless `ENABLE_API_DOCS=true`, because the document describes the whole API surface. Both routes — `/docs` and `/docs.json` — are mounted behind `isDocsEnabled(env)` in `app.ts`.

Scalar loads its bundle from jsDelivr, so `/docs` needs network access; `/docs.json` does not.

---

## 8. Backend Review Checklist

Before considering backend work complete:

- [ ] Route handlers are thin — all business logic lives in a service function callable without HTTP
- [ ] Every route accepting user input has a Zod schema at the boundary; invalid input returns `400`
- [ ] Shared request/response schemas live in `packages/types`, not duplicated per app
- [ ] Every new or changed endpoint is registered in `src/openapi/paths/`, documenting every status code its guards and handler can produce (§7)
- [ ] Every new operation has a unique `operationId`, and any new tag sits in an `x-tagGroups` group (§7)
- [ ] Every successful response is asserted against its `packages/types/src/api` schema in the route test
- [ ] `prisma` singleton from `@kidlearn/db` used — no `new PrismaClient()`, no raw SQL
- [ ] Every student-facing query filters `status: "published"`, with an explicit test
- [ ] Errors are thrown, not sent — a single error-handler middleware is last in `app.ts`
- [ ] Status codes are semantic (no `200` with an error body)
- [ ] Required env vars validated at boot, failing fast with a clear message
- [ ] Progress, rewards, streaks, and learning time are computed server-side — the client reports events, the server validates and records
- [ ] AI calls go through the provider layer, are recorded, carry a prompt version and no personal data; a prompt change ships with an eval run (§4)
- [ ] `pnpm typecheck` and `pnpm lint` pass

---

_Backend & Database Standards v1 — kidlearn. `document/database-design.md` wins on any schema question. Update this document first; update the code second._
