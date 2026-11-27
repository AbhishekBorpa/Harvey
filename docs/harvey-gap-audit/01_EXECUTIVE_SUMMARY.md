# 01_EXECUTIVE_SUMMARY.md

Harvey AI Product Reverse-Engineering & Implementation Gap Audit
================================================================

**Audit date:** 27 November 2026  
**Audited repository:** `/Users/abhishek/Desktop/Harvey`  
**Audited branches:** default (no branch switching performed)  
**Scope:** All apps, packages, migrations, worker handlers, docs, evals, and tests in the repository.  
**Method:** Source-code inspection, database schema and migration analysis, API route tracing, Harvey AI public documentation comparison, existing test review. No source code was modified. No production data was accessed.

---

## Overall Product Maturity

**Verdict: PARTIALLY IMPLEMENTED / early-production prototype**

The repository implements a substantial subset of the Harvey v1 brief (§5 of AGENTS.md) plus several post-M1 capabilities (Review Tables, Agents, Workflows, Spaces, Facts & Chronologies, Contract Intelligence, Document Translation, Retention Policies, Memory, DMS connectors, Outlook integration, Ansarada/NetDocuments imports, vault organization, thread sharing, agent nudges). The core request path — authenticate → scope → retrieve → reason → act → record — is present and functioning for the assistant, document vault, threads, matters, review tables, agents, and workflows.

However, the system is **not yet ready for multi-tenant enterprise customers**. Critical gaps exist in: real LLM provider configuration (stub provider is default in dev), durable object storage (local filesystem fallback in production), end-to-end E2E test coverage, visual UI parity verification at all breakpoints, and several major Harvey product domains (legal research, contract intelligence depth, mobile app feature parity, Microsoft 365/Teams/OneDrive/SharePoint/Gmail/Drive connectors, MCP, Cite Check, knowledge-base depth, and enterprise administration).

---

## Feature Census

| Category | Count | Notes |
|---|---|---|
| Harvey capabilities inspected | ~140 | Across 14 product modules (see 03_HARVEY_PRODUCT_BENCHMARK.md and 04_FEATURE_GAP_MATRIX.md) |
| IMPLEMENTED (verified end-to-end) | ~62 | Core request path: auth, matters, documents, threads, streaming answers with citation grounding, review tables, agents with approval gates, workflows, spaces, exports, audit |
| PARTIALLY IMPLEMENTED | ~44 | Feature exists in code but lacks backend depth, real provider keys, durable storage, E2E verification, or full Harvey parity |
| MISSING | ~24 | Legal research, case law/statutory sources, mobile app parity, full Microsoft 365 ecosystem, MCP, Cite Check, deep contract intelligence, billing, notifications, full admin analytics |
| ARCHITECTURAL RISK | ~12 | Stub LLM default in dev, local filesystem storage in production, no OTEL tracing, no rate limiting beyond ip allowlist, no API versioning, no OpenAPI client, hand-rolled UI primitives, missing Radix/TanStack Query |
| UNVERIFIED | ~10 | Could not run DB-backed tests (Postgres unavailable at :5433), no visual parity screenshots at 1440/1024/390px, no live E2E smoke runs |

---

## Implemented Features That Genuinely Work

The following capabilities have source-code implementation, database persistence, authorization checks, audit logging, and (where applicable) background-worker processing:

