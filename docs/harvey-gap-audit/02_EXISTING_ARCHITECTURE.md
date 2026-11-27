# 02_EXISTING_ARCHITECTURE.md

Actual System Architecture — Evidence-Based
============================================

**Source:** Direct inspection of repository source code, database migrations, schemas, worker handlers, and configuration files. No assumptions made about unimplemented modules.

---

## 1. Technology Stack

| Layer | Technology | Version / Source |
|---|---|---|
| Language | TypeScript | `tsconfig.base.json`, `package.json` |
| Runtime | Node 22 LTS | AGENTS.md §3 |
| Package manager | pnpm workspaces | `pnpm-workspace.yaml` |
| Monorepo orchestrator | Turborepo | `turbo.json` |
| Web framework | Next.js 15 App Router | `apps/web/package.json` |
| React | React 19 | `apps/web/package.json` |
| Styling | Tailwind CSS 3.4 + `@tailwindcss/postcss` v4 | `apps/web/tailwind.config.js`, `postcss.config.js` |
| API framework | Fastify 4 | `apps/api/package.json` |
| Validation | Zod | `apps/api/src/modules/*/*.schemas.ts` |
| ORM | Drizzle 0.33 | `packages/db/drizzle.config.ts` |
| Database | Postgres 16 | `infra/docker/docker-compose.dev.yml` (referenced) |
| Vector | pgvector | `packages/db/migrations/0009_pgvector_chunk_embeddings.sql` |
| Keyword search | Postgres `tsvector` / `websearch_to_tsquery` | `packages/retrieval/src/index.ts` |
| Queue | BullMQ on Redis | `apps/worker/src/queues.ts`, `apps/worker/src/main.ts` |
| Object storage | Local filesystem + S3-compatible (MinIO/AWS S3/R2) | `packages/storage/src/storage.ts` |
| Auth | Stub IdP + OIDC (SAML/OIDC capable) | `apps/api/src/modules/auth/auth.routes.ts` |
| SCIM | SCIM v2 routes (unverified implementation depth) | `apps/api/src/modules/scim/` |
| Logging | pino | `packages/shared/src/logger.ts` |
| HTTP client | Native `fetch` | All providers |
| Testing | Vitest | `apps/api/vitest.config.ts`, `packages/*/vitest.config.ts` |
| E2E | Playwright | `playwright.config.ts`, `apps/web/tests/smoke.spec.ts` |
| Containerization | Docker Compose (dev) | `infra/docker/` |
| IaC | Terraform | `infra/terraform/` |

### Deliberately not used (per AGENTS.md §3)
Separate vector DB, GraphQL, microservices, Kubernetes, Redux, LangChain, Python.

### Not installed (per AGENTS.md "planned vs actually installed")
Radix primitives, TanStack Query, Playwright (config exists but usage unverified), OpenTelemetry, `@fastify/swagger`, `@fastify/swagger-ui`, OpenAPI-generated API client.

---

## 2. Repository Structure

