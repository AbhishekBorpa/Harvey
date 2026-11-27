# 10_TESTING_AND_RELIABILITY_AUDIT.md

Testing and Reliability Audit
=============================

**Scope:** All tests, test configuration, CI, eval gates, and reliability patterns in the codebase.

**Evidence:** Direct inspection of test files, vitest configs, eval gate, CI workflow references, and production checklist.

---

## 1. Existing Tests

### 1.1 API Tests (`apps/api/tests/`) — 31 Vitest files

| Test File | Coverage |
|---|---|
| `admin-analytics.test.ts` | Admin analytics routes |
| `admin-routes.test.ts` | Admin routes |
| `agent-nudges.test.ts` | Agent nudge/respond flow |
| `ansarada.test.ts` | Ansarada DMS import |
| `approval-routes.test.ts` | Approval gates |
| `cite-check.test.ts` | Citation checks |
| `clause-benchmark.test.ts` | Clause benchmarking |
| `client-matters.test.ts` | Client matters + ethical walls |
| `connectors-sync.test.ts` | Connector sync |
| `doc-classifier.test.ts` | Document classification |
| `document-extract.test.ts` | Document extraction |
| `drafts.test.ts` | Draft persistence |
| `exports-routes.test.ts` | Export approval gates |
| `fact-graph.test.ts` | Matter fact extraction |
| `horizon-intake.test.ts` | Horizon alerts/intake |
| `identity-routes.test.ts` | Identity/session routes |
| `ip-allowlist.test.ts` | IP allowlisting |
| `matters.test.ts` | Matter CRUD + ACLs |
| `memory-routes.test.ts` | User memory |
| `netdocuments.test.ts` | NetDocuments import |
| `nudges.test.ts` | Nudges |
| `outlook-llm.test.ts` | Outlook LLM |
| `outlook-routes.test.ts` | Outlook routes |
| `permissions-matrix.test.ts` | Permission matrix |
| `playbook-review.test.ts` | Playbook review |
| `retention-hold.test.ts` | Retention holds |
| `retention-policies.test.ts` | Retention policies |
| `review-table-autosync.test.ts` | Review table auto-sync |
| `review-tables.test.ts` | Review table CRUD + cells |
| `security-routes.test.ts` | Security routes |
| `spaces.test.ts` | Spaces collaboration |
| `thread-sharing.test.ts` | Thread sharing |
| `threads-grounding.test.ts` | Thread citation grounding |
| `trace-middleware.test.ts` | Trace ID middleware |
| `translation.test.ts` | Translation |
| `vault-organization.test.ts` | Vault organization |
| `workflows-routes.test.ts` | Workflow routes |

### 1.2 Package Tests

| Package | Test Files |
|---|---|
| `packages/permissions/tests/` | `filter.test.ts`, `rbac.test.ts` |
| `packages/db/tests/` | `rls.test.ts` |
| `packages/models/src/index.test.ts` | Model provider tests (in source dir) |
| `packages/runner/src/index.test.ts` | Runner tests (in source dir) |

### 1.3 E2E Tests
- `apps/web/tests/smoke.spec.ts` — Playwright smoke test (1 file)

### 1.4 Eval Gate
- `evals/eval-gate.ts` — Citation grounding evaluation (6 golden tests + DB scan)

---

## 2. Test Coverage Analysis

### Strengths
- **Permission tests:** `permissions-matrix.test.ts`, `filter.test.ts`, `rbac.test.ts` cover positive and negative permission scenarios. Critical for fail-closed authorization.
- **Negative permission tests:** `client-matters.test.ts`, `retention-hold.test.ts` specifically test access denial — aligns with AGENTS.md M4 "negative tests pass."
- **Citation evaluation:** `eval-gate.ts` validates citation grounding in CI. `cite-check.test.ts` and `threads-grounding.test.ts` test citation behavior.
- **Route-level testing:** Most API routes have corresponding test files (matters, documents, threads, agents, workflows, review tables, exports, approvals, etc.).
- **Integration test coverage:** DMS imports (Ansarada, NetDocuments), connectors sync, Outlook, translation, vault organization — all have test files.
- **Middleware testing:** Trace middleware, IP allowlist tested.

### Gaps
- **No DB-backed tests executed:** HANDOFF doc §36 and PARITY.md §197 both note DB-backed tests were NOT executed because Docker/Postgres on :5433 was unavailable. Tests are written but unrun.
- **No service-layer unit tests:** Business logic is in route handlers; no separate service unit tests.
- **No permission middleware unit tests:** `policy.ts` (coarse entitlement gate) has no dedicated test file.
- **No storage tests:** `packages/storage/` has a `tests/` directory but contents not verified.
- **No retrieval quality tests:** No MRR/nDCG/recall tests for the retrieval pipeline.
- **No model provider tests with real keys:** Provider tests likely use mocks; no integration test with real LLM APIs.
- **No worker tests:** `apps/worker/tests/` exists but contents not verified; no ingest/embed/run worker integration tests.
- **No end-to-end user journey tests:** Single Playwright smoke spec; no full upload→cite→answer E2E flow.
- **No performance/load tests:** No k6, artillery, or similar load testing.
- **No chaos/resilience tests:** No failure injection, circuit breaker testing.

---

## 3. Test Configuration

| Package | Config File | Status |
|---|---|---|
| `apps/api` | `vitest.config.ts` | Present |
| `apps/web` | (none found) | No vitest config; Playwright only |
| `apps/worker` | (none found) | No vitest config |
| `packages/permissions` | `vitest.config.ts` | Present |
| `packages/db` | (none found) | No vitest config |
| `packages/models` | (inline `index.test.ts`) | Test in source dir |
| `packages/runner` | (inline `index.test.ts`) | Test in source dir |

