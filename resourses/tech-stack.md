# Tech stack

Chosen for one property above all: a small team can run it. Every choice below is boring on purpose — the interesting problems are permissions, retrieval quality and grounding, not infrastructure.

---

## Summary table

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere | One language across web, API, worker, add-ins; shared types for the domain |
| Runtime | Node 22 LTS | Native fetch, stable ESM, good streaming primitives |
| Package manager | pnpm workspaces + Turborepo | Fast, strict, cached task graph |
| Web | Next.js 15 (App Router) | Server components for the shell, streaming for chat, one deploy target |
| UI | Tailwind + Radix primitives + own design tokens | Tokens from the brief; Radix for a11y without restyling |
| API | Fastify | Fast, schema-first, first-class SSE and plugin isolation |
| Validation | Zod | One schema for request, response and env config |
| DB | Postgres 16 | RLS, JSONB, full-text search, proven |
| ORM | Drizzle | Typed SQL, migrations you can read, no runtime magic |
| Vector | pgvector | Keeps vectors next to permissions — no second system to keep in sync |
| Keyword | Postgres `tsvector` | Same database, same transaction, same permissions |
| Queue | BullMQ on Redis | Retries, delays, dead-letter, idempotency keys |
| Object store | S3-compatible (AWS S3 / R2 / MinIO) | Signed URLs, cheap, portable |
| Models | Provider-agnostic gateway; Claude + GPT class models | Never hardcode one vendor |
| Embeddings | One hosted embedding model, pinned version | Changing embedders = full re-index, so pin it |
| Auth | WorkOS or Auth0 for SSO/SCIM; own session layer | Don't build SAML yourself |
| Streaming | SSE | Simpler than WebSockets, survives proxies, one-way is enough |
| Observability | OpenTelemetry → Grafana/Langfuse | Trace one request from click to audit row |
| Testing | Vitest + Playwright | Unit fast, e2e on the milestone screens |
| CI | GitHub Actions | Lint, test, eval gate, deploy |
| Deploy | Containers on ECS/Fly/Cloud Run + managed Postgres | No Kubernetes until you must |
| IaC | Terraform | Boring, reviewable |

---

## Frontend

**Next.js 15, App Router.** Server components for the sidebar shell and any list that needs permissions resolved server-side. Client components only where interaction demands it: composer, streaming thread, editor, review-table grid.

**Tailwind with a token layer.** Define the brief's tokens as CSS variables, expose them to Tailwind. No ad-hoc hex values in components — if a colour isn't a token, it's a bug.

**Radix primitives** for dialog, popover, dropdown, tooltip, tabs. Unstyled, so the design system stays ours; keyboard and focus behaviour comes free.

**State:** TanStack Query for server state, `useState`/`useReducer` for local. No global store in v1 — if you feel you need Redux, the data flow is wrong.

**Streaming:** a small `sse.ts` reader that yields typed events (`token | citation | step | done | error`). Same reader in chat, workflows and agent traces.

**Editor:** TipTap (ProseMirror) with a custom schema for blocks and marks — this is what makes tracked changes and selection rewrites possible. Export to `.docx` server-side.

**Add-ins:** Office.js + React, sharing the same API client and tokens. Separate build target, not a separate codebase.

---

## Backend

**Fastify, one deployable.** Route plugins per domain (`threads`, `documents`, `matters`, …), each importing its domain package. Modular monolith: hard module boundaries, one process.

**Schema-first.** Zod schemas generate the OpenAPI spec; the web client is generated from it. No hand-written fetch types.

**Streaming.** SSE endpoint per thread; the response is a stream of typed events. Token streaming, citation events as they're assembled, then `done`.

**Background work** is the same image with a different entrypoint (`apps/worker`). Handlers are idempotent by job key — BullMQ gives at-least-once, you provide the exactly-once illusion.

**Why not a framework like Nest:** the value here is in module boundaries you enforce yourself; DI containers add ceremony without solving a problem this product has.

---

## Data

**Postgres 16 as the single source of truth.** Everything else — vectors, keyword index, object store keys — is derived and rebuildable.

**pgvector, not a separate vector DB.** The decisive argument: permissions. If vectors live in another system, every retrieval call becomes a cross-system join where you must re-apply ACLs and hope the two stay in sync. In Postgres, the permitted-set filter and the vector search are the same query.

At 10–50M chunks pgvector with HNSW is fine. Revisit at ~200M or when p95 vector search exceeds 100ms.

