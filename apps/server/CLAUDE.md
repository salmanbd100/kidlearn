# apps/server

Express 5 + TypeScript (ESM) REST API on port 4000. The root `CLAUDE.md` covers the architecture; this file is what to
know before editing here. The full rules are in `document/standards/backend.md` and `document/standards/general.md`.

## Commands

```bash
pnpm --filter server dev             # tsx watch → http://localhost:4000, API reference at /docs
pnpm --filter server test            # stubbed suites, no database
pnpm --filter server test:db:local   # *.db.test.ts against the Docker Postgres on 5433
pnpm --filter server typecheck       # build packages/db and packages/types first (pnpm build)
```

One file: `pnpm --filter server exec vitest run src/modules/admin/content/content.routes.test.ts`.

## Layout

- `src/modules/<domain>/` owns everything for one domain: `.routes`, `.schema`, `.service`, `.middleware` and their
  tests. `modules/admin/` has a directory per CMS surface.
- `src/shared/` never imports a module. `src/config/` holds the singletons; import `prisma` from `config/prisma.js`.
- Relative imports end in `.js`.

## Rules that are easy to break

- **Routes are thin.** Validate with Zod, call a service, wrap the result as `{ data }`. Services never see Express types
  and throw `ApiError`; only the error handler writes an error response.
- **Student queries filter to `published`.** Use the helpers in `shared/utils/published-for-child.ts`, relations
  included, and add a test.
- **`status` has one door.** Content is `draft` or `published`, and only `POST …/:id/transition` changes it. Create and
  edit bodies are `.strict()` with no `status` key, and a published row refuses an edit.
- **Deleting content is permanent** and takes children's progress on it. It goes through
  `modules/admin/content-delete/`. A new relation to a content model must be handled there, because `LessonProgress` and
  `QuizResponse` use `onDelete: Restrict`.
- **Read-then-write runs in a Serializable transaction** inside `withSerializationRetry`.
- **Rewards, streaks and completion are computed here**, never taken from the client.
- **No raw SQL**, and no AI provider SDK, key or endpoint.

## Adding or changing an endpoint

1. Request schema in the module's `.schema.ts`; response schema in `packages/types/src/api/`.
2. Register it in `src/openapi/paths/` with a unique `operationId`, or `coverage.test.ts` fails.
3. Pass every successful response in a route test through `assertContract`.

## Testing

Anything a Prisma stub cannot prove (cascades, unique constraints, relation filters, races) goes in a `*.db.test.ts`,
built with the factories in `src/shared/testing/`.
