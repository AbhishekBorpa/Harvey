# 12_OPENCODE_IMPLEMENTATION_PROMPTS.md

OpenCode Implementation Prompts
===============================

Each prompt below is a focused coding-agent task for closing a significant gap. Prompts preserve existing working functionality and avoid unnecessary rewrites.

Every prompt contains:
1. Existing implementation context
2. Exact gap
3. Expected behaviour
4. Required frontend changes
5. Required backend changes
6. Database changes, if needed
7. AI changes, if needed
8. Security requirements
9. API contracts
10. Error handling
11. Tests
12. Acceptance criteria

---

## PROMPT 1: P0-01 — Make S3 Storage Mandatory in Production

### 1. Existing implementation context
`packages/storage/src/storage.ts` provides `LocalStorage` (filesystem under `UPLOAD_DIR`/`./uploads`) and `S3Storage` (MinIO/AWS S3/R2). `createStorage()` falls back to `LocalStorage` when `S3_BUCKET` is unset, with only a `logger.warn` in production (lines 192-200). This is single-instance only, not durable, and risks data loss in multi-instance production.

### 2. Exact gap
Production can start with local filesystem storage, which is not shared across API instances and not durable. No enforcement exists to require `S3_BUCKET`.

### 3. Expected behaviour
- In production (`NODE_ENV === "production"`), `createStorage()` must throw a clear error if `S3_BUCKET` is not set (unless `REQUIRE_DURABLE_STORAGE` is explicitly `"false"`).
- In development, local storage remains the default.
- No silent fallback to local storage in production.

### 4. Required frontend changes
None.

### 5. Required backend changes
Modify `packages/storage/src/storage.ts` `createStorage()`:
- If `process.env.NODE_ENV === "production"` and `S3_BUCKET`/`S3_ENDPOINT` not set and `REQUIRE_DURABLE_STORAGE !== "false"`, throw `new Error("S3_BUCKET is required in production")`.
- Remove the `logger.warn` fallback path for production.
- Keep local storage for `NODE_ENV !== "production"`.

### 6. Database changes
None.

### 7. AI changes
None.

### 8. Security requirements
- Production data must be stored in a durable, shared object store.
- No silent degradation to non-shared storage.

### 9. API contracts
None (storage is internal; no API change).

### 10. Error handling
- Clear, actionable error message at boot.
- `deploy:check` (referenced in `docs/PRODUCTION.md`) should also verify S3 config.

### 11. Tests
- Test that `createStorage()` throws in production without `S3_BUCKET`.
- Test that `createStorage()` returns `LocalStorage` in development without `S3_BUCKET`.
- Test that `createStorage()` returns `S3Storage` when `S3_BUCKET` is set.

### 12. Acceptance criteria
- API refuses to start in production without `S3_BUCKET`.
- Dev environment continues to work with local storage.
- Clear error message names the missing env var.

---

## PROMPT 2: P0-02 — Remove Stub LLM Default; Require Provider Key

### 1. Existing implementation context
`packages/models/src/index.ts` `getProvider()` (lines 454-469) selects Anthropic → OpenAI → Sarvam → `StubProvider`. The `StubProvider` returns a canned response ("Based on the provided matter documents, the applicable terms are established in the record [1].") when no API keys are configured. In production it throws, but in dev it silently returns wrong answers.

Additionally, `packages/runner/src/index.ts` hardcodes `model: "stub"` in `provider.complete()` calls for workflow steps (line 318) and agent runs (line 444), ignoring the configured provider entirely.

### 2. Exact gap
- Silent stub fallback in non-production environments.
- Runner always uses stub model for agent/workflow execution regardless of configured provider.

### 3. Expected behaviour
- `getProvider()` throws a clear error when no LLM provider key is configured in ALL environments (no silent stub).
- `executeRun()` in the runner uses the configured provider's model, not hardcoded `"stub"`.
- No canned responses are ever returned to users.

### 4. Required frontend changes
None.

### 5. Required backend changes
- `packages/models/src/index.ts`: Remove the `StubProvider` fallback from `getProvider()`; throw `new Error("No LLM provider API key configured (ANTHROPIC_API_KEY, OPENAI_API_KEY, or SARVAM_API_KEY)")` in all environments. Keep `StubProvider` class but only for explicit test injection.
- `packages/runner/src/index.ts`: Replace `model: "stub"` with the configured model name from `getProvider().name` or env `DEFAULT_MODEL` in both workflow (line 318) and agent (line 444) paths.