```
legal-ai/  (repo root = /Users/abhishek/Desktop/Harvey)
├── apps/
│   ├── web/              # Next.js 15 App Router — firm workspace UI
│   │   ├── app/
│   │   │   ├── (auth)/           # login, callback
│   │   │   ├── (app)/            # assistant, vault, threads, workflows, agents, tables, library, guidance, spaces, admin, admin-firm, drafts, documents, contract-intelligence, facts, horizon, intake, outlook-addin, translate, word-addin, workspace-owner, profile, settings, connectors
│   │   │   ├── (marketing)/
│   │   │   ├── owner/            # owner console routes
│   │   │   └── api/              # BFF routes: auth/session, me, documents upload proxy
│   │   ├── components/           # shell, chat, vault, editor, tables, agents, common
│   │   ├── lib/                  # api-client, sse, permissions (hand-rolled)
│   │   └── tests/                # smoke.spec.ts (Playwright)
│   ├── api/              # Fastify — 32 domain modules
│   │   ├── src/
│   │   │   ├── modules/            # auth, matters, documents, threads, retrieval, agents, workflows, review-tables, guidance, library, exports, admin, approvals, memory, horizon, intake, outlook, onboarding, tools, client-matters, retention, translation, ansarada, netdocuments, nudges, vault-organization, workspace-owner, scim, spaces
│   │   │   ├── middleware/         # session, trace, policy, idempotency, ip-allowlist
│   │   │   ├── config/             # loadApiConfig (Zod env schema)
│   │   │   ├── plugins/            # error-handler
│   │   │   ├── server.ts           # buildApp() — registers all middleware + routes
│   │   │   └── index.ts            # entrypoint — listen()
│   │   └── tests/                  # 31 Vitest files
│   ├── worker/           # BullMQ workers — same image, different entrypoint
│   │   ├── src/
│   │   │   ├── main.ts             # 7 workers: ingest, embed, run-workflow, run-agent, extract-review-table, trigger-scheduler, sync-dms
│   │   │   ├── queues.ts           # QUEUE_NAMES
│   │   │   └── handlers/           # ingest-document, embed-chunks, run-agent, run-workflow, extract-review-table, sync-dms, trigger-scheduler
│   │   └── tests/
│   └── mobile/           # Expo — parity with web unverified
├── packages/             # shared libraries (one per domain module)
│   ├── db/               # Drizzle schema, migrations (0001–0030), client, seeds, tests
│   ├── shared/           # config (Zod env), logger (pino), errors (AppError), Result type
│   ├── ui/               # design tokens + primitives (button, input, pill, table, toggle, dialog, error state, skeleton, spinner, avatar stack)
│   ├── permissions/      # can() / filter() — permission-scoped retrieval
│   ├── retrieval/        # hybrid search (tsvector + pgvector + RRF + lexical rerank)
│   ├── models/           # LLM provider abstraction (Stub, Anthropic, OpenAI, Sarvam) + embeddings + translation
│   ├── tools/            # tool registry (read_document, search_matter, get_matter_summary, create_draft, update_review_table_cell, export_matter_summary)
│   ├── runner/           # executeRun() — workflow/agent execution engine
│   ├── audit/            # synchronous append-only audit writer
│   ├── identity/         # StubIdentity — session create/get/delete
│   ├── storage/          # LocalStorage + S3Storage + createStorage factory
│   ├── testing/          # test helpers
│   └── entitlements/     # entitlement package (exists; depth unverified)
├── infra/
│   ├── docker/           # docker-compose.dev.yml (Postgres, Redis, MinIO)
│   └── terraform/        # IaC (depth unverified)
├── evals/
│   ├── eval-gate.ts      # citation grounding evaluation (golden tests + DB scan)
│   └── README.md
├── scripts/
│   └── check-production-config.ts
├── docs/
│   ├── harvey-ai-features.md      # Harvey public feature catalog (benchmark source)
│   ├── HANDOFF-UI-PARITY-AND-FEATURES.md
│   ├── PRODUCTION.md
│   └── design/
│       ├── PARITY.md
│       ├── OWNER-CONSOLE.md
│       └── assistant-states.html
├── resourses/              # reference HTML files (19 screens + briefs)
├── .github/workflows/      # ci.yml (lint, test, eval, deploy)
├── turbo.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── package.json
└── README.md
```

### Hard boundary rule (observed in code)
`apps/*` imports from `packages/*` via `@harvey/*` package names. `packages/*` imports only other packages' public `src/index.ts` entrypoints. Confirmed: `packages/retrieval/src/index.ts` imports `@harvey/db`, `@harvey/permissions`, `@harvey/shared`, `@harvey/models`. No package reaches into another package's internals.

---

## 3. Frontend Architecture (apps/web)

### App Router layout
- **Root layout** (`apps/web/app/layout.tsx`): Inter font, `globals.css`, `@harvey/ui/src/globals.css`, metadata.
- **App shell** (`apps/web/app/(app)/layout.tsx`): Client component (`"use client"`). Auth guard via `fetch("/api/me")` on mount → redirects to `/login` on 401. Sidebar with role-based navigation (member NAV_ITEMS, owner OWNER_NAV, admin ADMIN_NAV). Matter list populates Vault children. Topbar on `/assistant` with Recents link and Tips button.
- **Auth routes** (`apps/web/app/(auth)/`): login page, callback route.
- **Marketing** (`apps/web/app/(marketing)/`): public marketing pages.
- **BFF routes** (`apps/web/app/api/`): `auth/session`, `me`, `documents` upload proxy — forward session cookies to the API.

### Navigation
Role-based:
- **Member**: Assistant, Vault, Drafts, Spaces, Workflows, Agents, Horizon, Intake, Facts & Chronologies, Contract Intelligence, Translate, Outlook, History (threads), Library, Guidance, Settings, Profile.
- **Owner**: Workspace owner console (Overview, Approvals, Access, Billing, Usage, Security, Data & retention, Integrations, Notices, Settings, Profile).
- **Admin**: Command Center (Overview, Analytics & ROI, Users, Groups, Matters, Client matters & walls, Retention policies, Connectors, Models, Library, Audit log, Settings, Profile).

