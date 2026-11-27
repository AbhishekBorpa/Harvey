# 09_INTEGRATION_AUDIT.md

Integration Audit
=================

**Scope:** All internal and external integrations in the codebase.

**Evidence:** Direct source-code inspection of connector modules, knowledge connectors, storage, identity, models, and routes.

---

## 1. Existing Integrations

### 1.1 Object Storage (Local + S3-compatible)
**Location:** `packages/storage/src/storage.ts`  
**Status:** IMPLEMENTED  
**Details:** `LocalStorage` (filesystem, dev) and `S3Storage` (MinIO/AWS S3/R2, production) via `createStorage()` factory. S3 backend requires `S3_BUCKET` + credentials; falls back to local if unset (P0 risk — see security audit).  
**Authentication:** AWS access key/secret via env vars.  
**Sync mode:** N/A (storage, not sync).  
**Permission inheritance:** N/A.  
**Error handling:** `S3Storage` methods throw on AWS SDK errors; no retry at storage level (BullMQ job retry applies at queue level).  
**Audit:** Document upload/audit events recorded; storage operations not separately audited.

### 1.2 LLM Providers (Anthropic, OpenAI, Sarvam)
**Location:** `packages/models/src/index.ts`  
**Status:** PARTIALLY IMPLEMENTED  
**Details:** Four providers (Stub, Anthropic, OpenAI, Sarvam) with `complete()` and `stream()`. `getProvider()` selects by env priority.  
**Authentication:** API keys via env vars (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `SARVAM_API_KEY`).  
**Sync mode:** Streaming SSE.  
**Permission inheritance:** N/A (model calls inherit caller's session via retrieval scoping).  
**Error handling:** Providers throw on non-OK responses; no fallback between providers; no circuit breaker.  
**Audit:** `MODEL_COMPLETION` and `MODEL_STREAM` audit events with token counts.

### 1.3 Embeddings (OpenAI)
**Location:** `packages/models/src/index.ts:88-129`  
**Status:** PARTIALLY IMPLEMENTED  
**Details:** `text-embedding-3-small` via OpenAI embeddings API, batch size 64.  
**Authentication:** `OPENAI_API_KEY`.  
**Error handling:** Throws on API failure; retrieval degrades to keyword-only with warning log.

### 1.4 Translation (DeepL)
**Location:** `packages/models/src/index.ts:37-82`  
**Status:** PARTIALLY IMPLEMENTED  
**Details:** DeepL API v2 translate; deterministic stub fallback when `DEEPL_API_KEY` unset.  
**Authentication:** `DEEPL_API_KEY` (free or paid endpoint based on key suffix).

### 1.5 OIDC SSO
**Location:** `apps/api/src/modules/auth/auth.routes.ts`  
**Status:** IMPLEMENTED  
**Details:** Full authorization code flow with IdP discovery, JWKS verification, nonce check, state CSRF protection.  
**Authentication:** OIDC client ID/secret via env vars.  
**Sync mode:** N/A (auth).  
**Permission inheritance:** Session maps to workspace + user; roles derived.

### 1.6 SCIM v2
**Location:** `apps/api/src/modules/scim/`  
**Status:** UNVERIFIED  
**Details:** Routes registered at `/scim/v2`. Implementation depth not verified.  
**Authentication:** `SCIM_BEARER_TOKEN`.

### 1.7 Identity Sessions
**Location:** `packages/identity/src/session.ts`  
**Status:** IMPLEMENTED  
**Details:** Session create/get/delete with expiry, user active status, soft-delete checks.

### 1.8 BullMQ + Redis (Queue)
**Location:** `apps/worker/src/queues.ts`, `apps/worker/src/main.ts`  
**Status:** IMPLEMENTED  
**Details:** 7 queues (ingest-document, embed-chunks, run-workflow, run-agent, extract-review-table, trigger-scheduler, sync-dms).  
**Authentication:** Redis connection via `REDIS_URL`.  
**Error handling:** Worker event listeners for completed/failed; retry config on agent/workflow runs (3 attempts, exponential backoff).

### 1.9 DMS Import — Ansarada
**Location:** `apps/api/src/modules/ansarada/`  
**Status:** IMPLEMENTED (import only)  
**Details:** Data-room browser + selected-file import into matter Vault.  
**Authentication:** Provider-specific (depth unverified).  
**Sync mode:** Import only (one-way into Harvey).  
**Permission inheritance:** Imported documents get matter ACLs; ethical walls from client-matter tagging apply.  
**Error handling:** Audit events on import; errors logged.

### 1.10 DMS Import — NetDocuments
**Location:** `apps/api/src/modules/netdocuments/`  
**Status:** PARTIALLY IMPLEMENTED (import only)  
**Details:** Browse up to 200 files, bulk import with per-batch client-matter linking. 200-file cap enforced by Zod `.max(200)`.  
**Authentication:** NetDocuments OAuth (depth unverified).  
**Sync mode:** Import only.  
**Permission inheritance:** Client-matter tagging applies ethical walls immediately.

### 1.11 Knowledge Connectors (Gmail, Google Drive, Microsoft Teams)
**Location:** `apps/web/app/(app)/threads/knowledge-connectors.ts` (per HANDOFF doc)  
**Status:** PARTIALLY IMPLEMENTED (cached fallback)  
**Details:** `queryGmail()`, `queryGoogleDrive()`, `queryTeams()` return cited chunks via Microsoft Graph/Google APIs when tokens configured; otherwise cached fallback chunks.  
**Authentication:** Requires admin-enabled `workspaceConnector` row; real OAuth tokens not confirmed (cached fallback).  
**Sync mode:** Query-time search (no sync).  
**Permission inheritance:** Fail-closed — disabled connectors never suggested; explicit admin enablement required.  
**Error handling:** Fail-closed — returns nothing if not configured.

### 1.12 Outlook Add-in Routes
**Location:** `apps/api/src/modules/outlook/`  
**Status:** PARTIALLY IMPLEMENTED  
**Details:** Routes exist; `outlook-llm.test.ts` and `outlook-routes.test.ts` present. Microsoft Graph integration depth unverified.  
**Authentication:** Unverified.

---

## 2. Missing Integrations

| Integration | Harvey Benchmark | Our Status | Priority |
|---|---|---|---|
| Microsoft Word add-in | Proofreading, edits, redaction, redlining, Cite Check | Route exists; add-in manifest/backend unverified | P1 |
| Microsoft Outlook add-in | Email summarization, meeting prep, draft generation | Routes exist; Graph integration unverified | P1 |
| Microsoft Teams | Teams integration | `queryTeams()` cached fallback only | P1 |
| Microsoft SharePoint | SharePoint sync | Not implemented | P1 |
| Microsoft OneDrive | OneDrive sync | Not implemented | P1 |
| Gmail | Gmail search connector | `queryGmail()` cached fallback only | P1 |
| Google Drive | Drive search connector | `queryGoogleDrive()` cached fallback only | P1 |
| iManage | DMS two-way sync + ethical wall inheritance | Not implemented | P1 |
| NetDocuments | DMS two-way sync | Import only (one-way) | P1 |
| MCP (Model Context Protocol) | MCP server connections | Not implemented | P2 |
| REST API (developer) | REST API for automation | Fastify REST exists; no OpenAPI spec, no generated client, session-only auth | P2 |
| Aderant, Ironclad, Intapp, LexisNexis, Box, Jira | Various DMS/practice mgmt | Ansarada + NetDocuments import only | P2 |
| Legal research databases (Lexis, Westlaw, etc.) | Case law, statutes, regulations | Not implemented | P1 |
| Web search | Trusted web sources | Not implemented | P2 |
| Email (generic) | Email ingestion | Not implemented | P2 |
| Browser access | Browser-based Harvey | Not implemented | P3 |

---

## 3. Integration Authentication Analysis

| Integration | Auth Method | Token Storage | Token Refresh | Verified |
|---|---|---|---|---|
| S3 | Access key/secret | Env vars | N/A | Yes |
| Anthropic/OpenAI/Sarvam | API key | Env vars | N/A | Yes |
| DeepL | API key | Env vars | N/A | Yes |
| OIDC | Auth code + PKCE | httpOnly session cookie | Via IdP | Yes |
| SCIM | Bearer token | Env var | N/A | Unverified |
| Ansarada | Provider-specific | Unverified | Unverified | Unverified |
| NetDocuments | OAuth | Unverified | Unverified | Unverified |
| Gmail/Drive/Teams | OAuth (claimed) | Not confirmed (cached fallback) | Not confirmed | No |
| Outlook | Unverified | Unverified | Unverified | Unverified |

**Critical gap:** No OAuth token storage or refresh mechanism exists for Microsoft/Google integrations. Knowledge connectors use cached fallback, not real tokens.

---

## 4. Synchronization Analysis

| Integration | Direction | Real-time | Conflict Resolution | Permission Inheritance |
|---|---|---|---|---|
| S3 storage | Write/read | N/A | N/A | N/A |
| Ansarada import | One-way (into Harvey) | No (batch) | Hash dedupe | Matter ACLs applied |
| NetDocuments import | One-way (into Harvey) | No (batch) | 200-file cap | Client-matter tagging |
| Knowledge connectors | Query (search) | Yes (at query time) | N/A | Fail-closed; connector gating |
| DMS two-way sync | Two-way | Not implemented | Not implemented | Not implemented |

**Key gap:** No two-way DMS sync. Documents imported into Harvey are not written back to DMS, and DMS permission changes are not reflected in Harvey.

---

## 5. Permission Inheritance Analysis

| Integration | Inherits Source Permissions? | Mechanism |
|---|---|---|
| S3 | N/A (Harvey-owned storage) | N/A |
| Ansarada import | Partial | Matter ACLs applied on import; client-matter walls |
| NetDocuments import | Partial | Client-matter tagging applies ethical walls |
| Knowledge connectors | Yes (fail-closed) | `workspaceConnector` gating; disabled connectors excluded |
| Outlook | Unverified | Unverified |

**Gap:** No automatic permission inheritance from DMS. Admin must manually configure Harvey ACLs to match DMS permissions.

---

## 6. Error Handling Analysis

| Integration | Error Detection | User Notification | Retry | Dead Letter |
|---|---|---|---|---|
| S3 | AWS SDK throws | 500 error | No (at storage level) | No |
| LLM providers | Non-OK HTTP | SSE error event | No | No |
| Embeddings | Throws on failure | Degrades to keyword search | No | No |
| BullMQ jobs | Worker `failed` event | Job status failed | 3 attempts (agent/workflow) | No custom DLQ |
| DMS import | Errors logged | Audit event | No | No |
| Knowledge connectors | Fallback returns nothing | Silent degradation | No | No |

**Gap:** No dead-letter queue configuration. No automatic retry for most integrations (except agent/workflow run jobs). No user notification for silent degradation (knowledge connectors).

---

## 7. Integration Priorities

| Priority | Integration | Reason |
|---|---|---|
| P0 | S3 storage (make mandatory) | Production data loss risk if local fallback used |
| P1 | Microsoft Word add-in | Core Harvey capability; legal drafting in-context |
| P1 | Microsoft Outlook add-in | Email-based legal work is a primary Harvey use case |
| P1 | Gmail/Google Drive (real OAuth) | Cached fallback is not production-ready |
| P1 | Microsoft Teams | Cached fallback is not production-ready |
| P1 | Legal research databases | Core Module 2 capability entirely missing |
| P1 | iManage/NetDocuments two-way sync | DMS synchronization is a key Vault capability |
| P2 | MCP | Modern integration standard; Harvey lists it |
| P2 | REST API OpenAPI client | Developer experience; Harvey has developer docs |
| P2 | Web search | Research capability |
| P3 | Aderant/Ironclad/Intapp/Box/Jira | Niche practice-management integrations |

---

## Integration Rating Summary

| Dimension | Rating |
|---|---|
| Storage | GOOD (abstraction + S3) but P0 risk on local fallback |
| LLM providers | GOOD (4 providers, streaming) |
| Auth (OIDC) | GOOD (full flow) |
| Queues (BullMQ) | GOOD (7 queues, retries) |
| DMS import | PARTIAL (import only, no two-way) |
| Knowledge connectors | PARTIAL (cached fallback, no real OAuth) |
| Microsoft 365 | PARTIAL (routes exist, integration unverified) |
| MCP | MISSING |
| REST API developer experience | PARTIAL (no OpenAPI, no generated client) |
| Legal research | MISSING |

**Overall: Integrations are well-architected (abstraction layers, factory patterns, fail-closed gating) but most external integrations are either unverified, cached-fallback only, or import-only. Real OAuth, two-way DMS sync, and MCP are significant gaps.**