# 07_SECURITY_AND_GOVERNANCE_AUDIT.md

Security and Governance Audit
=============================

**Scope:** All authentication, authorization, data access, encryption, audit, and governance controls in the codebase.

**Evidence:** Direct source-code inspection of middleware, permissions package, database schemas, storage, identity, audit, and route authorization.

**Methodology:** Static analysis only. No destructive security testing, no access to real customer data, no credential exposure.

---

## 1. Authentication

### Strengths
- **OIDC authorization code flow:** Full flow with `sso/start` → IdP discovery → authorization → token exchange → JWKS verification → nonce check → session creation. State/nonce CSRF protection via httpOnly cookies. (`auth.routes.ts:47-177`)
- **httpOnly cookie sessions:** Session cookie is httpOnly, sameSite=lax, 7-day expiry, secure in production. (`auth.routes.ts:162-168`)
- **Trace ID on every auth event:** Every session creation audited with `traceId`. (`auth.routes.ts:171-175`)
- **JIT user provisioning:** Users created on first login with role derived from email prefix (owner/admin/client/member) in dev stub. (`auth.routes.ts:200-229`)
- **Session validation:** `getSession()` checks expiry, user status active, user not soft-deleted. (`packages/identity/src/session.ts:36-54`)
- **Session middleware:** Resolves session on every request, pins workspace + region, clears invalid cookies. (`apps/api/src/middleware/session.ts`)

### Weaknesses & Gaps

**P0 — No MFA for firm users:**
No TOTP, WebAuthn, or SMS MFA for firm members/admins. The owner console (separate deploy) has WebAuthn MFA tables (`ownerMfaCredential`, `ownerMfaChallenge`) but OWNER-CONSOLE.md §39 explicitly states "WebAuthn/hardware-key MFA is not implemented; the UI says so explicitly." This is a critical gap for a legal AI platform handling confidential documents.

**P1 — No SAML:** Only OIDC is supported. Harvey's security page lists SAML SSO as a capability. Enterprise customers often require SAML.

**P1 — Stub IdP in dev:** `POST /auth/session` creates sessions from any email without password verification. This is acceptable for dev but must be gated behind `NODE_ENV !== "production"`. Code shows production throws if OIDC not configured, but the stub path is always available.

**P2 — Session fixation:** No session regeneration on privilege change or re-authentication.

**P2 — No password policies:** No password complexity, rotation, or breach checking (relevant if password auth is ever added).

**P2 — No device/session management UI:** Users cannot view or revoke active sessions.

---

## 2. Authorization & Access Control

### Strengths
- **Permissions resolve before retrieval:** `filter()` computes permitted document/matter set before any search. No post-filtering. (`packages/permissions/src/filter.ts:170-248`)
- **Fail-closed:** `can()` and `filter()` return `false`/`[]` on any error, unknown resource type, missing workspace, or DB failure. (`packages/permissions/src/can.ts:26-28`, `filter.ts:174-175,245-248`)
- **404-not-403 existence concealment:** Matters/documents return 404 when caller lacks permission, preventing existence leaks. (`matters.routes.ts:244-248`, `documents.routes.ts:363-364`)
- **Matter-level ACLs:** `matterAcl` with view/edit/manage levels. (`packages/db/src/schema/matter.ts:29-39`)
- **Group-based access:** `group`, `groupMember` tables; ACLs can reference groups. (`packages/permissions/src/filter.ts:52-76`)
- **Ethical walls:** `matterWall` and `clientMatterWall` exclude walled matters/documents from all access paths including counts. (`packages/permissions/src/filter.ts:105-125`, `187-241`)
- **Document-level authorization:** `filter()` on document type checks matter ACLs + shared space access + client-matter walls. (`packages/permissions/src/filter.ts:187-241`)
- **Tool-level authorization:** Each tool checks `can()` before executing. (`packages/tools/src/index.ts` — every tool)
- **Guest restrictions:** `policy.ts` restricts guest role to read-only on specific routes. (`apps/api/src/middleware/policy.ts:11-27`)
- **Optimistic concurrency:** `If-Match` on document and review table versions prevents lost updates. (`documents.routes.ts:187-200`, `review-tables.routes.ts:134-147`)

### Weaknesses & Gaps

**P0 — No MFA** (covered in Authentication).

**P1 — RLS is secondary, not primary:**
Permissions are enforced in application code (`can()`/`filter()`). RLS exists as "second line of defence" per AGENTS.md §1 non-negotiable rule #6, but the depth of RLS policy coverage is unverified. If application code has a bug, RLS may not catch it. **Recommendation: audit RLS policies cover all tables and enforce workspace_id isolation.**

**P1 — No rate limiting:**
No per-user or per-endpoint rate limiting middleware. Only IP allowlist exists. Vulnerable to brute force, DoS, and API cost abuse. `rate-limit.ts` is listed as unused placeholder in AGENTS.md.