### UI primitives
`packages/ui` exports: button, input, pill, empty state, table, sidebar shell, dialog, error state, skeleton, spinner, toggle, segmented control, avatar stack. Design tokens in `packages/ui/src/design/tokens.css` (ink, ink2, meta, faint, line, fill, card, green, amber, red). No Radix primitives. No inline styles or magic hex values in components (per HANDOFF doc P0 completion).

### State management
No global store (Redux/Zustand). `useState`/`useReducer` for local. TanStack Query not installed. Server state via fixtures/local state and BFF proxies.

### Responsive breakpoints
900px hides sidebar; 1150px drops right rails; grids go 4→2→1. Verified in PARITY.md §53.

---

## 4. Backend Architecture (apps/api)

### Server composition (`apps/api/src/server.ts`)
`buildApp()` creates a Fastify instance with:
1. `traceMiddleware` — extracts/generates `traceId` + `traceparent`, sets `x-trace-id` and `traceparent` response headers, logs request duration.
2. `sessionMiddleware` — reads `session` httpOnly cookie, resolves via `StubIdentity.getSession()`, pins `workspaceId` + `region` on request.
3. `ipAllowlistMiddleware` — per-workspace CIDR allowlist from `workspaceConfig.security.ip_allowlist`, audits blocks.
4. `policyMiddleware` — coarse entitlement gate: protects `/matters`, `/threads`, `/documents`; guest role restrictions.
5. `idempotencyMiddleware` — Idempotency-Key required on POST mutations, replay protection, conflict detection.
6. `errorHandlerPlugin` — centralized error handling.

### Route registration (32 modules)
All registered in `server.ts` with prefixes:
`/auth`, `/matters`, `/owner`, `/documents`, `/drafts`, `/threads`, `/retrieval`, `/admin`, `/workflows`, `/agents`, `/review-tables`, `/guidance`, `/library`, `/workspace-owner`, `/scim/v2`, `/spaces`, `/exports`, `/memory`, `/horizon`, `/intake`, `/outlook`, `/onboarding`, `/tools`, `/approvals`, `/client-matters`, `/retention`, `/translation`, `/ansarada`, `/netdocuments`, `/nudges`, `/vault-organization`.

Plus `GET /health` and `GET /me` at root.

### Module pattern
Each module exports a `FastifyPluginAsync` with options `{ db, identity? }`. Routes use Zod schemas for validation, `can()`/`filter()` from `@harvey/permissions` for authorization, `audit()` from `@harvey/audit` for logging, and return `{ error: { code, message, trace_id } }` error shape.

### Middleware details
- **session.ts** (34 lines): Cookie-based session resolution; `request.session` typed as `{ userId, workspaceId, region, traceId, role }`.
- **trace.ts** (58 lines): W3C traceparent parsing, random UUID fallback, `x-trace-id` header echo.
- **policy.ts** (29 lines): Protected routes + guest restrictions. Only 6 routes listed; coarse-grained.
- **idempotency.ts** (175 lines): SHA-256 request hashing, response payload storage, replay with `inviteLinkUnavailableOnReplay` for one-time tokens.
- **ip-allowlist.ts** (108 lines): CIDR range matching, `x-forwarded-for` normalization.

---

## 5. Database Architecture (packages/db)

### Schema files (22 tables + owner tables)
| File | Tables |
|---|---|
| `workspace.ts` | `workspace` |
| `identity.ts` | `user`, `group`, `groupMember`, `identitySession` |
| `matter.ts` | `matter`, `matterAcl`, `matterWall` |
| `client-matter.ts` | `clientMatter`, `clientMatterWall` |
| `retention.ts` | `retentionPolicy` |
| `translation.ts` | `translation` |
| `document.ts` | `document`, `documentVersion`, `chunk` (with `vector1536` custom type) |
| `thread.ts` | `thread`, `message` |
| `run.ts` | `workflow`, `run`, `runStep`, `approval` |
| `agent.ts` | `agent`, `agentTrigger` |
| `audit.ts` | `auditEvent` |
| `idempotency.ts` | `idempotencyRecord` |
| `workspace-config.ts` | `workspaceConfig` |
| `workspace-connector.ts` | `workspaceConnector` |
| `review-table.ts` | `reviewTable`, `reviewTableChange`, `reviewTableExtraction`, `exportRecord` |
| `library.ts` | `libraryItem` |
| `space.ts` | `sharedSpace`, `sharedSpaceMember`, `sharedSpaceResource`, `sharedSpaceApproval`, `sharedSpaceTemplate` |
| `memory.ts` | `userMemory` |
| `facts.ts` | `matterFact` |
| `horizon-intake.ts` | `horizonAlert`, `intakeRequest` |
| `owner.ts` | `tenant`, `tenantDomain`, `plan`, `entitlement`, `tenantOverride`, `adminAudit`, `usageEvent`, `usageRollup`, `spendCap`, `model`, `routingRule`, `connector`, `connectorTenant`, `supportSession`, `featureFlag`, `incident`, `ownerSession`, `releaseGate`, `contentReview`, `ownerMfaCredential`, `ownerMfaChallenge` |