### 6. Database changes
None.

### 7. AI changes
- Provider selection becomes mandatory.
- Runner uses real model for all LLM calls.

### 8. Security requirements
- No silent wrong answers; fail closed when model unavailable.

### 9. API contracts
None.

### 10. Error handling
- Clear error at boot or first LLM call if no provider configured.
- Provider errors propagate (no fallback to stub).

### 11. Tests
- Test that `getProvider()` throws without any API key.
- Test that `getProvider()` returns the correct provider when keys are set.
- Test that runner uses configured model (not "stub") for workflow/agent steps.
- Test that StubProvider is not used in production code paths.

### 12. Acceptance criteria
- No canned responses returned by the system.
- Agent and workflow runs use the configured LLM provider.
- Clear error when no provider key is set.

---

## PROMPT 3: P0-03 — Implement MFA for Firm Users

### 1. Existing implementation context
`packages/identity/src/session.ts` provides `StubIdentity` with session create/get/delete. The owner console (separate deploy) has `ownerMfaCredential` and `ownerMfaChallenge` tables but OWNER-CONSOLE.md §39 states WebAuthn MFA is not implemented. No MFA exists for firm members/admins. Authentication is session-only (OIDC or stub).

### 2. Exact gap
No MFA (TOTP/WebAuthn) for firm users. Critical for a legal AI platform handling confidential documents.

### 3. Expected behaviour
- Users can enroll MFA (TOTP or WebAuthn).
- MFA can be enforced per role (owner/admin required, member optional).
- Session middleware checks MFA status for enforced roles.
- MFA challenge/verification flow with audit logging.

### 4. Required frontend changes
- `apps/web/app/(app)/settings/`: MFA enrollment page (QR code for TOTP, security key registration).
- `apps/web/app/(app)/settings/`: MFA verification challenge page during login step-up.
- Sidebar settings nav: add "Security" or "MFA" item.

### 5. Required backend changes
- `packages/identity/`: New MFA module with TOTP (otpauth) and WebAuthn credential management.
- `apps/api/src/middleware/session.ts`: MFA status check; step-up challenge for enforced roles.
- `apps/api/src/modules/auth/`: MFA enroll/verify/challenge routes.
- `packages/db/src/schema/`: New `mfaCredential` and `mfaChallenge` tables (workspace-scoped).

### 6. Database changes
- `mfa_credential` table: id, workspace_id, user_id, type (totp/webauthn), credential_id, public_key, counter, created_at, updated_at.
- `mfa_challenge` table: id, workspace_id, user_id, challenge, expires_at, used_at.

### 7. AI changes
None.

### 8. Security requirements
- MFA credentials stored securely (public keys for WebAuthn, hashed secrets for TOTP).
- Challenges expire and are single-use.
- MFA enforcement audited.

### 9. API contracts
- `POST /auth/mfa/enroll` — start enrollment.
- `POST /auth/mfa/verify` — verify enrollment.
- `POST /auth/mfa/challenge` — create verification challenge.
- `POST /auth/mfa/respond` — respond to challenge.
- `GET /auth/mfa/status` — current MFA status.

### 10. Error handling
- Invalid TOTP code → 400 with clear message.
- Expired challenge → 410.
- MFA required but not enrolled → 403 with enrollment link.

### 11. Tests
- TOTP enroll/verify round-trip.
- WebAuthn credential registration (mock).
- Session middleware enforces MFA for owner/admin.
- Challenge expiration.

### 12. Acceptance criteria
- Users can enroll and verify MFA.
- Owner/admin roles require MFA.
- MFA status audited.
- No bypass of MFA for enforced roles.

---

## PROMPT 4: P0-04 — Add Rate Limiting Middleware

### 1. Existing implementation context
`apps/api/src/middleware/` contains `trace.ts`, `session.ts`, `policy.ts`, `idempotency.ts`, `ip-allowlist.ts`. No rate limiting middleware exists. `rate-limit.ts` is listed as an unused placeholder in AGENTS.md. Only IP allowlist (CIDR) provides network-level restriction.

