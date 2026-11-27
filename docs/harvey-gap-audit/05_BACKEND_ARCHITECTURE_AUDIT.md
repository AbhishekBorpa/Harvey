# 05_BACKEND_ARCHITECTURE_AUDIT.md

Backend Architecture Audit
==========================

**Scope:** `apps/api/` (Fastify), `packages/db/`, `packages/shared/`, `packages/audit/`, `packages/permissions/`, `packages/retrieval/`, `packages/tools/`, `packages/runner/`, `packages/models/`, `packages/identity/`, `packages/storage/`, `apps/worker/`.

**Evidence:** Direct source-code inspection of all route modules, middleware, packages, schemas, migrations, and worker handlers.

---

## 1. API Quality

### Strengths
- **Consistent error shape:** All errors return `{ error: { code, message, trace_id } }` per AGENTS.md API contract. `AppError` class in `packages/shared/src/errors.ts` enforces `code`, `statusCode`, `traceId`.
- **Trace ID on every request:** `traceMiddleware` (`apps/api/src/middleware/trace.ts`) extracts/generates `traceId`, sets `x-trace-id` + `traceparent` response headers, logs duration. W3C traceparent format supported.
- **Idempotency:** `idempotencyMiddleware` (`apps/api/src/middleware/idempotency.ts`) enforces `Idempotency-Key` on POST mutations, SHA-256 request hashing, response payload storage, replay protection, conflict detection (409). One-time invitation links marked `inviteLinkUnavailableOnReplay`.
- **Zod validation:** Every route uses Zod schemas for request body validation (e.g., `matters.schemas.ts`, `documents.schemas.ts`, `threads.schemas.ts`).
- **Synchronous audit:** `packages/audit/src/write.ts` — append-only, fails the request if insert fails (P1 incident handling).
- **Fail-closed permissions:** `can()`/`filter()` return `false`/`[]` on any error, unknown resource type, or missing workspace. No silent data leakage.
- **404-not-403 existence concealment:** Matters and documents return 404 (not 403) when the caller lacks permission, preventing existence leaks (`matters.routes.ts:244-248`, `documents.routes.ts:363-364`).

### Weaknesses
- **No rate limiting:** `apps/api/src/middleware/` contains no rate-limit middleware. `rate-limit.ts` and `openapi.ts` are listed as unused placeholders in AGENTS.md. Only IP allowlist exists (`ip-allowlist.ts`). **P1.**
- **No API versioning:** Routes have no `/v1/` prefix. No versioning strategy. **P3.**
- **No OpenAPI spec:** `@fastify/swagger` and `@fastify/swagger-ui` not installed (per AGENTS.md "planned vs installed"). No machine-readable API contract. **P2.**
- **No generated API client:** Web client uses hand-written fetch calls and BFF proxies (`apps/web/app/api/`), not an OpenAPI-generated client. **P2.**
- **Coarse-grained policy middleware:** `policy.ts` protects only `/matters`, `/threads`, `/documents` with a hardcoded list. Most authorization is done per-route via `can()`/`filter()` calls, which is correct but duplicated across 30+ route files. **P2 (maintainability).**
- **No global request size limit beyond multipart:** Multipart limit is 50MB (`server.ts:88`). No global JSON body size limit configured. **P2.**
- **Duplicate Redis connections:** Each route module that uses BullMQ creates its own `IORedis` connection and `Queue` instance (matters, documents, agents, workflows, review-tables all do this). No shared connection pool. **P2 (resource efficiency).**

---

## 2. Service Boundaries & Modularity

### Strengths
- **Hard package boundary:** `apps/*` imports only from `packages/*` public `src/index.ts` entrypoints. No package reaches into another package's internals (verified: `packages/retrieval/src/index.ts` imports `@harvey/db`, `@harvey/permissions`, `@harvey/shared`, `@harvey/models` only via index).
- **One module per domain:** 32 API modules each with `routes.ts`, `schemas.ts`, `index.ts` pattern. Clear separation of concerns.
- **Worker is separate entrypoint:** `apps/worker/src/main.ts` runs the same codebase with different workers (ingest, embed, run-workflow, run-agent, extract-review-table, trigger-scheduler, sync-dms). No code duplication between API and worker for business logic (worker delegates to `@harvey/runner`).
- **Separation of read/write paths:** Reads use `filter()` for permission scoping; writes use `can()` for single-resource checks. Both go through the same permission package.

