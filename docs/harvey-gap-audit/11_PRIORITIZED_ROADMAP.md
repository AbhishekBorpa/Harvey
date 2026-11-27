# 11_PRIORITIZED_ROADMAP.md

Prioritized Implementation Roadmap
==================================

**Source:** Gap analysis from 04_FEATURE_GAP_MATRIX.md, architecture audits (05–07), and security findings.

**Complexity scale:** S (small, 1-3 days), M (medium, 1-2 weeks), L (large, 3-6 weeks), XL (extra large, 6+ weeks).

**Dependency note:** Phase 0 must complete before Phase 1. Phases 1-3 can proceed in parallel where independent.

---

## PHASE 0: CRITICAL SECURITY AND ARCHITECTURE PROBLEMS

**Goal:** Make the system safe for enterprise deployment. No customer data should be at risk.

| Task ID | Description | Priority | Current Problem | Proposed Solution | Files/Modules Affected | Dependencies | Acceptance Criteria | Tests | Complexity |
|---|---|---|---|---|---|---|---|---|---|
| P0-01 | Make S3 storage mandatory in production | P0 | `createStorage()` falls back to `LocalStorage` (`./uploads`) when `S3_BUCKET` is unset — single-instance, not durable, data loss risk | Remove local fallback in production; throw clear error if `S3_BUCKET` unset; require `REQUIRE_DURABLE_STORAGE=true` enforcement | `packages/storage/src/storage.ts` (`createStorage`, lines 192-200) | None | API refuses to start in production without `S3_BUCKET`; local storage only allowed when `NODE_ENV !== "production"` | Test that production boot fails without S3 config; test that dev still works with local | S |
| P0-02 | Remove stub LLM default; require provider key | P0 | `getProvider()` returns `StubProvider` with canned answers when no keys configured — silent wrong answers in dev/misconfigured environments | Require explicit LLM provider configuration; fail closed with clear error in all environments when no provider key; no silent stub fallback | `packages/models/src/index.ts` (`getProvider`, lines 454-469) | P0-01 | API boot fails with clear error when no LLM key configured; no canned responses returned | Test that `getProvider()` throws without keys; test that providers return real responses with keys | S |
| P0-03 | Implement MFA for firm users | P0 | No MFA for firm members/admins; owner console WebAuthn is stubbed/not implemented | Add TOTP/WebAuthn MFA enrollment and verification; enforce MFA for owner/admin roles; MFA challenge in session middleware | `packages/identity/` (new MFA module), `apps/api/src/middleware/session.ts`, `apps/web/app/(app)/settings/` | P0-01, P0-02 | Users can enroll MFA; MFA required for sensitive operations; sessions require MFA verification | MFA enroll/verify tests; session middleware MFA check tests | M |
| P0-04 | Add rate limiting middleware | P0 | No rate limiting; only IP allowlist exists; vulnerable to brute force, DoS, API cost abuse | Add per-user and per-endpoint rate limiting with Redis-backed counters; configurable limits; 429 responses | `apps/api/src/middleware/rate-limit.ts`, `apps/api/src/server.ts` | None | Rate limits enforced; 429 on excess; limits configurable per workspace | Rate limit tests; 429 response tests | M |
| P0-05 | Audit RLS policies for complete coverage | P1 | RLS is secondary line; depth of coverage unverified; application bugs could leak data | Review all RLS policies; ensure every table enforces `workspace_id` isolation; add missing policies; test cross-tenant queries return empty | `packages/db/migrations/0001_extensions_and_rls.sql`, `packages/db/tests/rls.test.ts` | P0-01 | All core tables have RLS policies; cross-tenant SQL queries return no rows | RLS negative tests (user A cannot query user B's rows via raw SQL) | M |

---

## PHASE 1: CORE PRODUCT GAPS

**Goal:** Close major Harvey feature gaps that block core legal workflows.

| Task ID | Description | Priority | Current Problem | Proposed Solution | Files/Modules Affected | Dependencies | Acceptance Criteria | Tests | Complexity |
|---|---|---|---|---|---|---|---|---|---|
| P1-06 | Legal research module (case law, statutes, regulations) | P1 | No legal research capability; retrieval is document-only | Add legal research API routes; integrate legal database connectors (LexisNexis, EDGAR, etc. as configurable connectors); jurisdiction model; research memoranda output | `apps/api/src/modules/legal-research/` (new), `packages/db/src/schema/` (new tables), `packages/retrieval/` (extend) | P0-04 | Users can search legal sources; results include citations to cases/statutes; jurisdiction filtering works | Legal research tests; source verification tests | L |
| P1-07 | OCR for scanned documents | P1 | No OCR; scanned PDFs produce empty text; `[ocr required:` prefix exists but no handler | Integrate OCR (Tesseract or cloud Textract); OCR job in worker pipeline; OCR text flows into chunking+embedding | `apps/worker/src/handlers/ocr-document.ts` (new), `apps/api/src/modules/documents/` | P0-01 (S3 storage) | Scanned PDFs produce searchable text; OCR status tracked; OCR errors surfaced | OCR extraction tests; error handling tests | M |
| P1-08 | XLSX/PPTX/email parsing | P1 | Only PDF/DOCX/text/JSON supported; binary fallback for everything else | Add parsers for XLSX (sheetjs), PPTX, email (EML/MSG); register in `extractTextFromBuffer()` | `apps/api/src/modules/documents/extract.ts` (or `matters.routes.ts`) | None | XLSX/PPTX/email uploads produce extractable text; correct page/cell counts | File parsing tests per format | M |
| P1-09 | Virus/malware scanning | P1 | No scanning on upload; malicious files stored | Integrate ClamAV or cloud scan; scan on upload before storage; quarantine infected files | `apps/api/src/modules/documents/` (scan middleware), worker scan job | P0-01 (S3) | Uploaded files scanned; infected files rejected/quarantined; audit event on scan | Virus scan tests; clean/infected file tests | M |
| P1-10 | DMS two-way sync (iManage, NetDocuments) | P1 | Import only; no write-back; no permission inheritance from DMS | Build two-way sync connectors; webhook handling for DMS changes; permission mapping from DMS ACLs to Harvey matter ACLs | `apps/api/src/modules/imanage/` (new), `apps/api/src/modules/netdocuments/` (extend), `apps/worker/src/handlers/sync-dms.ts` | P0-01 | Documents sync both ways; DMS permission changes reflected in Harvey; conflict resolution | Sync tests; conflict resolution tests | L |
| P1-11 | Microsoft 365 integrations (Word, Outlook, Teams, SharePoint, OneDrive) | P1 | Routes exist but no real Graph/OAuth integration; knowledge connectors use cached fallback | Implement real OAuth2 token storage/refresh; Microsoft Graph API clients; Word add-in manifest; Outlook add-in; Teams/SharePoint/OneDrive connectors | `apps/api/src/modules/outlook/` (extend), new `microsoft365/` module, token storage table | P0-04 (rate limiting for OAuth) | Real OAuth flow; tokens stored and refreshed; Graph API calls succeed | OAuth tests; Graph API mock tests | L |
| P1-12 | Gmail/Google Drive (real OAuth) | P1 | `queryGmail()`/`queryGoogleDrive()` use cached fallback, not real API | Implement Google OAuth2; token storage; Google API clients; replace cached fallback with real calls | `packages/storage/` (token table), `apps/api/src/modules/google/` (new) | P0-04 | Real Google API calls; token refresh works; cached fallback removed | Google OAuth tests; API mock tests | M |

---

## PHASE 2: AI CAPABILITIES AND WORKFLOW MATURITY

**Goal:** Make the AI architecture production-grade with model routing, evaluation, cost controls, and advanced agent/workflow features.

| Task ID | Description | Priority | Current Problem | Proposed Solution | Files/Modules Affected | Dependencies | Acceptance Criteria | Tests | Complexity |
|---|---|---|---|---|---|---|---|---|---|
| P2-13 | Model routing and fallback | P1 | No model routing; single provider by priority; no fallback; runner hardcodes `model: "stub"` | Implement model routing by task/cost/latency; fallback chains; fix runner to use configured model; model catalogue UI | `packages/models/src/index.ts` (routing), `packages/runner/src/index.ts` (fix model hardcoding), `apps/web/app/(app)/admin/models/` | P0-02 | Agent/workflow runs use configured provider; fallback on provider failure; model selection per task | Model routing tests; fallback tests; runner model test | M |
| P2-14 | Prompt versioning and evaluation | P2 | Prompts are inline strings; no versioning; no evaluation framework | Prompt store with versions; prompt evaluation (golden sets); A/B testing; rollback | `packages/db/src/schema/` (prompt table), new `packages/prompts/`, `evals/` (extend) | None | Prompts versioned; evaluations run in CI; rollback supported | Prompt versioning tests; eval tests | M |
| P2-15 | AI cost controls | P2 | No cost calculation; `run.cost` never populated; no spend caps | Cost calculation from token counts; per-workspace spend caps; cost alerts; cost dashboard | `packages/db/src/schema/` (cost tables), `apps/api/src/modules/usage/`, `apps/web/app/(app)/admin/` | None | Costs calculated per query/run; spend caps enforced; cost visible in admin | Cost calculation tests; cap enforcement tests | M |
| P2-16 | Structured output validation | P2 | No JSON schema validation of LLM output | JSON schema validation for agent/workflow outputs; structured output mode in provider interface | `packages/models/src/index.ts` (schema param), `packages/runner/src/index.ts` | None | LLM output validated against schema; invalid output rejected/repaired | Structured output tests | S |
| P2-17 | Hallucination mitigation beyond citations | P1 | No claim verification; no quote/pin-cite validation; Cite Check missing | Claim verification (NLI-based); quote verification against source text; Cite Check feature (verify/needs-review/issue-found) | `apps/api/src/modules/cite-check/` (new), `packages/retrieval/` (extend) | P2-14 | Claims verified against sources; quotes checked; Cite Check UI | Claim verification tests; quote matching tests | L |
| P2-18 | AI observability | P2 | No OpenTelemetry; no Langfuse; no LLM call tracing | OpenTelemetry integration; LLM call spans; token/cost tracing; correlation with business events | `packages/shared/src/logger.ts` (extend), new tracing package | None | LLM calls traced; tokens/cost correlated with trace_id; traces exportable | Tracing tests | M |
| P2-19 | Multi-agent orchestration | P1 | Single agent per run; no agent delegation or collaboration | Multi-agent workflow; agent delegation; shared state between agents; swarm patterns | `packages/runner/src/index.ts` (extend), `packages/db/src/schema/run.ts` (extend) | P2-13 | Multiple agents collaborate on a task; shared context; delegation trace | Multi-agent tests | L |
| P2-20 | Visual agent builder | P2 | Agent CRUD exists but no visual builder UI | Agent builder UI: step rail, instructions form, tool selection, config editor | `apps/web/app/(app)/agents/new/`, `apps/web/app/(app)/agents/[id]/edit/` | None | Visual agent builder; agent config saved; tools selectable | UI tests (Playwright) | L |
| P2-21 | Visual workflow builder | P2 | JSONB definition only; no visual builder | Workflow builder UI: drag/drop steps, conditional logic, branching, parallel execution | `apps/web/app/(app)/workflows/new/`, `apps/web/app/(app)/workflows/[id]/edit/` | P2-20 (shared builder patterns) | Visual workflow builder; conditional/parallel steps; definition saved | UI tests | L |
| P2-22 | Workflow conditional logic, branching, loops, parallel | P2 | Sequential step execution only | Add conditions, branches, loops, parallel steps to `executeRun()` engine | `packages/runner/src/index.ts` | P2-21 | Complex workflows with conditions/loops/parallel execute correctly | Workflow logic tests | L |

---

## PHASE 3: ENTERPRISE INTEGRATIONS AND GOVERNANCE

**Goal:** Enterprise-grade administration, compliance, and integration depth.

| Task ID | Description | Priority | Current Problem | Proposed Solution | Files/Modules Affected | Dependencies | Acceptance Criteria | Tests | Complexity |
|---|---|---|---|---|---|---|---|---|---|
| P3-23 | Billing and subscription management | P1 | `plan`/`entitlement` tables exist but no billing API or Stripe integration | Stripe integration; subscription plans; entitlement enforcement; invoicing | `apps/api/src/modules/billing/` (new), `packages/db/src/schema/` (extend), `apps/web/app/(app)/admin/` | P0-04 | Plans created; subscriptions managed; entitlements enforced | Billing tests; entitlement tests | L |
| P3-24 | SCIM v2 implementation depth | P1 | Routes registered but implementation unverified | Full SCIM v2 server (Users, Groups endpoints); provisioning/deprovisioning; group sync | `apps/api/src/modules/scim/` | None | SCIM endpoints functional; user/group sync works | SCIM conformance tests | M |
| P3-25 | SAML SSO | P1 | Only OIDC supported; Harvey lists SAML | SAML provider integration; metadata exchange; ACS endpoint | `apps/api/src/modules/auth/` (extend) | None | SAML login works; metadata exchange; ACS handles responses | SAML flow tests | M |
| P3-26 | Usage analytics and AI cost dashboard | P2 | `usageEvent`/`usageRollup` tables exist but no firm-facing analytics | Analytics queries; usage dashboards; AI cost tracking; ROI reports | `apps/api/src/modules/analytics/` (new), `apps/web/app/(app)/admin-firm/` | P2-15 | Usage dashboards show adoption, cost, productivity; reports generatable | Analytics tests | M |
| P3-27 | Data export controls (full data export) | P2 | Document/review-table export only; no full workspace/user data export | Full data export (GDPR/CCPA subject access); all user data in portable format | `apps/api/src/modules/exports/` (extend) | None | Full data export endpoint; portable format (JSON/CSV) | Export tests | M |
| P3-28 | Audit log export and SIEM integration | P2 | Audit events written but not exportable | Audit export endpoint; SIEM webhook; audit integrity (hash chaining) | `apps/api/src/modules/admin/audit/` (extend) | None | Audit logs exportable; SIEM integration; tamper-evident | Audit export tests | M |
| P3-29 | API key authentication (service-to-service) | P2 | Session-only auth; no API keys for server-to-service | API key management; scoped API keys; rate limits per key | `apps/api/src/modules/auth/api-keys/` (new), `packages/db/src/schema/api_key.ts` | P0-04 | API keys created; scoped permissions; rate-limited | API key tests | M |
| P3-30 | REST API OpenAPI spec + generated client | P2 | Hand-written API client; no OpenAPI spec | OpenAPI spec generation; typed client generation; replace hand-written fetch | `apps/api/src/openapi.ts`, `apps/web/lib/api-client.ts` (replace) | None | OpenAPI spec served; client generated; types match schemas | Client type tests | M |

---

## PHASE 4: ADVANCED FEATURES AND OPTIMIZATION

**Goal:** Advanced capabilities, mobile parity, and production optimization.

| Task ID | Description | Priority | Current Problem | Proposed Solution | Files/Modules Affected | Dependencies | Acceptance Criteria | Tests | Complexity |
|---|---|---|---|---|---|---|---|---|---|
| P4-31 | Mobile app feature parity | P2 | Expo app exists but parity with web unverified; no mobile auth/scanning/voice/push/offline | Mobile authentication; conversation sync; document viewing/scanning; voice prompts; push notifications; offline queue | `apps/mobile/` | P0-03 (MFA), P1-11 (OAuth) | Mobile app matches core web features; offline queue works; push notifications delivered | Mobile E2E tests | XL |
| P4-32 | Mobile document scanning | P3 | No mobile scanning | Camera integration; document image upload; OCR on device/cloud | `apps/mobile/` | P1-07 (OCR) | Documents scanned from mobile; OCR'd text extracted | Scanning tests | M |
| P4-33 | Comments and annotations | P2 | No comment/annotation table | Comment threading; annotations on documents; activity feed | `packages/db/src/schema/comment.ts` (new), `apps/api/src/modules/comments/` | None | Comments on documents; threaded replies; activity history | Comment tests | M |
| P4-34 | @mentions and notifications | P3 | No mention system | @mention in comments/review tables; notification center; email notifications | `apps/api/src/modules/notifications/` (new) | P4-33 | Mentions trigger notifications; notification center | Notification tests | M |
| P4-35 | Performance optimization | P3 | No load testing; no caching; unbounded queues | Query optimization; caching layer; queue backpressure; connection pool tuning | Multiple packages | None | P95 latency < 500ms for common operations; queue depth monitored | Load tests | L |
| P4-36 | MCP integration | P2 | No Model Context Protocol support | MCP client; tool proxy for MCP servers; MCP tool registry | New `packages/mcp/` | P2-13 | MCP servers connect; tools available to agents | MCP tests | L |

---

## IMPLEMENTATION SEQUENCE SUMMARY

**Recommended order:**

1. **Phase 0 (weeks 1-4):** P0-01 through P0-05 — Security foundation. Do not deploy to enterprise customers without these.
2. **Phase 1 (weeks 5-12):** P1-06 through P1-12 — Core product gaps. Legal research, OCR, file parsing, virus scanning, DMS sync, Microsoft 365.
3. **Phase 2 (weeks 13-24):** P2-13 through P2-22 — AI maturity. Model routing, prompts, cost, structured output, hallucination mitigation, observability, multi-agent, visual builders.
4. **Phase 3 (weeks 25-36):** P3-23 through P3-30 — Enterprise governance. Billing, SCIM, SAML, analytics, export, audit export, API keys, OpenAPI client.
5. **Phase 4 (weeks 37-52):** P4-31 through P4-36 — Advanced features. Mobile, scanning, comments, notifications, performance, MCP.

**Critical path:** P0-01 → P0-02 → P0-03 → P0-04 → P0-05 → P1-06 (legal research) → P2-13 (model routing) → P3-23 (billing).

---

## WHAT SHOULD NOT BE REWRITTEN

The following existing implementations are sound and should be **preserved**, not rewritten:

1. **Permission model (`packages/permissions/`):** `can()`/`filter()` fail-closed pattern is correct. Keep and extend, don't replace.
2. **Audit system (`packages/audit/`):** Synchronous, append-only, trace_id correlated. Keep as-is.
3. **Request path middleware (trace, session, idempotency, ip-allowlist):** Well-designed; keep and add rate limiting.
4. **Retrieval pipeline (`packages/retrieval/`):** Hybrid + RRF + lexical rerank is a solid foundation. Enhance with reranking model, don't replace.
5. **Document ingestion pipeline (upload → extract → chunk → embed):** Correct architecture. Add OCR, virus scan, dedup on top.
6. **Approval gates (`approval` table + runner integration):** Human-in-the-loop is correctly implemented. Keep.
7. **Tool registry (`packages/tools/`):** Clean `ToolDefinition` interface. Extend with more tools, don't replace.
8. **Storage abstraction (`packages/storage/`):** Local + S3 factory pattern is good. Make S3 mandatory, don't replace.
9. **DB schema (31 migrations):** Well-structured with workspace_id on all tables, soft deletes, JSONB flexibility. Keep; add new migrations, don't edit existing.
10. **SSE streaming endpoints:** Thread and run streaming work correctly. Keep.

---

## WHAT SHOULD BE REWRITTEN OR SIGNIFICANTLY REWORKED

1. **`packages/models/src/index.ts` `getProvider()`:** Remove stub default; add model routing and fallback chains.
2. **`packages/runner/src/index.ts`:** Fix hardcoded `model: "stub"`; add multi-agent support, conditional/parallel steps.
3. **`apps/api/src/middleware/policy.ts`:** Replace coarse hardcoded route list with declarative route-level authorization metadata.
4. **`apps/api/src/modules/documents/extract.ts`:** Add OCR, XLSX, PPTX, email parsers; virus scan hook.
5. **`packages/storage/src/storage.ts`:** Remove local fallback in production.
6. **Route handler files >1000 lines:** `matters.routes.ts`, `agents.routes.ts`, `threads.routes.ts`, `review-tables.routes.ts` — extract business logic into service layer.

---

## ESTIMATED TOTAL EFFORT

| Phase | Tasks | Estimated Duration |
|---|---|---|
| Phase 0 | 5 tasks | 4 weeks |
| Phase 1 | 7 tasks | 8 weeks |
| Phase 2 | 10 tasks | 12 weeks |
| Phase 3 | 8 tasks | 12 weeks |
| Phase 4 | 6 tasks | 16 weeks |
| **Total** | **36 tasks** | **~52 weeks (12 months)** |

**Team estimate:** 3-4 senior engineers + 1 QA engineer + 1 security engineer.