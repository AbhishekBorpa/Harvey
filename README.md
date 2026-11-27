# Harvey AI

A workspace for a law firm: ask questions over the firm's documents with page-level
citations, produce work product, and delegate repeatable work to agents — all inside
the caller's permissions.

`AGENTS.md` is the source of truth for the product brief, architecture rules, UI
parity rules and milestone plan. This README covers running the repo.

## Layout

```
apps/
  web/      Next.js 15 App Router — the firm workspace
  api/      Fastify API
  worker/   background jobs (entrypoint stub)
  admin/    owner console (separate app, port 3002)
packages/
  db/           Drizzle schema + migrations + seed
  permissions/  permitted-set resolution (can / filter)
  audit/        append-only audit writer
  identity/     stub session layer
  shared/       env config, logger, errors
  ui/           design tokens + primitives
  testing/      test-database helpers
infra/docker/   Postgres 16 + pgvector, Redis, MinIO
```

Hard boundary: `apps/*` may import from `packages/*`; packages never import from apps.

## Quick start

Requires Node 22+, pnpm 12, Docker.

```bash
cp .env.example .env          # then edit NEXTAUTH_SECRET
docker compose -f infra/docker/docker-compose.dev.yml up -d postgres redis

pnpm install
pnpm db:migrate               # drizzle migrations
pnpm db:seed                  # workspace + demo@firm.com + Delta Supply

pnpm --filter @harvey/api dev # http://localhost:3001
pnpm --filter @harvey/web dev # http://localhost:3000
```

The compose file publishes Postgres on **5433** (a local PostgreSQL may already own
5432). `DATABASE_URL` in `.env` matches. MinIO is in the compose file but is not
needed until uploads land.

Log in at `/login` with `demo@firm.com` (stub IdP). The seeded user has `manage`
on the Delta Supply matter.

## Tests

```bash
pnpm typecheck   # tsc --noEmit in every workspace
pnpm test        # vitest across packages
```

Tests use a separate `harvey_test` database, created and migrated on first run.
Override with `TEST_DATABASE_URL` / `TEST_ADMIN_DATABASE_URL` if your Postgres is
elsewhere. The current suite covers:

- permissions: positive and negative ACL resolution for matters, documents, groups
  and cross-workspace access, plus fail-closed behaviour
- audit: rows are inserted with the trace id; a missing db throws instead of
  dropping the event
- API: login → list → create → list, unauthenticated rejection, and negative
  permission paths (empty list, 404 on another user's matter)
- API negative-test matrix: the full view/edit/manage ACL matrix across matter,
  document, thread, review-table, draft and export routes; group-based access;
  cross-workspace isolation; ethical walls; counts/lists and error bodies never
  leak restricted resources; export download rechecks current permissions
- retrieval: permission resolution short-circuits before any query; restricted
  document ids never enter the SQL `IN` clause

## What works today

- Stub IdP login (`POST /auth/session`), httpOnly session cookie, JIT user
  provisioning, `GET /auth/me`
- Workspace-scoped matters: list, create, read, patch; creator gets `manage` ACL
- Permissions resolve before retrieval: `filter()` computes the permitted matter or
  document set from `matter_acl` (direct user + group membership), `can()` checks a
  single resource; both fail closed
- Audit rows written synchronously in the same transaction as matter creation
- Vault lists real matters (loading / empty / error states); sidebar matter list is
  data-driven
- Document vault pipeline: multipart upload, text extraction (PDF/DOCX/text),
  page-aware chunking, embeddings, and background ingestion via Redis/BullMQ
- Assistant: permission-scoped hybrid retrieval with reranking, streamed answers,
  versioned citations, and a grouped Sources panel
- Admin screens backed by live data: users, groups, connectors, audit, models
  (from the seeded catalog), and a Command Center overview with real workspace
  counts; group creation and user invites are audited
- Workflows and agents execute through durable runs with approval gates (approve
  and reject), BullMQ retries with backoff, per-step traces, and lifecycle audit
  events; agents support schedule/event triggers
- 87 tests across permissions, audit, retrieval, runner and the API

## Not implemented yet

- Production-durable document/exports storage: local `UPLOAD_DIR` works for dev;
  the `@harvey/storage` S3 backend is wired but needs `S3_*` env vars and a bucket
- Real model provider: the gateway uses a stub unless `ANTHROPIC_API_KEY` or
  `OPENAI_API_KEY` is set
- Persisted sessions (current stub sessions are DB-backed but simple)
- Trigger dispatcher (cron evaluation) and durable, cross-restart job scheduling
  are not wired to a scheduler loop yet; triggers can be created and audited
- Owner console WebAuthn and OIDC/SCIM production configuration (see PRODUCTION.md)
- Durable shared storage needed before running multiple API instances
- Documents, threads and other screens still render fixture data
- Lint/CI beyond typecheck + tests; no Playwright yet