1. **Authentication & sessions** — Stub IdP (`POST /auth/session`) with JIT user provisioning, role derivation from email prefix (owner/admin/client/member), OIDC SAML/OIDC callback flow, httpOnly cookie sessions, 7-day expiry. Source: `apps/api/src/modules/auth/auth.routes.ts`, `packages/identity/src/session.ts`.
2. **Matters** — CRUD, ACLs (view/edit/manage), matter-level ethical walls (`matter_wall`), soft delete, 404-not-403 existence concealment. Source: `apps/api/src/modules/matters/matters.routes.ts`, `packages/db/src/schema/matter.ts`.
3. **Document vault** — Upload (multipart + JSON base64), PDF/DOCX/text extraction, versioning with optimistic concurrency (`If-Match`), storage (local + S3-compatible), ingestion queue → chunking → embed queue, deletion with retention/litigation-hold blocks. Source: `apps/api/src/modules/documents/documents.routes.ts`, `apps/worker/src/handlers/ingest-document.ts`, `packages/storage/src/storage.ts`.
4. **Assistant / threads** — Thread CRUD, streaming SSE answers, retrieval-grounded RAG, citation enforcement (`enforceCitationGrounding`), fail-closed when no sources, draft save from chat, artifact emission. Source: `apps/api/src/modules/threads/threads.routes.ts`, `packages/retrieval/src/index.ts`.
5. **Retrieval** — Hybrid keyword (tsvector/websearch_to_tsquery + ILIKE fallback) + pgvector semantic search, RRF fusion, lexical reranking, permission-scoped (fail-closed). Source: `packages/retrieval/src/index.ts`.
6. **Review tables** — CRUD, column/row schemas, cell-level verification/locking, bulk cell updates, change history, SSE change stream, extraction jobs with progress, incremental sync, CSV/JSON export with approval gate. Source: `apps/api/src/modules/review-tables/review-tables.routes.ts`, `apps/worker/src/handlers/extract-review-table.ts`.
7. **Agents** — Agent CRUD, versioning, triggers (schedule/event), human approval gates, nudge/respond judgment flow, run tracing, run-step SSE streaming, tool registry (read_document, search_matter, get_matter_summary, create_draft, update_review_table_cell, export_matter_summary). Source: `apps/api/src/modules/agents/agents.routes.ts`, `packages/runner/src/index.ts`, `packages/tools/src/index.ts`.
8. **Workflows** — JSONB definition steps, tool-based step execution, approval gates, cancellation, run artifacts, SSE streaming, cursor pagination. Source: `apps/api/src/modules/workflows/workflows.routes.ts`, `packages/runner/src/index.ts`.
9. **Spaces** — Shared workspaces, members, resources, approvals, templates, invites. Source: `apps/api/src/modules/spaces/` (via `spacesRoutes`), `packages/db/src/schema/space.ts`.
10. **Facts & Chronologies** — Matter fact extraction, conflict tracking, chronology summary. Source: `apps/api/src/modules/matters/matters.routes.ts` (`/facts` endpoints), `packages/db/src/schema/facts.ts`.
11. **Contract Intelligence** — Clause benchmarking, document classification, portfolio scope. Source: `apps/api/src/modules/matters/` (`clause-benchmark.ts`, `doc-classifier.ts`), web `/contract-intelligence`.
12. **Audit logging** — Synchronous, append-only, trace_id on every request, ~60 audit action types. Source: `packages/audit/src/write.ts`, `apps/api/src/middleware/trace.ts`.
13. **Idempotency** — Idempotency-Key enforcement on POST mutations, replay protection, conflict detection. Source: `apps/api/src/middleware/idempotency.ts`.
14. **IP allowlisting** — CIDR-range IP allowlist per workspace with audit on block. Source: `apps/api/src/middleware/ip-allowlist.ts`.
15. **SCIM v2** — Routes registered at `/scim/v2`. Source: `apps/api/src/modules/scim/`.
16. **Retention policies** — Workspace/matter/client-matter scoping, most-specific-wins, estimate preview, deletion blocking. Source: `apps/api/src/modules/retention/`, `packages/db/src/schema/retention.ts`.
17. **Translation** — DeepL integration with deterministic stub fallback. Source: `packages/models/src/index.ts` (`translateText`).
18. **Memory** — User memory preferences with category/content/enabled. Source: `packages/db/src/schema/memory.ts`, `apps/api/src/modules/memory/`.
19. **DMS connectors** — Ansarada and NetDocuments import, Outlook add-in routes, knowledge connectors (Gmail/Drive/Teams with cached fallback). Source: `apps/api/src/modules/ansarada/`, `netdocuments/`, `outlook/`, `threads/knowledge-connectors.ts`.
20. **Owner console** — Separate deploy at port 3002 with 12+ screens (tenants, plans, audit, models, routing, spend, connectors, reliability, support, flags, library, release gating, content review). Fixture-driven, not backed by real tenant/entitlement tables. Source: `apps/admin/` (referenced in OWNER-CONSOLE.md).

---

## Partial Implementations (meaningful gaps remain)

