# Folder structure

Monorepo, TypeScript end to end. pnpm workspaces + Turborepo. One deployable API to start, one worker, one web app; the add-ins and public API come later without changing the layout.

---

## Top level

```
legal-ai/
├── apps/                  # deployable applications
├── packages/              # shared libraries, one per domain module
├── infra/                 # terraform, docker, deploy config
├── evals/                 # golden sets and eval runners (CI-blocking)
├── docs/                  # ADRs, runbooks, API reference
├── scripts/               # one-off and dev utilities
├── .github/workflows/     # CI: lint, test, eval, deploy
├── turbo.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── README.md
```

Rule: `apps/*` may import from `packages/*`. `packages/*` may never import from `apps/*`. A package may only import another package's public entrypoint (`src/index.ts`), never its internals.

---

## apps/

```
apps/
├── web/                          # Next.js app router — the product UI
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── callback/route.ts
│   │   ├── (app)/
│   │   │   ├── layout.tsx        # sidebar shell, auth guard
│   │   │   ├── assistant/page.tsx
│   │   │   ├── threads/
│   │   │   │   ├── page.tsx              # history list
│   │   │   │   └── [threadId]/page.tsx   # chat
│   │   │   ├── vault/
│   │   │   │   ├── page.tsx
│   │   │   │   └── matters/[matterId]/page.tsx
│   │   │   ├── workflows/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [workflowId]/page.tsx
│   │   │   ├── agents/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── new/page.tsx
│   │   │   │   └── [agentId]/
│   │   │   │       ├── page.tsx          # overview
│   │   │   │       └── edit/page.tsx     # builder
│   │   │   ├── tables/[tableId]/page.tsx # review table
│   │   │   ├── library/page.tsx
│   │   │   ├── guidance/page.tsx
│   │   │   └── admin/
│   │   │       ├── users/page.tsx
│   │   │       ├── groups/page.tsx
│   │   │       ├── connectors/page.tsx
│   │   │       └── audit/page.tsx
│   │   └── api/                  # only BFF routes (session, upload proxy)
│   ├── components/
│   │   ├── shell/                # sidebar, page header, nav
│   │   ├── chat/                 # thread, message, composer, citation chip
│   │   ├── vault/                # document table, uploader, matter card
│   │   ├── editor/               # document model renderer, tracked changes
│   │   ├── tables/               # review table grid
│   │   ├── agents/               # card, builder form, run trace
│   │   └── common/               # button, input, pill, empty state, table
│   ├── lib/
│   │   ├── api-client.ts         # typed client generated from OpenAPI
│   │   ├── sse.ts                # streaming reader
│   │   └── permissions.ts        # UI-level "can I see this" helpers
│   ├── styles/
│   │   ├── tokens.css            # design tokens from the brief §7
│   │   └── globals.css
│   └── tests/                    # playwright e2e
│
├── api/                          # Fastify — the only public entrypoint
│   ├── src/
│   │   ├── server.ts
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── matters.routes.ts
│   │   │   ├── documents.routes.ts
│   │   │   ├── threads.routes.ts
│   │   │   ├── workflows.routes.ts
│   │   │   ├── agents.routes.ts
│   │   │   ├── tables.routes.ts
│   │   │   └── admin.routes.ts
│   │   ├── middleware/
│   │   │   ├── session.ts        # resolve user + workspace + region
│   │   │   ├── policy.ts         # coarse entitlement gate
│   │   │   ├── trace.ts          # trace id on every request
│   │   │   └── rate-limit.ts
│   │   └── openapi.ts
│   └── tests/
│
├── worker/                       # background jobs — same image, different entry
│   ├── src/
│   │   ├── main.ts
│   │   ├── handlers/
│   │   │   ├── ingest-document.ts
│   │   │   ├── embed-chunks.ts
│   │   │   ├── run-workflow.ts
│   │   │   ├── run-agent.ts
│   │   │   ├── execute-tool.ts
│   │   │   └── export-table.ts
│   │   └── queues.ts
│   └── tests/
│
├── addin-word/                   # Office.js task pane (v1.5)
│   └── src/ { taskpane, commands, manifest.xml }
│
└── addin-outlook/                # (v2)
```

---

## packages/

One package per domain module from the brief. Each has the same internal shape:

```
packages/<name>/
├── src/
│   ├── index.ts          # the ONLY public surface
│   ├── <domain>/         # implementation, split by concern
│   ├── types.ts
│   └── errors.ts
├── tests/
├── package.json
└── tsconfig.json
```

