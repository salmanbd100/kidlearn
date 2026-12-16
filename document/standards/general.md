# kidlearn — General Standards

> **What this is:** the rules that apply to every file in the repository — where code lives, TypeScript and import conventions, naming, testing, what enforces each rule, and how a change travels from branch to `main`.
>
> **When to read it:** at the start of every task, whatever layer it touches. [`engineering-standards.md`](../engineering-standards.md) is the index across all three standards documents.
>
> **Role-specific companions — load only the ones your task touches:**
> - [`standards/frontend.md`](./frontend.md) — `packages/ui`, `apps/web`, React, Next.js, components, styling
> - [`standards/backend.md`](./backend.md) — `apps/server`, Express, Prisma, `packages/db`, API design
>
> **Enforcement legend:** **[BIOME]** auto-enforced on every `pnpm lint` run. **[TS]** caught by TypeScript at compile time. **[CI]** the pipeline blocks the merge. **[REVIEW]** a human reviewer is responsible — the rule is no less mandatory, but automation cannot yet catch it.

---

## Table of Contents

1. [Monorepo Layout Rules](#1-monorepo-layout-rules)
2. [TypeScript Conventions](#2-typescript-conventions)
3. [Module & Import Rules](#3-module--import-rules)
4. [Naming Conventions](#4-naming-conventions)
5. [Testing Standards — Shared Rules](#5-testing-standards--shared-rules)
6. [Enforcement Matrix](#6-enforcement-matrix)
7. [GitHub Flow](#7-github-flow)

---

## 1. Monorepo Layout Rules

### Where code lives

| Location | Purpose | Rule |
|---|---|---|
| `apps/*` | Deployable applications only | No shared code lives here. Anything needed by two apps is extracted to `packages/*`. |
| `packages/*` | Shared libraries | Each must have a `package.json` with `name`, `exports`, and `dev`/`build`/`typecheck` scripts before Turborepo picks it up. |
| `document/` | Authoritative prose — requirements, design, standards | No source files, no config, no scripts. |
| Repo root | Config only | `biome.json`, `turbo.json`, `pnpm-workspace.yaml`, `package.json`. No application code. |

### Package activation checklist

A new package in `packages/` is not a workspace package until:

- [ ] It has a `package.json` with a scoped `name` (`@kidlearn/<name>`)
- [ ] It has `exports` defined (TypeScript-first: raw `.ts` exports for source-only packages, built `.js`/`.d.ts` for packages with a build step)
- [ ] It has `dev`, `build`, and `typecheck` scripts (no `lint` — Biome runs repo-wide from root)
- [ ] Its consumer app lists it as a workspace dependency (`"@kidlearn/<name>": "workspace:*"`)
- [ ] `turbo.json` has any required `dependsOn` wiring for the pipeline

All six packages — `ui`, `db`, `types`, `config`, `i18n`, `tokens` — have completed this checklist and are active workspaces. `config` ships only shared tsconfig bases (`packages/config/tsconfig/base.json`, `node.json`, `react-library.json`), so it has no `dev`/`build`/`typecheck` scripts of its own.

### Environment files

- Each app or package that needs secrets owns its own `.env.example`. Never a root-level `.env`.
- `packages/db` owns both `DATABASE_URL` (pooled, runtime) and `DIRECT_URL` (direct, migrations). Apps import `@kidlearn/db` — they never hold database credentials themselves.
- Consuming apps copy the example: `cp packages/db/.env.example packages/db/.env`.

### Dependency versions

- A dependency more than one workspace declares is declared **once**, in the `catalog:` block of
  `pnpm-workspace.yaml`, and each manifest names it as `"catalog:"`. Bump it there, never in a
  `package.json`. A second workspace adding a dependency moves it into the catalog in the same
  change. **[REVIEW]**
- The Node major is pinned in three places that must agree: `.nvmrc` (developers and CI's
  `setup-node`), `engines.node` in the root `package.json`, and the `FROM node:<major>` lines of
  both Dockerfiles. `@types/node` in the catalog tracks the same major. **[REVIEW]**
- Major upgrades follow the `/upgrade-dependency` skill, one branch each — Dependabot
  is configured to propose minors and patches only.

### Turborepo pipeline rule

`typecheck` depends on `^build` — consuming packages must build before their dependents can typecheck. When you add a new inter-package dependency, add the corresponding `dependsOn` entry in `turbo.json` before the pipeline will resolve correctly.

---

## 2. TypeScript Conventions

### Strictness

Both flags are set once, in `packages/config/tsconfig/base.json`, which every workspace's `tsconfig.json` extends (directly or through `node.json` / `react-library.json`).

- `strict: true` in every `tsconfig.json`. No exceptions, no per-file overrides. **[TS]**
- `noImplicitReturns: true` — every code path in a function that returns a value must explicitly return. **[TS]**

### `any`, `unknown`, and type assertions

- `any` is banned. Use `unknown` and narrow with type guards. **[BIOME]**
- `as` casts are permitted **only** at verified external boundaries (JSON.parse, external API responses, Prisma raw queries). Every `as` cast must have an inline comment explaining why narrowing is not possible. **[REVIEW]**
- `// @ts-ignore` is banned. `// @ts-expect-error` is permitted only when suppressing a confirmed upstream library type bug, and must reference the issue (e.g., `// @ts-expect-error: next/font types don't include X — tracked in issue #123`). **[REVIEW]**

### Type declarations

- Exported functions have explicit return types. Internal/private functions may rely on inference. **[REVIEW]**
- `interface` for object shapes that describe domain entities and may be extended. `type` for unions, intersections, mapped types, and aliases. Never use one where the other is semantically correct. **[REVIEW]**
- No `enum`. Use `as const` objects and derive union types with `typeof X[keyof typeof X]`. Enums produce runtime objects that don't tree-shake cleanly in ESM. **[REVIEW]**

### Cross-package types

- Prisma model types (`Parent`, `Child`, Prisma namespace) are imported from `@kidlearn/db`. Never redeclare Prisma types in application code. **[REVIEW]**
- Activity, quiz and explainer-card JSON payload types live in `packages/types` (`src/activity/`, `src/quiz/`, and `src/lesson/` from spec 44; HTTP contracts in `src/api/`, shared vocabulary in `src/domain/`). One definition is consumed by the frontend renderer, the backend validator, and the AI generation prompts. **[REVIEW]**
- Prefer `undefined` over `null` in application code. Use `null` only where a database column or external API mandates it. **[REVIEW]**

---

## 3. Module & Import Rules

### Import order

Import order is auto-organised by Biome's `organizeImports` on every `pnpm format` run. Never manually sort imports. **[BIOME]**

### Cross-package imports

- Always import from the package name, never via a relative path that crosses a package boundary. **[REVIEW]**

  ```ts
  // Correct
  import { prisma } from "@kidlearn/db";

  // Wrong — never do this
  import { prisma } from "../../packages/db/src/index";
  ```

- `packages/*` must never import from `apps/*`. Dependency arrows flow one way: `apps` → `packages`. **[REVIEW]**

### Intra-app imports

- Inside `apps/web`, use the `@/*` path alias for all intra-app imports. Never use `../../../` chains. **[REVIEW]**
- Inside a package, use relative imports.

### Circular dependencies

- No circular dependencies between packages. If package A needs something from package B and B needs something from A, the shared piece belongs in a third package (`packages/types` is the usual home). **[REVIEW]**

### Barrel files

- Barrel files (`index.ts` that re-exports everything) are permitted **only** at the public entry point of a package (`src/index.ts`). Deep internal barrel files obscure the dependency graph, slow TypeScript's module resolution, and make tree-shaking unreliable. Do not create them. **[REVIEW]**
- This applies inside `apps/web` too: `features/*` and `shared/*` have no `index.ts`, so imports name the file — `@/features/quiz/QuizEngine`, not `@/features/quiz`. **[REVIEW]**

### Side-effect imports

Side-effect-only imports (CSS files, polyfills) go at the top of the file before named imports. Add an inline comment if the side effect is non-obvious:

```ts
import "@kidlearn/ui/styles/tokens.css"; // design token contract
import { Button } from "@kidlearn/ui";
```

---

## 4. Naming Conventions

### Files and directories

| Thing | Convention | Example |
|---|---|---|
| React component files | PascalCase | `LessonCard.tsx` |
| All other source files | kebab-case | `lesson-service.ts` |
| Directories | kebab-case | `game-widgets/`, `kid/` |
| Next.js reserved files | lowercase per framework | `page.tsx`, `layout.tsx` |
| Test files | same name as file under test + `.test` | `children.routes.test.ts` |

### Identifiers

| Thing | Convention | Example |
|---|---|---|
| React components | PascalCase | `LessonCard`, `RewardCeremony` |
| Functions and variables | camelCase | `fetchLessonById`, `childProfile` |
| True constants (never change at runtime) | SCREAMING_SNAKE_CASE | `MAX_CHILDREN_PER_PARENT` |
| TypeScript types and interfaces | PascalCase — no `I` prefix, no `Type` suffix | `LessonPayload`, `ActivityKind` |
| Zod schemas | PascalCase + `Schema` suffix | `ActivityDefinitionSchema`, `McqQuestionSchema` |
| `cva` variant objects | camelCase + `Variants` suffix | `buttonVariants` |
| React hooks | `use` prefix | `useHeartbeat`, `useChildProfile` |
| Context objects | noun + `Context` | `ChildProfileContext` |
| Event handler props | `on` + noun + verb | `onLessonComplete` |
| Event handler implementations | `handle` + noun + verb | `handleLessonComplete` |
| Express route files | plural noun + `.routes` | `lessons.routes.ts`, `children.routes.ts` |
| Server service files | domain noun + `.service` | `dashboard.service.ts`, `reward.service.ts` |
| Server request-schema files | domain noun + `.schema` | `children.schema.ts` |
| Module-owned middleware | behaviour + `.middleware` | `load-owned-child.middleware.ts` |

### Additional rules

- **No unexplained abbreviations.** `id`, `url`, `api`, `db` are universally understood and permitted. `qty`, `usr`, `btn`, `cfg` are not. **[REVIEW]**
- **Zod schemas are PascalCase** so each schema reads as a pair with the type inferred from it — `McqQuestionSchema` declares `McqQuestion`. A camelCase schema next to a PascalCase type makes the pairing hard to scan, and a Zod schema is a type declaration in practice. **[REVIEW]**
- **Boolean variables and props use an `is`, `has`, or `can` prefix.** `isPublished`, `hasChildren`, `canRetry`. A prop named `published` is ambiguous; `isPublished` is not. **[REVIEW]**

  #### Recorded exception — verb-phrase option booleans

  **Status: active as of 2026-08-24 (file 32).** A name that opens with an
  imperative verb — `includeArchived`, `showDrafts`, `skipCache`, `forceRefresh` —
  states the action a caller is requesting, not a predicate about a thing. The
  ambiguity this rule exists to remove is not present: `published` could be a
  status, a date or a flag, whereas `includeArchived` can only be an instruction.
  Prefixing it produces `isArchivedIncluded`, which reads worse and, where the
  name is an HTTP query parameter, worsens the API surface too.

  Bounded to names whose first word is a verb. An adjective or past participle
  (`published`, `enabled`, `attempted`) is still covered by the rule and still
  takes a prefix.
- **Route group directories** follow Next.js App Router convention: parentheses notation, lowercase — `(student)`, `(parent)`, `(admin)`. **[REVIEW]**

---

## 5. Testing Standards — Shared Rules

> **Tooling:** Vitest runs in every workspace that has code to test — `apps/web`, `apps/server`, and `packages/{ui,types,db,i18n,tokens}`, each with its own `vitest.config.*`. `apps/web` and `packages/ui` use React Testing Library for components. `pnpm test` (`turbo run test`) runs them all and needs no database; `apps/server/vitest.db.config.ts` runs the real-database suites separately (see the harness below).
>
> Layer-specific "what to test" guidance lives in [`frontend.md §5`](./frontend.md#5-frontend-testing) and [`backend.md §6`](./backend.md#6-backend-testing).

### File co-location

Test files live next to the file under test:

```
src/
├── modules/children/
│   ├── dashboard.service.ts
│   └── dashboard.service.test.ts  # ← co-located
├── primitives/
│   ├── button.tsx
│   └── button.test.tsx            # ← co-located
```

No separate `__tests__` directories. **[REVIEW]**

### No mocking `@kidlearn/db`

This is the target, and it is not yet where the codebase is: 35 `apps/server` test files still `vi.mock` the Prisma client (count as of 2026-10-26 — `grep -rlE "vi\.mock\([\"'][^\"']*(prisma|@kidlearn/db)" apps/server/src | wc -l`). They are covered by the recorded exception below. New work follows the rule.

Service tests and route integration tests run against a real test database. Do not mock Prisma. The lesson from [`project-requirement-details.md §12`](../project-requirement-details.md#12-assumptions--resolved-conflicts) (assumption 8) applies: mock/real divergence masks broken migrations. The only permitted mocks are external network boundaries — AI generation APIs, text-to-speech APIs, media hosting APIs. **[REVIEW]**

#### The test-database harness

**Landed 2026-10-05.** A suite named `*.db.test.ts` runs
against Postgres: `pnpm --filter server test:db` (CI runs it with a `postgres:16-alpine`
service; locally, `docker compose up -d postgres` — published on port 5433 — then
`test:db:local`, which points at it). `vitest.db.config.ts` applies the
committed migrations with `prisma migrate deploy` once per run, truncates every table before
each test, and runs files one at a time. It refuses any database whose name does not end in
`_test`, so `TEST_DATABASE_URL` cannot be pointed at a real one by mistake. Build rows with
`src/shared/testing/factories.ts`. `pnpm test` excludes these files and still needs no
database.

**A new suite that touches the database is a `.db.test.ts`.** The suites that stubbed
`config/prisma.js` before the harness existed stay stubbed until they are next substantially
changed; they cover routing, validation and response contracts, which a stub tests honestly.
What a stub cannot prove — rows a status gate lets back, cascades, transaction isolation,
unique constraints — lives in a `.db.test.ts` beside the stubbed suite — the first five were `content.service`,
`story.service`, `child-profile.service`, `account-deletion.service` and `reward.service`;
`find apps/server/src -name '*.db.test.ts'` lists them all. A
change to one of those guarantees adds its proof there, not to the stub.

#### Recorded exception — the stubbed suites still standing

**Status: narrowed 2026-10-05.** From 2026-08-05 until the harness landed, every `apps/server`
suite stubbed `config/prisma.js`; that was this section's exception, and its exit condition —
port the suites whose guarantees a stub cannot express — is met by the five `.db.test.ts`
files above. What remains is the stubbed suites themselves, kept rather than rewritten. Test
comments cite the "stub exception" rules below by number; they still bind every stubbed suite.

A stubbed suite is bounded by four rules:

1. **Stub state, not answers.** The stub models the store — `children.test.ts` keeps an in-memory array; `parent.test.ts` applies Prisma's `{ increment: n }` to a row it carries across writes. A chain of one-shot `mockResolvedValue`s asserts nothing about behaviour and is not permitted.
2. **Assert the query, not just the result.** A stubbed suite cannot show that a draft row stayed in the database, so it asserts the `where` clause that keeps it there. This is how the content-safety guard is testable at all before the harness exists — see `content.test.ts`.
3. **`where` clauses are not the whole guard.** Relations loaded with `include` carry their own `status`, and no `where`-clause assertion can see them. Gate them explicitly and assert on the response body — see the `related rows carry their own status gate` block in `content.test.ts`.
4. **Name what the stub cannot prove.** Anything resting on the database's own behaviour — `ON DELETE CASCADE`, transaction isolation, unique constraints — gets an assertion against the declaration it rests on (`children.test.ts` reads `schema.prisma` for the cascades and asserts the isolation level passed to `$transaction`) plus a comment saying a real test replaces it later.

**What this exception costs, so the cost is on the record:** two defects shipped through it in files 10–12 — a content-safety leak through `include`d relations, invisible to `where`-clause assertions, and a lost-update on the PIN counter that a fixed-row stub could not express. Rules 1, 3 and 4 above are the direct response. Rule 2 is not a substitute for the real thing; it is what is possible in the meantime.

**Exit condition:** the last stubbed suite is ported or deleted. No new stubbed suite is written in the meantime.

### AI evaluations (specs 45, 47)

Model output cannot be unit-tested into correctness, so AI generation has a second kind of test beside Vitest: an **eval harness** (FR-AI-13), run with `pnpm --filter server ai:eval`, that sends a versioned golden set of briefs per class and subject through each configured provider and prompt version and scores schema-pass rate, AI review-report scores, cost and latency. Not built yet — spec 47 delivers it.

- **It is split by determinism.** The parts that need live keys run on demand and are never in CI (CI holds no secrets). The deterministic parts — schema adaptation per provider, report scoring and the markdown writer, run against recorded provider responses as fixtures — are ordinary Vitest suites inside `pnpm test`. **[CI]** for the fixtures, **[REVIEW]** for the live run.
- **A change to a prompt, the routing table or a provider adapter ships with a fresh eval run** and its markdown report committed in the same pull request, so a reviewer sees the scores move (`backend.md §4`). **[REVIEW]**
- **Provider SDKs are an external network boundary**, so the "no mocking" rule above does not stop a suite stubbing them — a fixture is a recorded real response, not an invented one. **[REVIEW]**

### No snapshot tests

Snapshot tests couple tests to markup structure rather than behaviour. They create false confidence and rot silently when markup changes for valid reasons. Use explicit assertions on rendered output instead. **[REVIEW]**

### Test naming

Test descriptions describe observable behaviour, not implementation:

```ts
// Correct
it("returns 404 when the lesson does not exist")
it("excludes draft lessons from student responses")
it("applies the kid size class when size='kid'")

// Wrong
it("test lesson endpoint")
it("dashboard.service getDashboardSummary")
it("button renders")
```

### CI gate

`pnpm test` sits alongside `pnpm lint`, `pnpm build` and `pnpm typecheck` in the CI job — `.github/workflows/ci.yml`, job `gates` (see §6 for what `[CI]` currently enforces). A PR that reduces test coverage on a service layer or disables a content-safety test does not merge. **[CI]**

Coverage is **reported, never gated**. CI runs `pnpm test:coverage` and publishes a per-package table in the run summary plus an HTML artifact, and no `vitest.config` declares a `thresholds` key. That omission is deliberate: a percentage target over this many hand-written behavioural tests rewards padding the number rather than testing the behaviour. The report exists so that deleting a content-safety test moves a figure someone can see on the PR — not so that a bot can approve a ratio.

---

## 6. Enforcement Matrix

### Automatic — Biome `[BIOME]`

Biome runs on `pnpm lint` (read-only) and `pnpm format` (auto-fix). These violations block CI:

Configured in the root `biome.json`:

- Import order and organisation (`assist.actions.source.organizeImports`)
- Formatting: 2-space indent, double quotes, Biome's default 80-column line width
- The `recommended` lint preset: unused variables, no explicit `any`, unreachable code, and the rest of that preset
- CSS parsing with Tailwind directive awareness (`css.parser.tailwindDirectives`)
- Markdown is neither formatted nor linted

`pnpm lint` also runs `prisma format --check` on the schema (`pnpm --filter @kidlearn/db schema:check`), so an unformatted `schema.prisma` fails the same gate.

### Automatic — TypeScript `[TS]`

Checked by `pnpm typecheck` (blocks CI):

- All `strict` mode flags
- `noImplicitReturns`
- Type mismatches, missing exports, incorrect generic usage

### Automatic — CI `[CI]`

`.github/workflows/ci.yml`, job `gates`, runs on every pull request and on every push to either long-lived branch (`main`, `dev`):

In order:

1. `pnpm lint` — Biome clean and the Prisma schema formatted
2. `pnpm build` succeeds across all packages
3. `pnpm typecheck` passes across all packages
4. `pnpm test:coverage` — every Vitest suite passes, including the content-safety guard tests
5. `pnpm --filter server test:db` — the `*.db.test.ts` suites against a `postgres:16-alpine` service container
6. The web escape-hatch image and the server `runner` and `migrate` images build (`docker build`, never pushed)

`pnpm verify` runs steps 1–5 locally in the same order.

The repository ruleset "Protect Main Branch" (17802318) covers `main` and `dev`. On both it forbids deletion and force-pushes, requires changes to arrive as a pull request (no approval count — a solo maintainer approving their own PR is theatre), and requires `gates` to pass. It is not strict: a PR need not be rebased onto the branch tip before merging.

One caveat, stated rather than glossed: **the ruleset keeps the repository-admin bypass**, which is the account doing the work. `[CI]` therefore means *blocks merge unless someone deliberately overrides it* — a speed bump, not a wall. A solo maintainer locked out of their own `main` mid-incident is the worse failure. That is still categorically stronger than `[REVIEW]`, where nothing has to be overridden because nothing is checked. The same bypass is what lets an admin push straight to `dev`; use it for the rare docs-only fix, not as the default.

### Human review gate `[REVIEW]`

A reviewer is responsible for catching these. **They are mandatory — not optional.** "Automation doesn't catch it" does not mean "it's acceptable to violate it."

| Rule | Layer | Why automation can't catch it |
|---|---|---|
| Semantic tokens only — no raw hex, brand hues, or Tailwind color literals in component code | frontend | CSS string values are not type-checked |
| All user-facing strings via `i18next` — no hard-coded text | frontend | No static analysis for JSX string literals |
| `'use client'` boundary placed as low as possible | frontend | Architectural judgment |
| Component placed where [`frontend.md §1`](./frontend.md#1-packagesui-component-architecture) puts it — `packages/ui/src/primitives/` only when two surfaces render it and it depends on nothing app-owned | frontend | Requires understanding of surface assumptions |
| Design rules: touch targets, motion, accessibility — see [`design.md`](../design.md) §7, §5, §11 | frontend | Visual and accessibility review |
| Service layer holds business logic; route handlers are thin | backend | Structural, not syntactic |
| Zod validation present on every route that accepts user input | backend | Requires reading the full route |
| `status: "published"` filter on every student-facing Prisma query | backend | Query logic, not type error |
| `@kidlearn/db` singleton used — no `new PrismaClient()` in `apps/server` | backend | Import source alone is ambiguous |
| No cross-package dependency in wrong direction (`packages` never import `apps`) | general | Turborepo does not enforce direction statically |
| No barrel files inside packages beyond `src/index.ts` | general | Not yet a linter rule |
| No `enum` — `as const` only | general | Biome's `noEnum` rule is not enabled by default |
| `as` casts have an explanatory comment | general | Comment presence is not enforced |

---

## 7. GitHub Flow

### The rule

Every change reaches `dev` through a pull request from a feature branch. Work comes in two kinds, and only the first needs an implementation file:

- **Spec-driven work.** An implementation file in `document/implementation/` maps to exactly one feature branch, named after the file without the `.md` extension:

  ```
  document/implementation/39-ci-pipeline-and-branch-protection.md
  → branch: 39-ci-pipeline-and-branch-protection
  ```

- **Ad-hoc work** — a fix, a docs change, a small feature or an improvement that no implementation file describes. It needs no implementation file and no tracker row. The branch is named for what it does in kebab-case (`admin-curriculum-guide`), never with an `NN-` prefix: those belong to implementation files. The PR description carries what a spec would have — what changed and why.

### Starting work on an implementation file

Use the `/start-implementation <filename-without-extension>` skill. It will:

1. Verify the current branch is `dev` and that `dev` is clean.
2. Create the feature branch from `dev`: `git checkout -b <filename>`.
3. Read the implementation file, load the standards documents relevant to the layers it touches, and begin the work described in it.
4. **Stop before committing.** Leave all changes unstaged (or staged but not committed) for the engineer to review manually.

Spec-driven work starts on its feature branch, and its branch name matches the implementation filename exactly. Ad-hoc work may begin in a `dev` working tree; it moves to its own branch before the first commit (`git checkout -b <name>` carries the uncommitted changes across). Nothing is committed directly to `dev` or `main` — the ruleset refuses the push anyway.

**`dev` is the integration branch; `main` is the release branch.** Feature branches are cut from
`dev` and merge back into `dev`. `main` accepts pull requests only from `dev` — by convention
today; the `promotion-guard` check that will enforce it is planned in
[file 38a](../implementation/38a-github-actions-continuous-deployment.md), not built. See [`project-requirement-details.md §9`](../project-requirement-details.md#9-deployment-strategy-vercel-frontend--single-aws-box). Changed 2026-09-06; before that, feature
branches used `main` as their base, which is why older implementation files say so.

### Committing

The engineer reviews the changes, then commits manually. Claude does not commit implementation work. This is intentional: a human must own every commit on a feature branch.

### Opening a pull request

Use the `/pr` skill after implementation is complete. It runs the four gates, commits, pushes, and opens the pull request **against `dev`** with a structured description. It refuses to claim a gate it did not run.

However the PR is opened — `/pr`, another skill, or a hand-written `gh pr create` — its base is `dev`, passed explicitly as `--base dev` rather than left to the repository default (which has been `dev` since 2026-11-16). The only PR into `main` is a `dev` → `main` release PR. `.claude/hooks/pr-base-guard.sh` refuses any other `gh pr create` from a Claude Code session.

`/code-review <branch>` diffs against the same base, so what is reviewed is what the PR proposes.

Then watch the pipeline: `gh pr checks` (or `gh run watch`). A PR is not ready for review until `gates` is green.

### Branch lifecycle

| Stage | State |
|---|---|
| Work in progress | Feature branch, no commits yet (engineer reviews) |
| Ready for review | Feature branch pushed, PR opened against `dev` by `/pr`, `gates` green |
| Merged | PR squash-merged to `dev`; feature branch deleted. `dev` reaches `main` through its own release PR. |

### Progress tracking — mandatory for spec-driven work

`document/implementation/00-progress-tracker.md` is the single source of truth for what is done and what is not among the implementation files. Ad-hoc work has no row and adds none. For a branch built from an implementation file it must be kept current at every stage:

| Moment | Action |
|---|---|
| When the feature branch is created | Change the row's **Status** from `⬜ Not started` → `🟨 In progress` |
| When implementation is complete (before committing) | Change the row's **Status** from `🟨 In progress` → `✅ Done` |

Both edits to `00-progress-tracker.md` are left unstaged alongside the implementation work so the engineer reviews and commits them together. Never push a spec-driven branch without the tracker reflecting the correct status. **[REVIEW]**

### One branch per implementation file

Do not combine two implementation files into one branch, and do not fold ad-hoc work into a spec-driven branch. If work on file `07` reveals a bug in file `05`'s output, fix it in a separate branch named `05-<filename>-fix` and open a separate PR.

#### Recorded exception — a whole-codebase review pass ships as one branch

**Status: active. First used 2026-09-10 for `whole-codebase-review-remediation`, which merged as PR #52; kept as the precedent for later review passes (see the exit condition below).**

The two rules above assume a branch is *derived from* one implementation file. A review pass that reads the whole codebase at once is not: it finds defects wherever they are, and the seven it found belong to files 02, 11–12, 21–22, 23–26, 13–14 and 33. Splitting them into seven branches would mean seven PRs whose only relationship to their file numbers is where the defect happened to land — and two of the seven (`visibleLessonWhere`, the `evaluateAnswer` move) are single changes that no one file owns.

The deviation is bounded by three rules. A branch that breaks one of them is not covered:

1. **The findings are enumerated in the tracker row, one numbered entry each**, with the defect, its consequence and its fix — so the row does the work seven PR descriptions would have.
2. **It is named for what it is, not for a file number.** `NN-` prefixes belong to implementation files; taking one for unrelated work collides with the spec that number is reserved for.
3. **No new feature.** A review pass fixes what is there. Anything that adds behaviour leaves the pass and gets its own file and branch.

**What this exception costs, so the cost is on the record:** one PR carrying seven unrelated fixes cannot be reverted per-fix, and a reviewer cannot approve six of them and reject the seventh. That is the trade accepted for not fragmenting a single review into seven.

**Exit condition:** a review pass that finds code defects rather than documentation drift still needs this section; delete it if a future one is small enough to sit under a single file.

---

_General Standards v1 — kidlearn. Update this document first; update the code second. If a pattern in the codebase contradicts this document, the document wins unless a deliberate decision is recorded here._