**P2 — Coarse policy middleware:**
`policy.ts` protects only 6 routes with a hardcoded list. Most authorization is duplicated per-route across 30+ route files. Increases risk of missed authorization checks on new routes.

**P2 — `can()` catches all errors and returns false:**
`can.ts:40-43` catches all errors and returns false (fail-closed). This is correct for security but hides DB outages as authorization failures, making debugging difficult and potentially causing false "access denied" to users.

**P2 — No just-in-time elevation:**
No step-up authentication for sensitive operations (delete, export, ACL changes).

**P2 — Role derived from email prefix in dev:**
`auth.routes.ts:204-207` derives role from email local part (owner/admin/client/member). This is a dev convenience that could be dangerous if the stub path is reachable in production.

---

## 3. Ethical Walls

### Strengths
- **Matter walls:** `matterWall` table blocks access to walled matters for specific users/groups.
- **Client-matter walls:** `clientMatterWall` blocks access to documents tagged with walled client matters, regardless of matter access.
- **Filter-level enforcement:** Walls checked in `permittedMatterIds()` and `walledClientMatterIds()`, applied to both matter and document queries.
- **NULL-safe:** Uses `isNull(document.clientMatterId) OR notInArray(...)` to avoid SQL NULL comparison issues (untagged documents remain visible). (`packages/permissions/src/filter.ts:190-192`)

### Gaps
- **Wall management UI:** `/admin/client-matters` page exists but depth unverified.
- **No wall inheritance from DMS:** Harvey lists "ethical-wall synchronization with iManage" — not implemented (import-only DMS).
- **No wall conflict detection:** No warning when adding a user to a matter that conflicts with an existing wall.

---

## 4. Data Security

### Encryption
**P2 — No application-level encryption:**
No field-level or document-level encryption. Encryption at rest depends on infrastructure (Postgres TDE, S3 SSE) which is not configured in code.

**P2 — No key management:**
No integration with AWS KMS, HashiCorp Vault, or Azure Key Vault. Secrets are environment variables.

**P2 — Secret management:**
`NEXTAUTH_SECRET`, `OIDC_CLIENT_SECRET`, `SCIM_BEARER_TOKEN`, `S3_SECRET_ACCESS_KEY` all as env vars. No rotation mechanism.

### Storage
**P0 — Local filesystem fallback in production:**
`packages/storage/src/storage.ts:192-200` — `createStorage()` falls back to `LocalStorage` (`./uploads`) when `S3_BUCKET` is unset, with only a warning log. This is single-instance only, not durable, and not shared across API instances. **PRODUCTION DATA LOSS RISK.**

### Transmission
**ARCH RISK — TLS not enforced in code:**
HTTPS/TLS is a deployment concern, not enforced in application code. No HSTS, no TLS-only cookie enforcement beyond `secure: process.env.NODE_ENV === "production"`.

---

## 5. Audit Logging

### Strengths
- **Synchronous, append-only:** `packages/audit/src/write.ts` — failed insert throws and fails the request. Losing an audit event is treated as P1 incident.
- **Trace ID correlation:** Every audit event carries `traceId` matching the HTTP request `x-trace-id`.
- **Comprehensive action types:** ~60 audit actions covering auth, workspaces, matters, documents, threads, retrieval, model, tools, jobs, workflows, agents, review tables, exports, admin, spaces. (`packages/audit/src/index.ts`)
- **Audit on every write:** Matters, documents, threads, agents, workflows, review tables, exports, approvals all call `audit()` on mutations.
- **Idempotency replay audited:** Replay attempts are audited. (`apps/api/src/middleware/idempotency.ts:100-128`)

### Gaps
- **No audit export:** No endpoint to export audit logs for SIEM integration.
- **No audit integrity:** No hash chaining or signing of audit records to prevent tampering.
- **No real-time alerting:** No alerting on suspicious audit patterns (e.g., bulk downloads, access outside hours).
- **Read paths not fully audited:** Document reads and retrieval queries are audited in some paths but not consistently across all modules (e.g., `GET /documents/:id` does not audit the read; only draft views do).

---

## 6. Data Retention & Deletion

### Strengths
- **Retention policies:** `retentionPolicy` table with workspace/matter/client-matter scoping, most-specific-wins. (`packages/db/src/schema/retention.ts`)
- **Deletion blocking:** `resolveEffectiveRetention()` blocks deletion within retention window or under litigation hold. (`documents.routes.ts:455-513`)
- **Litigation hold:** `workspaceConfig.dataRetention.litigation_hold` as secondary gate.
- **Soft deletes:** `deletedAt` on core tables; data recoverable.
- **Audit never deleted:** Audit rows have no `deletedAt`.

### Gaps
- **No cryptographic erasure:** Soft-deleted data remains on disk/storage.
- **No automated retention enforcement:** No background job to permanently delete expired documents; deletion is only blocked, not auto-enforced.
- **No data export for subject access requests:** No mechanism to export all data for a user (GDPR/CCPA).