### 2. Exact gap
No per-user or per-endpoint rate limiting. Vulnerable to brute force, DoS, and API cost abuse (especially LLM calls).

### 3. Expected behaviour
- Per-user rate limits (requests per minute/hour).
- Per-endpoint rate limits (stricter on LLM/streaming endpoints).
- 429 Too Many Responses with retry-after.
- Redis-backed counters (shared across API instances).
- Configurable limits per workspace.

### 4. Required frontend changes
- Handle 429 responses with retry-after in SSE streams and mutations.
- Show retry UI on rate-limited actions.

### 5. Required backend changes
- `apps/api/src/middleware/rate-limit.ts` (new): Redis-backed sliding-window or fixed-window counter.
- `apps/api/src/server.ts`: Register rate-limit middleware after session middleware.
- `packages/db/src/schema/workspace-config.ts`: Add `rate_limit` config (requests per minute, burst).

### 6. Database changes
- `workspaceConfig.rate_limit` JSONB field (extend existing table) or new `rateLimit` table.

### 7. AI changes
- Stricter limits on `/threads/:id/stream` (LLM endpoint).

### 8. Security requirements
- Rate limits prevent brute force and DoS.
- LLM endpoints have stricter limits to control cost.

### 9. API contracts
- `429` response with `Retry-After` header on rate limit exceeded.
- Rate limit headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.

### 10. Error handling
- 429 with JSON error body `{ error: { code: "rate_limited", message, trace_id, retry_after } }`.
- SSE stream rate limiting without breaking connection.

### 11. Tests
- Test rate limit enforcement (exceed limit → 429).
- Test rate limit headers.
- Test per-user isolation (user A's limit doesn't affect user B).
- Test retry-after value.

### 12. Acceptance criteria
- 429 returned when limit exceeded.
- Per-user and per-endpoint limits work.
- Redis-backed (shared across instances).
- Configurable per workspace.

---

## PROMPT 5: P1-06 — Legal Research Module (Case Law, Statutes, Regulations)

### 1. Existing implementation context
Retrieval (`packages/retrieval/src/index.ts`) is document-only: searches permission-scoped Vault documents via hybrid keyword + vector search. No legal research module exists. No case law, statutes, regulations, SEC, or web sources. No legal database integrations.

### 2. Exact gap
Module 2 (Legal Research) is entirely missing (0 of ~5 capabilities implemented).

### 3. Expected behaviour
- Users can search legal sources (case law, statutes, regulations) within their jurisdiction.
- Results include citations to cases/statutes with pin-point references.
- Jurisdiction filtering.
- Research memoranda output with citations.
- Source freshness indicators.

### 4. Required frontend changes
- `apps/web/app/(app)/research/` (new): Legal research page with query input, jurisdiction filter, source filters, results list with citations.
- Sidebar: add "Legal Research" nav item.

### 5. Required backend changes
- `apps/api/src/modules/legal-research/` (new): Routes for search, sources, jurisdictions, memoranda.
- Legal database connector interface (similar to knowledge connectors): `queryCaseLaw()`, `queryStatutes()`, `queryRegulations()`.
- `packages/db/src/schema/`: New `legalSource` table (source name, jurisdiction, type, coverage, last_updated).
- `packages/retrieval/`: Extend search to include legal sources (separate from document search).

### 6. Database changes
- `legal_source` table: id, workspace_id, name, type (case_law/statute/regulation/sec), jurisdiction, coverage_description, last_updated, enabled.
- `research_query` table (optional): id, workspace_id, user_id, query, jurisdiction, results_count, created_at.

### 7. AI changes
- Legal research prompts with citation format for cases/statutes.
- Citation verification for legal citations (pin-point check).

### 8. Security requirements
- Legal sources permission-scoped (workspace-level enabled sources).
- No leakage of research queries between workspaces.
- Source freshness: stale sources flagged.

### 9. API contracts
- `POST /legal-research/search` — query legal sources.
- `GET /legal-research/sources` — list enabled sources.
- `GET /legal-research/jurisdictions` — list jurisdictions.
- `POST /legal-research/memorandum` — generate research memo.