**Keyword search via `tsvector`** in the same table. Hybrid retrieval = one SQL query with both scores, then rerank in the app.

**RLS as a second line.** The permissions package is the first line; Postgres row-level security policies are the backstop against a missed `where workspace_id = …`.

**Migrations:** Drizzle-generated SQL, reviewed by hand, reversible, one per PR.

---

## AI layer

**Model gateway, not direct SDK calls.** One `complete()` / `stream()` interface. Providers are plugins. Routing by task (`extract`, `draft`, `reason`, `summarise`), fallback chain per task, per-workspace token accounting.

**Two providers minimum from day one.** Not for redundancy — for negotiating position and for the day a model is deprecated under you.

**Prompts in code, versioned.** `packages/models/prompts/<name>/<version>.ts`. Prompts are code: reviewed, tested, evaluated.

**Embeddings pinned.** One model, one dimension, recorded in the DB (`chunk.embedding_model`). A change means a background re-index, never a silent mixed index.

**Reranking:** a hosted reranker over the top 50 hybrid results, down to 8–12 passages. This single step buys more answer quality than any prompt tweak.

---

## Retrieval & grounding

- Structure-aware chunking: split on document structure, carry `page`, `ord`, `section`.
- Hybrid score = keyword + vector, then rerank, then threshold.
- Below threshold → return empty; the product says "not found in this matter".
- `verify()` runs a second cheap model call over the answer and its passages to flag unsupported sentences; the eval suite measures the same thing in CI.

---

## Auth & tenancy

**WorkOS (or Auth0) for SSO + SCIM.** SAML, OIDC and SCIM directory sync are commodities with sharp edges; buy them. Keep the session layer in-house (`packages/identity`) so the workspace/region pinning is ours.

**Session:** httpOnly cookie, short-lived access token + refresh, workspace id and region embedded. No JWTs in localStorage.

**Tenancy:** single database, `workspace_id` everywhere, RLS backstop, per-tenant object-store keys. Region pinning per workspace from creation.

---

## Observability

**OpenTelemetry** traces across API → retrieval → model → tool, one trace id that also lands in `audit_event.trace_id`. That single link is what makes "why did the model say that" answerable.

**Langfuse** (or equivalent) for prompt/response traces during development; sampled in production.

**Metrics that matter:** retrieval hit rate, time to first token p95, tool error rate, run failure rate, cost per workspace. Alerts on the brief's thresholds.

**Logs:** structured JSON, no PII in log lines, document ids only.

---

## Testing

| Type | Tool | Scope |
|---|---|---|
| Unit | Vitest | permissions, chunker, verify, prompt builders |
| Integration | Vitest + testcontainers | Postgres, pgvector, queue |
| Contract | Zod → OpenAPI | API request/response shapes |
| E2E | Playwright | the 17 screens, one happy path each |
| Evals | own runner | golden sets, citation accuracy, refusal |

Permissions tests are the only ones allowed to block a merge on their own — everything else can be fixed forward.

---

## Infra & deploy

- **Containers**, two images (api, worker), one web image.
- **Managed Postgres** with pgvector enabled, PITR on, read replica when you need analytics.
- **Redis** for queues and permission cache.
- **S3-compatible** object store, versioning on, lifecycle rules per retention policy.
- **Terraform** for everything above; no console changes.
- **Environments:** dev (docker-compose), staging (prod-shaped, small), prod.
- **No Kubernetes in v1.** ECS/Fly/Cloud Run plus managed services carries you to thousands of users.

---

## What we are deliberately not using

| Not using | Because |
|---|---|
| Separate vector DB (Pinecone/Weaviate) | Splits permissions across systems; pgvector is enough at our scale |
| GraphQL | One client, known screens; REST + typed client is less machinery |
| Microservices | A modular monolith with enforced boundaries ships faster and debugs better |
| Kubernetes | Operational cost with no benefit until multi-team scale |
| Redux / heavy state libs | TanStack Query + local state covers it |
| LangChain-style orchestration | Opaque, hard to trace, hard to eval; we own the runner |
| Fine-tuning | Retrieval + prompting gets us there; fine-tuning freezes a model we want to swap |
| A second language (Python for AI) | Two runtimes, two deploy paths, duplicated types — not worth it in v1 |

---

## Decision rule for anything new

Before adding a dependency, answer three questions in the PR: what does it replace, what happens if it disappears next year, and does it move data outside our permission boundary. If the third answer is "yes", it needs an ADR.