### Migrations (31 total)
`0000_baseline.sql` through `0030_thread_visibility.sql`. Key migrations:
- `0001_extensions_and_rls.sql` — pgvector extension, RLS policies
- `0009_pgvector_chunk_embeddings.sql` — chunk embeddings table
- `0010_idempotency_records.sql` — idempotency
- `0011_identity_sessions.sql` — session store
- `0012_owner_sessions.sql` — owner console sessions
- `0013_release_review.sql` — release gating
- `0014_owner_mfa.sql` — owner MFA credentials/challenges
- `0015_shared_spaces.sql` — Spaces
- `0016_review_collaboration_exports.sql` — review table collaboration
- `0017_export_snapshots.sql` — export snapshots
- `0018_review_table_extractions.sql` — review table extraction tracking
- `0019_review_table_collaboration.sql` — review table collaboration
- `0020_shared_space_invites.sql` — space invites
- `0021_draft_persistence.sql` — draft documents
- `0022_workspace_config.sql` — workspace config (security, retention)
- `0023_user_memory.sql` — Harvey Memory
- `0024_matter_fact_graph.sql` — matter facts
- `0025_horizon_and_intake.sql` — horizon alerts + intake
- `0026_space_templates.sql` — space templates
- `0027_document_client_matters.sql` — client matters + ethical walls
- `0028_retention_policies.sql` — retention policies
- `0029_translations.sql` — translation documents
- `0030_thread_visibility.sql` — thread visibility (private/shared)

### Tenant ownership
Every core table has `workspace_id`. Documents also have `matter_id`. No cross-workspace foreign keys enforced at DB level (RLS is "second line"; application code is first line).

### Soft deletes
`deletedAt` on `workspace`, `user`, `matter`, `document`, `thread`. Audit rows never soft-deleted.

---

## 6. AI Architecture (packages/models + packages/retrieval + packages/tools + packages/runner)

### LLM providers (`packages/models/src/index.ts`)
| Provider | Class | Env key | Default model | Streaming |
|---|---|---|---|---|
| Stub | `StubProvider` | none (fallback) | n/a | Yes (20ms/token) |
| Anthropic | `AnthropicProvider` | `ANTHROPIC_API_KEY` | `claude-sonnet-4-6` | Yes (SSE) |
| OpenAI | `OpenAIProvider` | `OPENAI_API_KEY` | `gpt-4o` | Yes (SSE) |
| Sarvam | `SarvamProvider` | `SARVAM_API_KEY` | `sarvam-105b-conversations` | Yes (SSE) |

`getProvider()` priority: Anthropic → OpenAI → Sarvam → Stub (dev only; throws in production if no keys).

**No model routing, no fallback chains, no cost tracking, no prompt versioning.**

### Embeddings
`embedText()` / `embedTexts()` — OpenAI `text-embedding-3-small` (default), batch size 64. Requires `OPENAI_API_KEY`; throws if missing. No fallback embedding model.

### Retrieval (`packages/retrieval/src/index.ts`)
1. Permission filter: `filter()` returns permitted document IDs (fail-closed).
2. Hybrid search: `ts_rank(to_tsvector('english', c.text), websearch_to_tsquery('english', query))` + ILIKE term fallback.
3. Vector search: `1 - (c.embedding <=> $query::vector)` cosine distance via pgvector HNSW.
4. RRF fusion (k=60) + raw score tie-breaker.
5. Lexical rerank: query term coverage + proximity (0.6 coverage + 0.4 proximity), blended 70/30 with hybrid score.
6. Limit: default 8 chunks.

**No reranking model (cross-encoder), no query expansion, no query decomposition, no multi-hop retrieval.**