### 10. Error handling
- No sources enabled → clear message.
- External API failure → graceful degradation with warning.
- Citation verification failure → flag for review.

### 11. Tests
- Legal search returns results with citations.
- Jurisdiction filtering works.
- Source enabled/disabled respected.
- Citation format correct (case name, reporter, page).

### 12. Acceptance criteria
- Users can search case law/statutes/regulations.
- Results include verifiable citations.
- Jurisdiction filtering enforced.
- Research memoranda generated with citations.

---

## PROMPT 6: P1-07 — OCR for Scanned Documents

### 1. Existing implementation context
`apps/api/src/modules/documents/extract.ts` and `matters.routes.ts` `extractTextFromBuffer()` handle PDF (pdf-parse), DOCX (mammoth), text, JSON. Scanned PDFs produce empty text. `apps/worker/src/handlers/ingest-document.ts` has `[ocr required:` in `EXTRACTION_ERROR_PREFIXES` but no OCR handler.

### 2. Exact gap
No OCR for scanned documents. Scanned PDFs are stored but not searchable.

### 3. Expected behaviour
- Scanned PDFs are OCR'd during ingestion.
- OCR text flows into chunking + embedding pipeline.
- OCR status tracked on document.
- OCR errors surfaced to user.

### 4. Required frontend changes
- Document detail page: show OCR status (pending/completed/failed).
- Upload page: indicate OCR may take time for scanned files.

### 5. Required backend changes
- `apps/worker/src/handlers/ocr-document.ts` (new): OCR worker using Tesseract or cloud Textract.
- `apps/api/src/modules/documents/extract.ts`: Detect scanned PDF (no text from pdf-parse), route to OCR queue.
- `packages/db/src/schema/document.ts`: Add `ocr_status` and `ocr_completed_at` fields (or extend `status` enum).
- `apps/worker/src/queues.ts`: Add `ocr-document` queue.

### 6. Database changes
- `document.ocr_status` (pending/completed/failed) or new `ocr_jobs` table.

### 7. AI changes
- OCR text embedded like normal text (existing embedding pipeline handles it).

### 8. Security requirements
- OCR output subject to same permission controls as document text.
- OCR of confidential documents audited.

### 9. API contracts
- `GET /documents/:id/ocr-status` — OCR processing status.

### 10. Error handling
- OCR failure → document status "ocr_failed"; user can retry.
- OCR timeout → job retry with backoff.

### 11. Tests
- Scanned PDF produces searchable text after OCR.
- OCR status transitions (pending → completed/failed).
- OCR error retry.
- OCR text indexed for search.

### 12. Acceptance criteria
- Scanned PDFs are OCR'd and searchable.
- OCR status visible on document detail.
- Failed OCR can be retried.

---

## PROMPT 7: P2-13 — Model Routing and Fallback

### 1. Existing implementation context
`packages/models/src/index.ts` `getProvider()` selects by fixed priority (Anthropic → OpenAI → Sarvam → Stub). No routing by task/cost/latency. No fallback chains. `packages/runner/src/index.ts` hardcodes `model: "stub"` for agent/workflow steps.

### 2. Exact gap
No model routing, no fallback, runner ignores configured provider.

### 3. Expected behaviour
- Model routing by task type (drafting vs. summarization vs. research vs. simple Q&A).
- Fallback chain: if primary provider fails, try secondary.
- Runner uses configured provider, not hardcoded stub.
- Model selection visible in admin.

### 4. Required frontend changes
- `apps/web/app/(app)/admin/models/`: Model catalogue page (providers, models, routing rules, kill switches).
- Thread/settings: model selection per thread (optional).

### 5. Required backend changes
- `packages/models/src/index.ts`: Add `ModelRouter` class; route by task; fallback chain.
- `packages/runner/src/index.ts`: Use `getProvider().name` or configured model instead of `"stub"`.
- `apps/api/src/modules/admin/models/` (new): Model management routes.
- `packages/db/src/schema/owner.ts`: `routingRule` and `model` tables exist; wire them up.

### 6. Database changes
- Wire up existing `model` and `routingRule` tables (from `owner.ts` schema).

### 7. AI changes
- Model router with task-based selection.
- Fallback on provider failure.

### 8. Security requirements
- Model routing respects workspace model restrictions (if implemented).
- No model used without explicit configuration.

