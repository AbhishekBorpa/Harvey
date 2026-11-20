# Harvey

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
- 23 tests across permissions, audit and the API

## Not implemented yet

- Documents: upload, ingestion, extraction, chunking, indexing (M2)
- Assistant: threads, streaming, retrieval, citations, source panel (M3)
- Real SSO/SCIM, persisted sessions, admin screens backed by the API (M4/M5)
- Model gateway, workflows, agents, review tables, connectors, library, guidance
- Documents, threads and other screens still render fixture data
- Lint/CI beyond typecheck + tests; no Playwright yet