### Weaknesses
- **Business logic in route handlers:** Several route files are very large (e.g., `matters.routes.ts` is 1198 lines, `threads.routes.ts` is 689 lines, `agents.routes.ts` is 1284 lines, `review-tables.routes.ts` is 953 lines). Extraction logic (`extractTextFromBuffer`) is inline in `matters.routes.ts:35-74` rather than in a dedicated service. **P2 (maintainability).**
- **No service layer:** Route handlers contain DB queries, business logic, and audit calls directly. No intermediate service layer for testability. **P2.**
- **Worker handlers are thin wrappers:** `run-agent.ts` and `run-workflow.ts` are 9 lines each, delegating to `@harvey/runner`. Good separation, but the runner itself is 653 lines with mixed workflow/agent logic. **P2.**

---

## 3. Database Design

### Strengths
- **Tenant ownership structural:** Every core table has `workspace_id`. Documents also have `matter_id`. No cross-workspace foreign keys at DB level (enforced in application code).
- **Soft deletes:** `deletedAt` on `workspace`, `user`, `matter`, `document`, `thread`. Audit rows never deleted.
- **Timestamps:** Every table has `created_at`, `updated_at`.
- **pgvector integration:** `chunk.embedding` column with `vector1536` custom type (`packages/db/src/schema/document.ts:5-16`). HNSW-capable.
- **Optimistic concurrency:** `document.current_version` with `If-Match` header; `review_table.version` with `If-Match`; 409 on stale edits. **Excellent for collaboration.**
- **Idempotency records:** `idempotencyRecord` table with workspace-scoped keys, request hashing, response payload storage.
- **Audit trail:** `auditEvent` table with `trace_id`, `workspace_id`, `actor_id`, `action`, `resource_type`, `resource_id`, `payload` (jsonb).
- **Migrations numbered + reversible:** 31 migrations `0001`–`0030`, each with descriptive names. No migration edited after merge (per convention).
- **JSONB for flexible schemas:** `review_table.columns`, `review_table.rows`, `agent.config`, `workflow.definition`, `message.citations`, `approval.payload` — all JSONB for evolving schemas.

### Weaknesses
- **pgvector dimension hardcoded to 1536:** `vector1536` custom type is fixed. Changing embedding models requires migration. **P2.**
- **RLS is secondary, not primary:** Permissions enforced in application code (`can()`/`filter()`). RLS policies exist (`0001_extensions_and_rls.sql`) but are described as "second line of defence" in AGENTS.md. Depth of RLS coverage unverified. **P1.**
- **No partitioning:** Large tables (`message`, `chunk`, `auditEvent`) have no partitioning strategy. **P3.**
- **No full-text search index on documents:** Search is on `chunk.text` via `to_tsvector` at query time; no stored `tsvector` column with GIN index. **P2.**
- **Embedding stored as separate column:** `chunk.embedding` and `chunk.embedding_ref` both exist; `embedding_ref` purpose unclear (possibly external vector store reference). **P2.**
- **No created_by on all tables:** Some tables lack `created_by`/`updated_by` audit columns (rely on separate auditEvent table instead). **P3.**
- **Owner schema tables may be unused:** `tenant`, `plan`, `entitlement`, `usageEvent`, `usageRollup`, `spendCap`, `model`, `routingRule`, `connector` tables exist in `owner.ts` but OWNER-CONSOLE.md §42 says "Real tenant, entitlement, tenant_override, usage_event and admin_audit tables and APIs are not built." **ARCH RISK — orphan schema.**

---

## 4. Queue Architecture

### Strengths
- **BullMQ on Redis:** Reliable, retries, delays, dead-letter, idempotency keys. Well-established.
- **Separate workers per job type:** Ingest, embed, run-workflow, run-agent, extract-review-table, trigger-scheduler, sync-dms — each with its own Worker instance. Failure in one doesn't block others.
- **Idempotent job keys:** `{ jobId: doc.id }` for ingest (prevents duplicate ingestion), `{ jobId: r.id }` for runs, `{ jobId: extraction.id }` for extractions.
- **Retry configuration:** Agent/workflow runs use `attempts: 3, backoff: { type: "exponential", delay: 1000 }`.
- **Trigger scheduler:** `syncActiveTriggers()` on startup + every 60s; registers repeatable BullMQ jobs for cron schedule triggers. Handles stale job cleanup.
- **Graceful shutdown:** `shutdown()` closes all workers and connections on SIGTERM/SIGINT.