### 9. API contracts
- `GET /admin/models` — list models/providers.
- `POST /admin/models/routing` — set routing rules.
- `POST /admin/models/kill-switch` — disable a model/provider.

### 10. Error handling
- Provider failure → fallback to next in chain.
- All providers fail → clear error (no stub).
- Fallback audited.

### 11. Tests
- Model router selects correct model by task.
- Fallback chain works (primary fails → secondary used).
- All providers fail → error returned.
- Runner uses configured model.

### 12. Acceptance criteria
- No hardcoded "stub" in runner.
- Model routing by task works.
- Fallback on provider failure.
- Model catalogue in admin.

---

## PROMPT 8: P2-17 — Hallucination Mitigation and Cite Check

### 1. Existing implementation context
`enforceCitationGrounding()` in `threads.routes.ts` strips phantom citations and fails closed when no sources. `evals/eval-gate.ts` validates citation structure in CI. No claim verification, no quote/pin-cite validation, no Cite Check feature. Harvey's Cite Check is announced as Early Access.

### 2. Exact gap
No claim verification, no quote verification, no Cite Check. Citations are structurally validated but not verified against source text.

### 3. Expected behaviour
- Claims in LLM output verified against cited source text (NLI-based or exact match).
- Quotes verified: quoted text matches source document page.
- Cite Check: verify/needs-review/issue-found status per citation.
- Review cards inside documents showing citation verification results.

### 4. Required frontend changes
- `apps/web/app/(app)/cite-check/` (new): Cite Check page showing citations with verification status.
- Document viewer: citation review cards (verified/needs-review/issue-found).
- Review table cells: citation verification status.

### 5. Required backend changes
- `apps/api/src/modules/cite-check/` (new): Cite Check routes.
- Claim verification service: NLI model or exact-match checker.
- Quote verification: extract quoted text, match against source page text.
- `packages/db/src/schema/`: New `citationVerification` table (citation_id, status, verified_at, method).

### 6. Database changes
- `citation_verification` table: id, workspace_id, message_id, citation_index, document_id, page, status (verified/needs_review/issue_found), method, verified_at, notes.

### 7. AI changes
- Claim verification model or heuristic.
- Quote extraction and matching.

### 8. Security requirements
- Verification results audited.
- No verification data leaked between workspaces.

### 9. API contracts
- `POST /cite-check/verify` — verify citations in a message.
- `GET /cite-check/:messageId` — verification results.
- `PATCH /cite-check/:id` — set manual verification status.

### 10. Error handling
- Source text unavailable → status "needs_review".
- Verification model failure → graceful degradation with warning.

### 11. Tests
- Claim verification: supported claim → verified; unsupported → issue_found.
- Quote verification: matching quote → verified; mismatched → issue_found.
- Cite Check statuses persisted.
- Manual override works.

### 12. Acceptance criteria
- Claims verified against source text.
- Quotes checked for accuracy.
- Cite Check statuses (verified/needs-review/issue-found).
- Review cards in document viewer.

---

## PROMPT 9: P3-23 — Billing and Subscription Management

### 1. Existing implementation context
`packages/db/src/schema/owner.ts` has `plan`, `entitlement`, `tenantOverride`, `spendCap` tables but OWNER-CONSOLE.md §42 states these tables and APIs are not built. No billing API, no Stripe integration, no subscription management. Owner console has "Billing" tab but is fixture-driven only.

### 2. Exact gap
No billing or subscription system. Entitlement tables exist but are unused.

### 3. Expected behaviour
- Subscription plans (tiers, limits, pricing).
- Customer subscriptions with billing cycle.
- Entitlement enforcement (feature access based on plan).
- Invoicing and payment history.
- Spend caps with alerts.

### 4. Required frontend changes
- `apps/web/app/(app)/admin/billing/` (new): Billing page (plan, subscription, invoices, payment method).
- Owner console: billing tab backed by real API.

### 5. Required backend changes
- `apps/api/src/modules/billing/` (new): Stripe integration, subscription CRUD, invoices.
- Entitlement enforcement middleware: check plan entitlements before enabling features.
- `apps/api/src/modules/admin/` billing routes.