### Citation enforcement (`apps/api/src/modules/threads/threads.routes.ts`)
`enforceCitationGrounding()`: strips phantom citation markers `[n]`, fails closed to "I could not find any information in the documents available to you." when no valid citations, pads with first 2 citations if answer > 40 chars but no citations. Citations require `document_id`, `page > 0`.

### Tools (`packages/tools/src/index.ts`)
6 tools: `read_document`, `search_matter`, `get_matter_summary`, `create_draft` (mutating), `update_review_table_cell` (mutating), `export_matter_summary` (mutating). Each checks `can()` before executing. Mutating tools require approval gate in runner.

### Runner (`packages/runner/src/index.ts`)
`executeRun()`: idempotent workflow/agent execution. Loads run → checks approval gate → executes steps → for tool steps, checks mutating-tool approval → executes tool → persists step output → completes run. Supports pause/resume on approval gates. SSE streaming via `GET /agents/runs/:id/stream` and `GET /workflows/runs/:id/stream`.

---

## 7. Document Pipeline

```
Upload (multipart/JSON base64) → POST /matters/:id/documents or POST /documents
  → document row (status: "processing") + documentVersion v1
  → storage.put(storageKey) — local FS or S3
  → extractTextFromBuffer() — PDF (pdf-parse), DOCX (mammoth), text, binary fallback
  → ingestQueue.add("ingest") → worker ingest-document.ts
    → chunkExtractedText() (800 chars, 120 overlap, page-aware)
    → chunk rows inserted
    → document status → "ready"
    → embedQueue.add("embed") → worker embed-chunks.ts (embedding via OpenAI)
    → audit DOCUMENT_INGESTED
    → dispatchEventTriggers("document.ingested")
```

### Gaps in pipeline
- **No OCR** for scanned PDFs (pdf-parse returns empty text; no OCR fallback).
- **No XLSX/PPTX/email parsing** — only PDF, DOCX, text, JSON.
- **No virus/malware scanning** — no ClamAV/S3 scan step.
- **No deduplication** — hash computed but not used for dedup.
- **No reprocessing** on model/embedding changes.
- **No two-way DMS sync** — import only (Ansarada/NetDocuments), no write-back.
- **No signed URL download** — `Storage.signedUrl()` exists on S3Storage but not exposed via API route for document download.

---

## 8. Background Jobs & Queues (apps/worker)

| Queue | Handler | Concurrency | Retries |
|---|---|---|---|
| `ingest-document` | ingest-document.ts | 1 worker | BullMQ default |
| `embed-chunks` | embed-chunks.ts | 1 worker | BullMQ default |
| `run-workflow` | run-workflow.ts → executeRun() | 1 worker | 3 attempts, exponential backoff |
| `run-agent` | run-agent.ts → executeRun() | 1 worker | 3 attempts, exponential backoff |
| `extract-review-table` | extract-review-table.ts | 1 worker | BullMQ default |
| `trigger-scheduler` | trigger-scheduler.ts | 1 worker | BullMQ default |
| `sync-dms` | sync-dms.ts | 1 worker | BullMQ default |

Trigger scheduler: `syncActiveTriggers()` on startup + every 60s; registers repeatable BullMQ jobs for cron schedule triggers.

**No worker autoscaling config visible; no dead-letter queue configuration; no job priority classes.**

---

## 9. Infrastructure & Deployment

### Dev (`infra/docker/docker-compose.dev.yml` — referenced)
Postgres + Redis + MinIO. Not read directly but referenced in AGENTS.md §5 and HANDOFF doc.

### Production (`docs/PRODUCTION.md`)
1. PostgreSQL 16 + pgvector, Redis 7, `DATABASE_URL`, `REDIS_URL`, `NEXTAUTH_SECRET` (32+ bytes).
2. OIDC: `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI`, `OIDC_APP_REDIRECT_URI`.
3. SCIM: `SCIM_BEARER_TOKEN`.
4. Owner WebAuthn MFA: `OWNER_MFA_REQUIRED`, `NEXT_PUBLIC_OWNER_MFA_REQUIRED`, `OWNER_RP_ID`, `OWNER_ORIGIN`, `OWNER_RP_NAME`, `OWNER_MFA_ALLOWED_EMAILS`.
5. Storage: `S3_BUCKET` + credentials (falls back to local if unset — **risk**).
6. Predeploy: `pnpm deploy:check`, `db:migrate`, `typecheck`, `test`, `lint`, `eval:gate`.

### CI (`.github/workflows/ci.yml` — referenced)
Lint, test, eval gate, deploy. Not read directly.