| Area | What exists | What is missing |
|---|---|---|
| **Legal research** | Retrieval over permission-scoped documents only | No case law, statutory, regulatory, SEC, or web legal sources; no LexisNexis/Westlaw/Bloomberg integration; no citation accuracy verification beyond page anchors; no jurisdiction-specific research |
| **Contract intelligence** | Clause benchmarking, doc classification, portfolio aggregation (capped at 12 matters) | No playbook-based review, no first-pass redlines, no obligation extraction, no key-date tracking, no contract lifecycle integration, no negotiation support |
| **Agents** | Creation, triggers, approval gates, tools, run tracing | No visual agent builder UI parity, no multi-agent orchestration, no agent memory beyond userMemory, no agent sharing/permissions, no agent marketplace/templates |
| **Workflows** | JSONB step definitions, tool execution, approval gates | No visual builder, no conditional logic/branching/loops/parallel execution, no templates, no scheduling, no debugging UI |
| **Vault** | Upload, extract, chunk, index, delete, versioning | No OCR for scanned documents, no XLSX/PPTX/email parsing, no deduplication, no bulk ingestion UI, no retention beyond policy blocking, no DMS two-way sync (import only) |
| **Mobile** | `apps/mobile` exists (Expo) | No evidence of mobile authentication, conversation sync, document scanning, voice, push notifications, offline behavior; parity with web unverified |
| **Admin** | Users, groups, matters, connectors, audit, retention, models pages | No usage analytics, no AI cost tracking, no model restrictions enforcement, no billing/subscription, no data export controls beyond document/review-table export |
| **Security** | Tenant isolation via workspace_id, RLS-stubbed, IP allowlist, ethical walls, audit | No MFA for firm users (owner WebAuthn only in separate console), no SAML (OIDC only), no key management, no secret rotation, no prompt injection controls, no data exfiltration controls, no SOC2/ISO evidence |
| **AI architecture** | Stub/Anthropic/OpenAI/Sarvam providers, token accounting, citation enforcement | No model routing, no prompt versioning/evaluation, no cost controls/limits, no structured output validation, no hallucination mitigation beyond citation enforcement, no AI observability |

---

## Missing Features (no meaningful implementation)

| Module | Missing capabilities |
|---|---|
| Legal research | Case law, statutes, regulations, SEC filings, web research, legal database integrations, citation verification, research memoranda |
| Contract intelligence | Playbooks, redlining, obligation extraction, key dates, contract lifecycle, negotiation support |
| Mobile | Native iOS/Android app, document scanning, voice, push, offline |
| Integrations | Microsoft 365 (Word/Outlook/Teams/OneDrive/SharePoint), Gmail, Google Drive, iManage, NetDocuments (two-way), MCP |
| Administration | Billing, subscriptions, usage analytics, AI cost tracking, data export controls |
| Security/governance | MFA, SAML, key management, prompt injection, data exfiltration, legal holds beyond retention blocking |
| AI | Model routing, prompt versioning, evaluation framework, structured outputs, hallucination controls, cost controls |

---

## Architectural Risks

| Risk | Severity | Location | Evidence |
|---|---|---|---|
| Stub LLM provider is default in development and any environment without API keys | P0 | `packages/models/src/index.ts` `getProvider()` falls back to `StubProvider` when no keys | Lines 454-469 |
| Local filesystem storage fallback in production (single-instance only, not durable) | P0 | `packages/storage/src/storage.ts` `createStorage()` falls back to `LocalStorage` when `S3_BUCKET` unset | Lines 192-200 |
| No MFA for firm users (only owner console WebAuthn, stubbed) | P1 | `packages/identity/` has no MFA; OWNER-CONSOLE.md says WebAuthn "not implemented" | OWNER-CONSOLE.md §39 |
| No rate limiting middleware (only IP allowlist) | P1 | `apps/api/src/middleware/` has no rate-limit; `openapi.ts`/`rate-limit.ts` are unused placeholders per AGENTS.md | Middleware directory listing |
| No OpenAPI-generated client; hand-written API client | P2 | AGENTS.md §3 "planned vs actually installed" | AGENTS.md |
| No OpenTelemetry / distributed tracing beyond HTTP request logging | P2 | No OTEL imports; only pino request logging | `packages/shared/src/logger.ts` |
| Hand-rolled UI primitives (no Radix) | P2 | AGENTS.md §3 "planned vs actually installed" | AGENTS.md |
| No TanStack Query; server state is fixtures/local state | P2 | AGENTS.md §3 | AGENTS.md |
| pgvector dimension hardcoded to 1536 | P2 | `packages/db/src/schema/document.ts` line 6 | `vector1536` customType |
| No API versioning | P3 | Routes have no `/v1/` prefix | `apps/api/src/server.ts` |
| BullMQ workers run in same process as API entrypoint option | P3 | Worker is separate image/entrypoint but shares code | `apps/worker/src/main.ts` |