### Weaknesses
- **No worker autoscaling config:** No KEDA/HPA configuration visible. Fixed worker count. **P3.**
- **No dead-letter queue configuration visible:** Failed jobs go to BullMQ's default failed set; no custom DLQ handling. **P2.**
- **No job priority classes:** All jobs same priority. **P3.**
- **Duplicate Redis connections per route module** (noted in API Quality). Worker uses a single connection — good. **P2.**
- **No circuit breaker for Redis/DB:** Worker will crash-loop if dependencies are down. **P2.**

---

## 5. Background Processing

### Strengths
- **Ingest → embed pipeline:** Document upload creates `document` + `documentVersion`, enqueues ingest job, worker chunks text, inserts chunks, marks document ready, enqueues embed job. Clean pipeline.
- **Review table extraction:** Extraction jobs with progress tracking (`processedDocuments`/`totalDocuments`), status transitions (queued → processing → completed/failed), error capture.
- **Run execution:** `executeRun()` in `@harvey/runner` is idempotent (re-running completed run returns immediately), supports pause/resume on approval gates, persists step outputs.
- **Event triggers:** `dispatchEventTriggers("document.ingested")` after ingestion — extensible event system.

### Weaknesses
- **No retry for ingestion on transient failure:** Ingest worker logs failure but no explicit retry beyond BullMQ default. **P2.**
- **No partial failure handling in embed:** If embedding fails for some chunks, the whole document may be marked ready without embeddings. **P2.**
- **No backpressure:** Unbounded queue growth possible under heavy upload load. **P3.**
- **No exactly-once semantics for mutating tools:** Tool execution in runner is not idempotent if retried after partial success (e.g., `create_draft` creates a document; retry could duplicate). Approval gates mitigate but don't eliminate. **P2.**

---

## 6. AI Orchestration

### Strengths
- **Provider abstraction:** `ModelProvider` interface with `complete()` and `stream()`. Four providers: Stub, Anthropic, OpenAI, Sarvam. `getProvider()` selects based on env keys.
- **Streaming support:** All real providers implement SSE streaming.
- **Token accounting:** `tokens_in`/`tokens_out` on `message` table; `cost` on `run` table.
- **Citation grounding:** `enforceCitationGrounding()` strips phantom citations, fails closed when no sources.
- **RAG pipeline:** Permission filter → hybrid search → RRF → lexical rerank → LLM with context.
- **Human-in-the-loop:** Approval gates on agent runs, workflow runs, mutating tools, and nudges.

### Weaknesses
- **No model routing:** Single provider selected by priority order, not by task/cost/latency. **P1.**
- **No fallback chains:** If the selected provider fails, no fallback to another. **P1.**
- **Stub provider default in dev:** `getProvider()` returns `StubProvider` when no keys are configured (silent canned responses). In production it throws. **P0/P1.**
- **No prompt versioning:** Prompts are inline strings in route handlers and runner. No versioned prompt store. **P2.**
- **No prompt evaluation:** `eval-gate.ts` checks citations in CI but is not a prompt evaluation framework. **P2.**
- **No cost controls:** `cost` field on `run` but no spend caps, no cost alerts, no model cost tracking per user/workspace. **P2.**
- **No structured output validation:** No JSON schema validation of LLM output. **P2.**
- **No hallucination mitigation beyond citation enforcement:** No claim verification, no NLI-based consistency check. **P2.**
- **No AI observability:** No OpenTelemetry, no Langfuse integration. **P2.**
- **Model hardcoded to "stub" in runner:** `provider.complete({ model: "stub", ... })` in `runner/src/index.ts:318,444` — ignores configured model for agent/workflow steps. **P1.**

---

## 7. Document Processing

### Strengths
- **Multi-format extraction:** PDF (pdf-parse with page anchors), DOCX (mammoth), text, JSON.
- **Page-aware chunking:** `chunkExtractedText()` respects `-- Page N --` markers, 800-char size with 120-char overlap, sentence/paragraph boundary detection.
- **Versioned storage:** Each version stored separately with `storageKey`.
- **Retention/litigation-hold blocking:** `resolveEffectiveRetention()` blocks deletion within retention window or under litigation hold.
- **Auto-sync review tables:** New documents trigger `autoSyncReviewTablesForMatter()`.