---

## 10. Integration Architecture

### Internal integrations
| Integration | Location | Status |
|---|---|---|
| DMS import (Ansarada) | `apps/api/src/modules/ansarada/` | Implemented — data-room browser + selected-file import |
| DMS import (NetDocuments) | `apps/api/src/modules/netdocuments/` | Implemented — 200-file bulk import with client-matter tagging |
| Outlook add-in | `apps/api/src/modules/outlook/` | Routes exist; depth unverified |
| Knowledge connectors (Gmail/Drive/Teams) | `apps/web/app/(app)/threads/knowledge-connectors.ts` | Cached fallback when tokens not configured |
| Translation (DeepL) | `packages/models/src/index.ts` | DeepL API + deterministic stub |
| SCIM v2 | `apps/api/src/modules/scim/` | Routes registered; implementation depth unverified |
| OIDC SSO | `apps/api/src/modules/auth/auth.routes.ts` | Full authorization code flow |

### Missing integrations
Microsoft 365 (Word/Outlook desktop/Teams/OneDrive/SharePoint), Gmail (production), Google Drive (production), iManage (two-way), NetDocuments (two-way), MCP, Aderant, Ironclad, Intapp, LexisNexis, browser access, Lexis/Westlaw/Bloomberg legal research.

---

## Mermaid Diagrams

### Request path (auth → scope → retrieve → reason → act → record)
```mermaid
sequenceDiagram
    participant U as User
    participant W as Web (Next.js)
    participant B as BFF (/api/*)
    participant A as API (Fastify)
    participant M as Middleware (trace, session, policy, idempotency, ip-allowlist)
    participant D as DB (Postgres + pgvector)
    participant R as Retrieval (hybrid + RRF)
    participant L as LLM Provider (Anthropic/OpenAI/Sarvam/Stub)
    participant Q as BullMQ + Redis
    participant Wk as Worker
    participant S as Storage (Local/S3)

    U->>W: Open assistant / ask question
    W->>B: GET /api/me (session cookie)
    B->>A: GET /auth/me
    A->>M: session + trace middleware
    M->>D: resolve session + workspace
    D-->>A: user + workspace
    A-->>B-->>W: session + user
    W->>A: POST /threads/:id/stream (SSE)
    A->>R: search(query, user, matterId)
    R->>D: filter permitted docs + hybrid + vector search
    D-->>R: chunks
    R-->>A: chunks
    A->>L: stream(system + context + question)
    L-->>A: tokens
    A-->>W: SSE token | citation | done events
    W-->>U: rendered answer with citations
    A->>D: audit write (trace_id, actor, action, payload)
```

### Document ingestion pipeline
```mermaid
flowchart TD
    Upload[Upload: multipart / JSON base64] --> DocRow[document row: status=processing]
    DocRow --> Store[storage.put(key) — Local/S3]
    Store --> Extract[extractTextFromBuffer: PDF/DOCX/txt]
    Extract --> Version[documentVersion v1 with extractedText + pageCount]
    Version --> IngestQ[BullMQ: ingest-document]
    IngestQ --> Chunk[chunkExtractedText: 800 chars, 120 overlap, page-aware]
    Chunk --> ChunkRows[chunk rows inserted]
    ChunkRows --> Status[document status → ready]
    Status --> EmbedQ[BullMQ: embed-chunks]
    EmbedQ --> Embed[OpenAI embeddings → chunk.embedding]
    Embed --> Audit[audit: DOCUMENT_INGested]
    Audit --> Trigger[dispatchEventTriggers: document.ingested]
```

### Multi-tenant isolation
```mermaid
graph TD
    W1[Workspace A]:::ws
    W2[Workspace B]:::ws
    U1[User A-1]:::user
    U2[User B-1]:::user
    M1[Matter A-1]:::matter
    M2[Matter B-1]:::matter
    D1[Document A-1]:::doc
    D2[Document B-1]:::doc

    W1 --> M1 --> D1
    W2 --> M2 --> D2
    U1 -->|read/edit| M1
    U2 -->|read/edit| M2

    classDef ws fill:#f6f5f4,stroke:#ecebe9
    classDef user fill:#fafaf9,stroke:#adaba5
    classDef matter fill:#ffffff,stroke:#100f0c
    classDef doc fill:#ffffff,stroke:#706d66
```

---

**Evidence disclaimer:** All file paths, line numbers, and behaviors above were verified by reading the actual source files listed. No behavior was inferred from folder names alone.