---

## 7. AI Security

### Gaps
**P1 — No prompt injection controls:**
LLM output flows directly to users without scanning for prompt injection, exfiltration attempts, or malicious instructions embedded in retrieved documents.

**P1 — No data exfiltration prevention:**
No controls to prevent the LLM from being instructed to email, export, or transmit confidential data. Tools can create drafts and update review tables, but no outbound data exfiltration scanning.

**P2 — Tool results in model context:**
Tool outputs (document text, search results) are injected directly into the LLM context. A malicious document could contain prompt injection targeting the assistant.

**P2 — No model provider data policy enforcement:**
No technical enforcement of Zero Data Retention or no-training commitments. These are contractual, not enforced in code.

**P2 — No RAG access-control at tool level beyond `can()`:**
Tools check `can()` but there's no additional AI-specific authorization (e.g., "this tool can only be used in synthesis mode, not extraction mode").

---

## 8. Connector & Integration Security

### Strengths
- **Connector gating:** Knowledge connectors (Gmail/Drive/Teams) require admin-enabled `workspaceConnector` row before returning anything. (`threads/knowledge-connectors.ts` per HANDOFF doc)
- **Disabled connectors never suggested:** Agent nudges exclude disabled connectors. (`docs/HANDOFF-UI-PARITY-AND-FEATURES.md §152-161`)

### Gaps
- **No real OAuth:** Knowledge connectors use cached fallback, not real Microsoft/Google OAuth tokens. No token storage or refresh.
- **Import-only DMS:** No two-way sync means no permission inheritance from DMS to Harvey. DMS permissions must be re-established in Harvey ACLs.
- **No webhook signature verification:** No webhook endpoints exist, but if added, no signature verification pattern is established.

---

## 9. Infrastructure Security

### Gaps
**ARCH RISK — No network-level controls in code:**
IP allowlist exists but is per-workspace and optional. No WAF, no DDoS protection, no VPC isolation configured in code.

**ARCH RISK — No backup/recovery in code:**
No backup configuration, no point-in-time recovery, no disaster recovery runbooks in code.

**ARCH RISK — No secrets rotation:**
No secret rotation mechanism for API keys, database credentials, or signing keys.

---

## 10. Compliance & Certifications

### Gaps
**P3 — No certification evidence:**
No SOC 2 Type II, ISO 27001, ISO 27701, ISO 42001, AIUC-1, CCPA, or GDPR evidence in the repository. These are organizational but should be tracked.

**P3 — No independent audit results:**
No evidence of external security testing (Schellman, NCC Group, Bishop Fox as Harvey lists).

---

## 11. Critical Vulnerabilities Summary

| # | Vulnerability | Severity | Location | Evidence |
|---|---|---|---|---|
| 1 | No MFA for firm users | P0 | `packages/identity/` — no MFA implementation | OWNER-CONSOLE.md §39 |
| 2 | Local storage fallback in production | P0 | `packages/storage/src/storage.ts:192-200` | Falls back to `LocalStorage` when `S3_BUCKET` unset |
| 3 | Stub LLM silent default | P0/P1 | `packages/models/src/index.ts:454-469` | Returns `StubProvider` with canned answers when no keys |
| 4 | No rate limiting | P1 | `apps/api/src/middleware/` — no rate-limit middleware | `rate-limit.ts` unused placeholder |
| 5 | RLS secondary, unverified | P1 | `packages/db/migrations/0001_extensions_and_rls.sql` | Application code is first line; RLS depth unverified |
| 6 | No prompt injection controls | P1 | No code for prompt injection detection | No source found |
| 7 | No data exfiltration prevention | P1 | No code for exfiltration scanning | No source found |
| 8 | No SAML (OIDC only) | P1 | `apps/api/src/modules/auth/auth.routes.ts` | OIDC flow only |
| 9 | Dev role derivation from email | P2 | `auth.routes.ts:204-207` | Role from email local part |

---

## Security Rating Summary

| Domain | Rating |
|---|---|
| Authentication | GOOD (OIDC, httpOnly sessions, trace IDs) |
| Authorization | GOOD (fail-closed, permission-before-retrieval, 404-not-403) |
| Ethical walls | GOOD (matter + client-matter walls) |
| Audit logging | GOOD (synchronous, append-only, comprehensive) |
| Data retention | GOOD (policies, holds, soft deletes) |
| MFA | MISSING (critical gap) |
| Encryption at rest | MISSING (depends on infra) |
| Key management | MISSING |
| Rate limiting | MISSING |
| Prompt injection | MISSING |
| Data exfiltration | MISSING |
| Storage durability | CRITICAL RISK (local fallback) |
| AI model safety | CRITICAL RISK (stub default) |

**Overall: The authorization and audit foundations are strong, but critical security gaps exist in MFA, storage durability, model safety, rate limiting, and AI-specific threat controls. These must be addressed before enterprise deployment.**