### 6. Database changes
- Wire up existing `plan`, `entitlement`, `tenantOverride`, `spendCap` tables.
- Add `subscription` table: id, workspace_id, plan_id, status, current_period_start/end, cancel_at_period_end.
- Add `invoice` table: id, workspace_id, subscription_id, amount, status, paid_at.

### 7. AI changes
- Model restrictions by plan (e.g., premium models only on higher tiers).

### 8. Security requirements
- Stripe webhook signature verification.
- Entitlement enforcement fail-closed.
- Billing data access restricted to admins/owners.

### 9. API contracts
- `GET /billing/subscription` — current subscription.
- `POST /billing/subscription` — create/update subscription.
- `GET /billing/invoices` — invoice history.
- `POST /billing/webhook` — Stripe webhook.
- `GET /billing/entitlements` — user/workspace entitlements.

### 10. Error handling
- Stripe errors → clear user message.
- Payment failure → subscription past due, feature access revoked.
- Webhook retry (Stripe handles retries).

### 11. Tests
- Subscription creation/update.
- Entitlement enforcement (feature blocked on free plan).
- Stripe webhook handling (signature verification).
- Spend cap enforcement.

### 12. Acceptance criteria
- Plans and subscriptions managed via API.
- Entitlements enforced (feature access by plan).
- Stripe integration with webhook verification.
- Spend caps enforced with alerts.

---

## PROMPT 10: P2-20 — Visual Agent Builder

### 1. Existing implementation context
Agent CRUD exists (`agent` table, `agents.routes.ts`, `agentTrigger`, tools). Agent builder UI route `/agents/new` and `/agents/[id]/edit` exist in the web app but visual builder depth is unverified. No step rail, no tool selection UI, no config editor.

### 2. Exact gap
No visual agent builder UI. Agent configuration is JSONB only, edited via raw forms if at all.

### 3. Expected behaviour
- Visual agent builder: step rail, instructions form, tool selection with descriptions, config editor (retrieval limit, output format).
- Agent preview/test before publishing.
- Agent versioning visible in UI.
- Agent sharing and permissions.

### 4. Required frontend changes
- `apps/web/app/(app)/agents/new/`: Agent builder page with step rail.
- `apps/web/app/(app)/agents/[id]/edit/`: Agent editor with tool selection, instructions, config.
- `apps/web/app/(app)/agents/[agentId]/`: Agent overview (stats, runs, config, versions).
- Tool selection from `/agents/tools` endpoint (already exists).

### 5. Required backend changes
None (existing agent CRUD and tools endpoints are sufficient). May need agent sharing permissions endpoint.

### 6. Database changes
None (existing `agent`, `agentTrigger`, `approval` tables sufficient).

### 7. AI changes
None (existing agent execution in runner is sufficient).

### 8. Security requirements
- Agent builder access: only workspace members can create agents in their workspace.
- Agent execution inherits caller's permissions.
- Mutating tools require approval (already implemented).

### 9. API contracts
- Existing `POST /agents`, `PATCH /agents/:id`, `GET /agents/:id`, `POST /agents/test`, `GET /agents/tools` suffice.
- Optional: `POST /agents/:id/share` for agent sharing.

### 10. Error handling
- Invalid agent config → 400 with validation errors.
- Tool not found → 404.
- Agent not found → 404.

### 11. Tests
- Agent creation via builder flow.
- Tool selection persisted in config.
- Agent test/dry-run returns output.
- Agent versioning on update.

### 12. Acceptance criteria
- Visual agent builder with step rail.
- Tool selection with descriptions.
- Agent preview before publishing.
- Agent versions visible.

---

## HOW TO USE THESE PROMPTS

Each prompt is designed to be handed to a coding agent (e.g., OpenCode) as a self-contained task. The agent should:

1. Read the referenced files to understand existing context.
2. Implement only the changes described; do not refactor unrelated code.
3. Add or extend tests per the "Tests" section.
4. Verify acceptance criteria before marking complete.
5. Preserve all existing functionality — no rewrites of working modules.

**Order of execution:** Follow the Phase 0 → Phase 1 → Phase 2 → Phase 3 → Phase 4 sequence from `11_PRIORITIZED_ROADMAP.md`. Phase 0 prompts (1-4) are blocking prerequisites for all later work.