### Weaknesses
- **No OCR:** Scanned PDFs produce empty text; `[ocr required:` prefix exists in error list but no OCR handler. **P1.**
- **No XLSX/PPTX/email parsing:** Only PDF/DOCX/text/JSON. Binary fallback returns `[binary document: name]`. **P2.**
- **No virus/malware scanning:** No ClamAV or cloud scan step. **P1.**
- **No deduplication:** SHA-256 hash computed but never checked against existing documents. **P2.**
- **No reprocessing on model change:** No mechanism to re-chunk or re-embed when embedding model changes. **P2.**
- **Local storage fallback in production:** `createStorage()` falls back to `LocalStorage` (`./uploads`) when `S3_BUCKET` unset. Single-instance only, not durable. **P0.**
- **No signed URL download API:** `S3Storage.signedUrl()` exists but no route exposes it. **P2.**
- **Storage key path traversal protection:** `LocalStorage.fullPath()` validates keys stay within root. Good. **Strength.**

---

## 8. Integration Architecture

### Strengths
- **Storage abstraction:** `Storage` interface with `LocalStorage` and `S3Storage` implementations. Factory pattern in `createStorage()`.
- **Tool abstraction:** `ToolDefinition` interface with `execute()`, `isMutating` flag. Registry pattern.
- **Connector pattern:** `workspaceConnector` table; knowledge connectors (`queryGmail`, `queryGoogleDrive`, `queryTeams`) with cached fallback when tokens not configured.
- **OIDC flow:** Full authorization code flow with PKCE-like state/nonce, JWKS verification, nonce check.
- **SCIM v2 routes:** Registered at `/scim/v2`.

### Weaknesses
- **No real OAuth for Microsoft/Google:** Knowledge connectors use cached fallback, not real Graph/Google API tokens. **P1.**
- **Import-only DMS:** Ansarada/NetDocuments are import-only; no two-way sync, no write-back. **P1.**
- **No MCP:** No Model Context Protocol support. **P2.**
- **No webhook handling:** No inbound webhook endpoints for external system events. **P2.**
- **No API key authentication:** Session-only auth; no service-to-service API keys. **P2.**

---

## 9. Performance Risks

| Risk | Location | Impact | Priority |
|---|---|---|---|
| Large route files (1000+ lines) | `matters.routes.ts`, `agents.routes.ts`, `threads.routes.ts`, `review-tables.routes.ts` | Maintainability, onboarding, merge conflicts | P2 |
| Duplicate Redis connections per route | matters, documents, agents, workflows, review-tables routes | Connection exhaustion under load | P2 |
| No rate limiting | All API routes | DoS, brute force, cost abuse | P1 |
| No full-text search index | `chunk.text` searched with `to_tsvector()` at query time | Search latency on large corpora | P2 |
| pgvector 1536-dim hardcoded | `document.ts:5-16` | Migration required to change embedding model | P2 |
| No partitioning on chunk/auditEvent | `chunk`, `auditEvent` tables | Query performance at scale | P3 |
| No worker autoscaling | `apps/worker/src/main.ts` | Throughput ceiling | P3 |
| Stub LLM default | `models/src/index.ts:454-469` | Silent wrong answers in dev/misconfigured prod | P0 |
| Local storage fallback | `storage.ts:192-200` | Data loss in multi-instance prod | P0 |
| No circuit breaker | Worker main loop | Crash-loop on dependency failure | P2 |
| Tool non-idempotency on retry | `runner/src/index.ts` | Duplicate documents on retry | P2 |

---

## Summary

**Backend architecture rating: SOLID FOUNDATION with production-grade patterns** (trace IDs, idempotency, fail-closed permissions, optimistic concurrency, synchronous audit, provider abstraction, BullMQ queues) **but with critical production-readiness gaps** (no rate limiting, stub LLM default, local storage fallback, no MFA, no OTEL tracing, no OpenAPI client).

The request-path architecture (auth → scope → retrieve → reason → act → record) is correctly implemented. The permission-before-retrieval pattern is sound. The main work needed is production hardening, not architectural redesign.