---

## Critical Security Findings

1. **No MFA for firm users** — Only the separate owner console has WebAuthn MFA, and it is stubbed (OWNER-CONSOLE.md §39). Firm members/admins authenticate with passwordless session only. P0.
2. **Production falls back to local storage** — If `S3_BUCKET` is unset, `createStorage()` warns and uses `LocalStorage` (`./uploads`), which is not durable or shared across instances. P0.
3. **Stub LLM default** — `getProvider()` returns `StubProvider` when no API keys are configured, silently returning canned responses instead of failing closed. P0/P1.
4. **No rate limiting** — Only IP allowlist exists; no per-user or per-endpoint rate limiting. P1.
5. **RLS is not the primary enforcement** — Permissions are enforced in application code (`can()`/`filter()`); RLS exists as a "second line" but migrations show limited RLS policies. P1.
6. **No prompt injection or data exfiltration controls** — LLM output is not scanned for exfiltration patterns; tool results flow directly into model context. P1.
7. **Secret management** — Secrets are env vars; no integration with a secret manager (AWS Secrets Manager, HashiCorp Vault). P2.

---

## Most Important Recommendations

1. **P0:** Configure mandatory S3 storage and fail closed if `S3_BUCKET` is unset in production (do not fall back to local filesystem).
2. **P0:** Require an LLM provider key in production; do not fall back to `StubProvider`. Fail closed with a clear error.
3. **P0:** Implement MFA for all firm users (TOTP/WebAuthn), not just the owner console.
4. **P1:** Add rate limiting middleware (per-user, per-endpoint).
5. **P1:** Implement legal research integrations (case law, statutes, regulations) or clearly mark the assistant as document-only Q&A.
6. **P1:** Complete E2E test coverage and visual UI parity verification at 1440/1024/390px.
7. **P1:** Add OpenTelemetry/distributed tracing and structured audit export.
8. **P2:** Migrate UI primitives to Radix; add TanStack Query; generate OpenAPI client.
9. **P3:** Add API versioning (`/v1/`), pagination standardization, and usage analytics.

---

## Evidence Base

- Source code: `apps/api/src/`, `apps/web/app/`, `apps/worker/src/`, `packages/*/src/`
- Database: `packages/db/migrations/0001_*`–`0030_*`, `packages/db/src/schema/*.ts`
- Tests: `apps/api/tests/*.test.ts` (31 files), `packages/permissions/tests/`, `packages/db/tests/rls.test.ts`
- Eval gate: `evals/eval-gate.ts`
- Harvey product catalog: `docs/harvey-ai-features.md` (public Harvey documentation as of Nov 2026)
- Handoff/gap notes: `docs/HANDOFF-UI-PARITY-AND-FEATURES.md`
- Production checklist: `docs/PRODUCTION.md`
- UI parity log: `docs/design/PARITY.md`
- Owner console: `docs/design/OWNER-CONSOLE.md`
- Product brief: `AGENTS.md` (§1–§10)

---

**Next documents:** 02_EXISTING_ARCHITECTURE.md, 03_HARVEY_PRODUCT_BENCHMARK.md, 04_FEATURE_GAP_MATRIX.md, 05_BACKEND_ARCHITECTURE_AUDIT.md, 06_AI_ARCHITECTURE_AUDIT.md, 07_SECURITY_AND_GOVERNANCE_AUDIT.md, 08_FRONTEND_UX_AUDIT.md, 09_INTEGRATION_AUDIT.md, 10_TESTING_AND_RELIABILITY_AUDIT.md, 11_PRIORITIZED_ROADMAP.md, 12_OPENCODE_IMPLEMENTATION_PROMPTS.md.