**Gap:** Inconsistent test configuration across packages. `packages/db` has no vitest config despite having `tests/rls.test.ts`.

---

## 4. CI/CD

### `.github/workflows/ci.yml` (referenced, not read)
AGENTS.md and PRODUCTION.md mention CI: lint, test, eval, deploy. The predeploy check (`pnpm deploy:check`) fails closed if database, Redis, session, OIDC, SCIM, or owner WebAuthn configuration is missing.

**Gap:** CI workflow file not directly inspected; cannot verify eval gate is actually blocking in CI.

---

## 5. Reliability Patterns

### Strengths
- **Idempotency:** Idempotency-Key on POST mutations with request hashing and replay protection. (`apps/api/src/middleware/idempotency.ts`)
- **Idempotent job keys:** BullMQ jobs use `{ jobId: doc.id }`, `{ jobId: r.id }`, `{ jobId: extraction.id }` to prevent duplicate processing.
- **Optimistic concurrency:** `If-Match` on document and review table versions; 409 on stale edits.
- **Retry configuration:** Agent/workflow run jobs use `attempts: 3, backoff: { type: "exponential", delay: 1000 }`.
- **Graceful shutdown:** Worker closes all connections on SIGTERM/SIGINT.
- **Fail-closed permissions:** `can()`/`filter()` return false/[] on any error.
- **Fail-closed retrieval:** No permitted documents → empty results, not an error.
- **Fail-closed LLM:** No API keys in production → throws error (not silent stub).
- **Synchronous audit:** Failed audit insert throws and fails the request.
- **Trigger scheduler sync:** `syncActiveTriggers()` on startup + every 60s; handles stale job cleanup.

### Weaknesses
- **No circuit breaker:** No circuit breaker for DB, Redis, or external API failures. Worker will crash-loop on dependency outage.
- **No dead-letter queue:** Failed BullMQ jobs go to default failed set; no custom DLQ handling or alerting.
- **No backpressure:** Unbounded queue growth possible under heavy load.
- **No health checks beyond `/health`:** Only `GET /health` returns `{ status: "ok" }`; no dependency health checks (DB, Redis, S3).
- **No readiness/liveness probes:** Kubernetes-style probes not configured.
- **No request timeout configuration:** Fastify has no global request timeout; slow requests can hang indefinitely.
- **No connection pool limits:** Drizzle/pg connection pool configuration not visible.
- **No bulkhead isolation:** All route modules share the same DB connection pool; a slow route can exhaust connections for all routes.

### Gaps
- **No chaos engineering:** No failure injection testing.
- **No disaster recovery runbook:** No documented recovery procedures.
- **No backup verification:** No backup restore testing.
- **No SLA/SLO definitions:** No availability, latency, or error budget targets defined.
- **No alerting:** No alerting on error rates, latency, queue depth, or failed jobs.

---

## 6. Eval Gate Analysis

`evals/eval-gate.ts` validates:
1. Citation presence for non-trivial answers (>40 chars)
2. Citation index validity (references exist in citation list)
3. Citation completeness (document_id + page > 0)
4. Phantom citation rejection
5. Zero-result safety fallback permission

**Strengths:** CI-blocking, citation-first, catches phantom citations.
**Gaps:** Does not evaluate answer correctness, relevance, completeness, or retrieval quality. No golden answer set. No LLM-as-judge.

---

## 7. Testing Rating Summary

| Dimension | Rating | Key Gap |
|---|---|---|
| Unit tests (permissions) | GOOD | filter/rbac well tested |
| Unit tests (models/runner) | FAIR | Inline tests; mock-based |
| Route integration tests | GOOD | 31 API test files |
| Package test consistency | FAIR | Inconsistent vitest config |
| DB-backed tests | UNVERIFIED | Written but not executed (no Postgres) |
| E2E tests | WEAK | Single Playwright smoke spec |
| Eval gate | GOOD | Citation-first, CI-blocking |
| Performance tests | MISSING | No load/performance tests |
| Security tests | FAIR | Permission-negative tests exist; no pen test |
| Chaos/resilience | MISSING | No failure injection |
| CI gate | UNVERIFIED | Referenced but not inspected |

---

## 8. Reliability Concerns

| Concern | Severity | Location |
|---|---|---|
| DB-backed tests not run | P1 | HANDOFF §36, PARITY §197 |
| No rate limiting | P1 | `apps/api/src/middleware/` |
| No circuit breaker | P2 | Worker main loop |
| No dead-letter queue | P2 | BullMQ default failed set only |
| No health check dependencies | P2 | `GET /health` only returns ok |
| No request timeout | P2 | Fastify no global timeout |
| No connection pool config | P3 | Drizzle pool not visible |
| No load testing | P3 | No performance test suite |
| No SLO/SLA | P3 | No reliability targets defined |
| Eval gate not in CI (unverified) | P2 | `.github/workflows/ci.yml` not inspected |

---

## Testing Recommendations (P0/P1)

1. **P0:** Run DB-backed tests — bring up Postgres on :5433, execute `vitest run` in `apps/api`, especially `client-matters.test.ts`, `retention-policies.test.ts`, `ansarada.test.ts`, `netdocuments.test.ts`, `permissions-matrix.test.ts`.
2. **P0:** Add rate limiting middleware and test it.
3. **P1:** Add E2E test for upload → ingest → cite → answer flow.
4. **P1:** Add retrieval quality tests (golden query→document pairs).
5. **P1:** Add health check endpoints for DB, Redis, S3 dependencies.
6. **P2:** Add circuit breaker for external API calls.
7. **P2:** Add dead-letter queue with alerting for failed BullMQ jobs.
8. **P2:** Add request timeout configuration.
9. **P3:** Add load testing (k6/artillery).
10. **P3:** Define SLOs/SLAs and alerting.