```
packages/
├── db/                       # schema, migrations, typed client
│   ├── src/
│   │   ├── schema/           # one file per table group
│   │   │   ├── workspace.ts
│   │   │   ├── identity.ts   # user, group, group_member
│   │   │   ├── matter.ts     # matter, matter_acl
│   │   │   ├── document.ts   # document, document_version, chunk
│   │   │   ├── thread.ts     # thread, message
│   │   │   ├── run.ts        # workflow, run, run_step, approval
│   │   │   ├── agent.ts
│   │   │   └── audit.ts
│   │   ├── client.ts
│   │   └── rls.ts            # row-level security policies
│   ├── migrations/           # numbered, reversible
│   └── seeds/                # dev fixtures
│
├── permissions/              # the most important package in the repo
│   ├── src/
│   │   ├── can.ts            # can(user, action, resource)
│   │   ├── filter.ts         # filter(user, resourceIds) -> permitted set
│   │   ├── walls.ts          # ethical walls
│   │   ├── groups.ts
│   │   └── cache.ts          # short TTL, invalidated on ACL change
│   └── tests/
│       ├── can.test.ts
│       ├── filter.test.ts
│       └── leaks.test.ts     # counts, errors, timing
│
├── retrieval/
│   ├── src/
│   │   ├── chunker.ts        # structure-aware, page-preserving
│   │   ├── embed.ts
│   │   ├── search.ts         # hybrid: keyword + vector
│   │   ├── rerank.ts
│   │   ├── anchors.ts        # passage -> document/version/page
│   │   └── verify.ts         # citation support check
│   └── tests/
│
├── models/                   # model gateway
│   ├── src/
│   │   ├── gateway.ts        # complete() / stream()
│   │   ├── providers/        # openai.ts, anthropic.ts, azure.ts
│   │   ├── routing.ts        # task -> model, fallback chain
│   │   ├── budget.ts         # token accounting per workspace
│   │   └── prompts/          # versioned prompt templates
│   └── tests/
│
├── tools/                    # tool runtime + MCP client
│   ├── src/
│   │   ├── runtime.ts        # call(tool, args, user)
│   │   ├── mcp/              # client, transport, scope mapping
│   │   ├── connectors/       # imanage.ts, netdocuments.ts, sharepoint.ts, drive.ts, box.ts
│   │   ├── oauth.ts          # per-user token storage + refresh
│   │   └── approvals.ts      # confirmation gate for writes
│   └── tests/
│
├── runner/                   # shared state machine for workflows + agents
│   ├── src/
│   │   ├── machine.ts        # steps, retries, checkpoints, resume
│   │   ├── registry.ts       # step types
│   │   └── context.ts        # run-scoped services (user, permissions)
│   └── tests/
│
├── audit/
│   ├── src/
│   │   ├── write.ts          # synchronous, append-only
│   │   ├── query.ts
│   │   └── events.ts         # typed event catalogue
│   └── tests/
│
├── jobs/                     # queue abstraction over BullMQ
│   └── src/ { enqueue.ts, worker.ts, idempotency.ts }
│
├── storage/                  # object store adapter, signed URLs
├── identity/                 # SSO, SCIM, session, token exchange
├── ingestion/                # file -> text -> chunks (uses retrieval)
├── drafting/                 # document model, tracked changes, docx export
├── shared/                   # types, Result, errors, logger, config
├── ui/                       # design system: tokens, primitives, icons
└── testing/                  # fixtures, factories, test harness
```

---

## infra/

```
infra/
├── terraform/
│   ├── modules/
│   │   ├── network/
│   │   ├── postgres/
│   │   ├── object-store/
│   │   ├── vector-index/
│   │   ├── queue/
│   │   └── app-service/
│   └── envs/
│       ├── dev/
│       ├── staging/
│       └── prod/
├── docker/
│   ├── Dockerfile.api
│   ├── Dockerfile.worker
│   └── docker-compose.dev.yml
└── k8s/                      # only if you outgrow managed containers
```

---

## evals/

```
evals/
├── golden/
│   ├── litigation/
│   │   ├── questions.jsonl   # question, expected answer, source passages
│   │   └── corpus/           # fixture documents
│   ├── contracts/
│   ├── ma/
│   └── unanswerable.jsonl    # refusal correctness set
├── runners/
│   ├── answer-quality.ts
│   ├── citation-accuracy.ts
│   ├── refusal.ts
│   └── latency.ts
└── reports/                  # gitignored, published by CI
```

---

## docs/

```
docs/
├── adr/                      # architecture decision records
│   ├── 0001-modular-monolith.md
│   ├── 0002-permissions-before-retrieval.md
│   ├── 0003-postgres-is-source-of-truth.md
│   └── 0004-shared-runner.md
├── api/                      # generated OpenAPI reference
├── runbooks/
│   ├── ingest-failure.md
│   ├── model-outage.md
│   └── permission-incident.md
├── security/
│   ├── threat-model.md
│   └── data-flow.md
└── design/
    └── tokens.md
```

---

## Conventions

**Naming** — folders `kebab-case`; files `kebab-case.ts`; React components `PascalCase.tsx`; DB tables `snake_case` plural; types `PascalCase`; events `domain.verb` (`document.ingested`).

**Boundaries** — a package exposes one `index.ts`. If you need something from another package's internals, that's a signal the API is wrong — fix the API, don't reach in.

**Migrations** — numbered, reversible, never edited after merge. One migration per PR.

**Tests** — colocated in `tests/` per package. Permissions, retrieval and audit require tests on every PR; UI tests are per milestone.

**Env** — one `.env.example` per app; no secrets in the repo; config parsed and validated at boot in `packages/shared/config.ts`.

**Dead code** — delete it. No `_old`, `_v2`, or commented-out blocks.
