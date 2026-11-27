# 06_AI_ARCHITECTURE_AUDIT.md

AI Architecture Audit
=====================

**Scope:** `packages/models/`, `packages/retrieval/`, `packages/tools/`, `packages/runner/`, `apps/api/src/modules/threads/`, `apps/api/src/modules/agents/`, `apps/api/src/modules/retrieval/`, `evals/eval-gate.ts`.

**Evidence:** Direct source-code inspection of model providers, retrieval pipeline, tool registry, runner, thread streaming, and evaluation gate.

---

## 1. LLM Architecture

### Provider Abstraction (`packages/models/src/index.ts`)

| Provider | Class | Env Key | Default Model | Complete | Stream |
|---|---|---|---|---|---|
| Stub | `StubProvider` | none | n/a | Yes | Yes (20ms/token) |
| Anthropic | `AnthropicProvider` | `ANTHROPIC_API_KEY` | `claude-sonnet-4-6` | Yes | Yes (SSE) |
| OpenAI | `OpenAIProvider` | `OPENAI_API_KEY` | `gpt-4o` | Yes | Yes (SSE) |
| Sarvam | `SarvamProvider` | `SARVAM_API_KEY` | `sarvam-105b-conversations` | Yes | Yes (SSE) |

`getProvider()` selection order: Anthropic → OpenAI → Sarvam → Stub (dev fallback; throws in production if no keys).

### Strengths
- **Clean interface:** `ModelProvider` with `complete()` and `stream()`; consistent `CompletionResult` (text, tokensIn, tokensOut, model).
- **Streaming support:** All providers implement SSE streaming with proper SSE parsing (`data:` prefix, `[DONE]` handling, usage extraction).
- **Token usage capture:** Providers extract `input_tokens`/`output_tokens` from provider usage responses.
- **Fallback chain:** Anthropic → OpenAI → Sarvam → Stub provides graceful degradation in dev.

### Weaknesses & Gaps

**P0 — Stub provider as silent default:**
`getProvider()` returns `StubProvider` when no API keys are configured in non-production. The Stub returns a canned response ("Based on the provided matter documents, the applicable terms are established in the record [1].") — this is a silent wrong-answer risk if a developer deploys without keys and doesn't notice. In production it throws, which is correct. **Fix: require explicit provider selection; fail closed with clear error in all environments.**

**P1 — No model routing:** No routing by task type (drafting vs. summarization vs. research), no cost/latency optimization, no provider preference per user/workspace. Model is selected by env priority, not by intent.

**P1 — No fallback chains:** If Anthropic fails, the error propagates; no automatic fallback to OpenAI or Sarvam.

**P1 — Runner hardcodes model="stub":** `runner/src/index.ts:318` and `:444` call `provider.complete({ model: "stub", ... })` for agent and workflow steps, ignoring the configured provider. This means agent/workflow runs always use the Stub provider even when Anthropic/OpenAI keys are configured.

**P2 — No prompt versioning:** Prompts are inline strings in route handlers (`threads.routes.ts:603-619`) and runner (`runner/src/index.ts:308-314`, `431-441`). No versioned prompt store, no A/B testing, no rollback.

**P2 — No structured output validation:** No JSON schema validation of LLM output. Agent output is checked for citation markers `[n]` but not for schema conformance.

**P2 — No cost controls:** `run.cost` field exists but is never populated by providers (tokens are recorded but not converted to cost). No spend caps, no cost alerts.

**P2 — No AI observability:** No OpenTelemetry, no Langfuse, no trace correlation between LLM calls and business events beyond `trace_id`.

---

## 2. RAG Architecture

### Retrieval Pipeline (`packages/retrieval/src/index.ts`)

1. **Permission filter** (`filter()`): Returns permitted document IDs for the caller. Fail-closed: empty set if no permissions, unknown resource type, or DB error.
2. **Document scope:** Fetch documents by permitted IDs, optionally filtered by `matterId`.
3. **Hybrid keyword search:** `ts_rank(to_tsvector('english', c.text), websearch_to_tsquery('english', query))` with ILIKE term fallback for partial matches.
4. **Vector search:** `1 - (c.embedding <=> $query::vector)` cosine distance via pgvector, limited to chunks with embeddings.
5. **RRF fusion:** Reciprocal Rank Fusion (k=60) combining keyword and vector ranks, with raw score tie-breaker.
6. **Lexical rerank:** Query term coverage (0.6 weight) + proximity (0.4 weight), blended 70/30 with hybrid score.
7. **Limit:** Default 8 chunks (query asks for `limit * 2` candidates, then sliced).

### Strengths
- **Permission-before-retrieval:** `filter()` runs before any search; no post-filtering leakage.
- **Hybrid search:** Combines lexical (tsvector) + semantic (pgvector) with RRF — industry-standard approach.
- **Page-aware results:** Each chunk carries `page`, `documentId`, `documentName`, `version` for citation anchoring.
- **Graceful degradation:** If embedding fails, falls back to keyword-only search with a warning log.
- **Query term handling:** `websearch_to_tsquery` (OR semantics) handles natural-language questions better than AND-based `plainto_tsquery`.

### Weaknesses & Gaps

**P1 — No reranking model:** Lexical rerank is a heuristic (term coverage + proximity), not a cross-encoder or LLM-based reranker. Retrieval quality may degrade on complex legal queries.

**P1 — No query expansion/rewriting:** No query decomposition, no HyDE, no multi-query expansion. Single query directly against index.

**P1 — No multi-hop retrieval:** Single-pass retrieval only. No iterative retrieval for complex questions requiring multiple document hops.

**P2 — No query classification:** No routing of queries to different retrieval strategies based on intent (factual vs. procedural vs. comparative).

**P2 — No result deduplication:** Multiple chunks from the same document/page can appear; no deduplication at result level.

**P2 — Embedding model lock-in:** `vector1536` dimension hardcoded; changing to a different embedding model (e.g., 3072-dim) requires migration and re-embedding all chunks. No versioned embedding strategy.

**P2 — Embedding failure silently degrades:** If `embedText()` throws (missing OpenAI key), search proceeds keyword-only with a warning. Caller is not informed that semantic search is unavailable.

**P2 — Stale embeddings:** No mechanism to detect or repair embeddings that don't match current chunk text (e.g., after document version change without re-ingest).

---

## 3. Embeddings

### Implementation (`packages/models/src/index.ts:88-129`)

- `embedTexts()`: Calls OpenAI `text-embedding-3-small` (default), batch size 64.
- `embedText()`: Single-text wrapper.
- Requires `OPENAI_API_KEY`; throws if missing.

### Weaknesses
- **Single embedding provider:** Only OpenAI embeddings supported. No fallback (e.g., local model, Cohere, Voyage).
- **No embedding caching:** Repeated queries re-embed; no cache layer.
- **No batch size configurability:** Hardcoded 64.
- **No embedding model versioning:** Model from env; no tracking of which model produced which chunk embeddings.

---

## 4. Reranking

### Implementation (`packages/retrieval/src/index.ts:25-54`)

`lexicalRerank()`:
- Splits query into terms (length > 2).
- For each candidate: counts term hits, measures proximity (distance between term occurrences).
- `rerankScore = 0.6 * coverage + 0.4 * proximity`
- Blended with hybrid score: `finalScore = 0.7 * hybridScore + 0.3 * rerankScore`

### Weaknesses
- **Heuristic only:** No cross-encoder, no LLM reranker, no learned ranking.
- **Proximity window fixed at 200 chars:** Arbitrary constant, not tuned.
- **No term weighting:** All query terms weighted equally (no IDF, no legal-term boosting).

---

## 5. Retrieval Quality

### What works
- Permission-scoped: callers only see documents they can read.
- Page anchors preserved: each result includes `page` for citation.
- Version-aware: chunks tagged with `version` for document versioning.
- Fail-closed: no permitted documents → empty results (not an error).

### What's missing
- **No retrieval evaluation:** `eval-gate.ts` evaluates citations in generated answers but does not evaluate retrieval quality (MRR, nDCG, recall@k).
- **No golden retrieval set:** No labeled query→document pairs for measuring retrieval quality over time.
- **No query-document relevance feedback:** No thumbs-up/down on retrieved sources.
- **No recall measurement:** No way to know if relevant documents were missed.

---

## 6. Agent Architecture

### Runner (`packages/runner/src/index.ts`)

`executeRun()`:
1. Loads run, checks status (idempotent: skips non-pending).
2. Checks approval gate (`approval.status === "approved"`).
3. Sets run status to "running", audits start.
4. **Workflow path:** Iterates `workflow.definition.steps`; for tool steps, checks mutating-tool approval, executes tool, persists step output; for non-tool steps, retrieves documents, builds prompt, calls LLM, validates citations `[n]` against retrieved chunks.
5. **Agent path:** Retrieval → LLM with agent instructions → optional action tool execution (mutating tools approval-gated).
6. Completes run, audits completion/failure.

### Strengths
- **Human-in-the-loop:** Approval gates before run start and before mutating tool execution.
- **Pause/resume:** Run pauses on approval gate; can be approved/rejected later.
- **Step-level tracing:** `runStep` table records input/output/status per step.
- **Citation validation:** Agent/workflow LLM output must contain `[n]` markers matching retrieved chunk indices; throws error otherwise.
- **Cancellation support:** Checks `run.status === "cancelled"` before each step.

### Weaknesses & Gaps

**P1 — Model hardcoded to "stub" in runner:** As noted above, agent and workflow LLM calls use `model: "stub"` regardless of configured provider. This means real LLM providers are never used for agent/workflow execution.

**P2 — No multi-agent orchestration:** Single agent per run; no agent delegation, no swarm patterns, no agent-to-agent communication.

**P2 — No agent memory separate from user memory:** `userMemory` is shared; no agent-specific memory or context window management.

**P2 — No agent testing framework:** `/agents/test` is a single dry-run; no test suites, no golden agent evaluations.

**P2 — No agent version branching:** Linear versioning only; no branches, no A/B testing.

**P3 — Workflow steps are sequential only:** No conditional logic, branching, loops, or parallel execution.

---

## 7. Prompt Management

### Current state
Prompts are inline strings:
- `threads.routes.ts:603-619`: System prompt for grounded Q&A; includes connector and memory context.
- `runner/src/index.ts:308-314`: Workflow step prompt.
- `runner/src/index.ts:431-441`: Agent system prompt.

### Gaps
- **No prompt versioning:** No way to track which prompt version produced which output.
- **No prompt evaluation:** No framework for comparing prompt variants.
- **No prompt templating:** String concatenation; no template engine with variables.
- **No prompt safety review:** No mechanism to review prompts before deployment.

---

## 8. Evaluation

### `evals/eval-gate.ts`

Golden citation evaluation:
1. Grounded answer with valid document+page+version → valid.
2. Multi-citation claim → valid.
3. Ungrounded response (claims without citations) → invalid.
4. Phantom citation index → invalid.
5. Missing/invalid page anchor → invalid.
6. Zero-result safety fallback → valid.

Also scans live `message` table for assistant messages and evaluates citations.

### Strengths
- **CI-blocking:** `eval gate: FAIL` exits with code 1.
- **Citation-first:** Validates that every factual claim has a citation to document+page.
- **Phantom citation detection:** Rejects `[n]` markers not in the citation list.

### Gaps
- **Citation only:** Does not evaluate answer correctness, relevance, or completeness — only that citations exist and are well-formed.
- **No retrieval evaluation:** No MRR/nDCG/recall measurement.
- **No LLM-as-judge:** No semantic evaluation of answer quality.
- **No golden answer set:** No expected-answer comparison.
- **Not integrated into CI per AGENTS.md:** `.github/workflows/ci.yml` references eval gate but not verified as actually blocking.

---

## 9. Hallucination Mitigation

### Controls in place
1. **Citation grounding enforcement:** `enforceCitationGrounding()` strips phantom `[n]` markers; returns "I could not find any information..." when no valid citations.
2. **Source-restricted prompting:** System prompts instruct "Answer only from the sources below."
3. **Agent citation validation:** Runner throws if output lacks `[n]` markers matching retrieved chunks.

### Gaps
- **No claim verification:** No NLI-based check that answer claims are actually supported by cited text.
- **No quote/pin-cite validation:** No check that quoted text matches the source document.
- **No hallucination detector:** No separate model or heuristic to detect unsupported claims.
- **Cite Check not implemented:** Harvey's Cite Check (Early Access) is not present.

---

## 10. Citation Verification

### Implementation
- Citations in `message.citations` (jsonb) contain `index`, `document_id`, `document_name`, `page`, `version`, `snippet`.
- `enforceCitationGrounding()` validates citation indices against retrieved chunks.
- `eval-gate.ts` validates citation structure in CI.

### Gaps
- **No page-level verification:** System doesn't verify the cited page actually contains the claimed information.
- **No version-aware citation enforcement:** Citations carry version but no check that the version matches the document's current version.
- **No citation precision scoring:** No measure of how precisely the citation supports the claim.

---

## 11. AI Cost Controls

### Current state
- `tokens_in`/`tokens_out` on `message` table.
- `cost` field on `run` table (type `real`, nullable) — never populated by providers.
- No spend caps, no cost alerts, no per-user/workspace cost tracking.

### Gaps
- **No cost calculation:** Token counts recorded but not converted to USD cost.
- **No spend limits:** No per-workspace or per-user cost caps.
- **No model cost routing:** No routing to cheaper models for simple tasks.
- **No cost visibility:** No cost dashboard or per-query cost breakdown.

---

## AI Architecture Summary Rating

| Dimension | Rating | Key Gap |
|---|---|---|
| Provider abstraction | GOOD | Clean interface, 4 providers |
| Model routing | POOR | No routing, no fallback, stub hardcoded in runner |
| Streaming | GOOD | All providers stream via SSE |
| RAG pipeline | GOOD | Hybrid + RRF + lexical rerank, permission-scoped |
| Reranking | WEAK | Heuristic only, no cross-encoder |
| Embeddings | WEAK | Single provider, no versioning, no caching |
| Citation grounding | GOOD | Fail-closed, phantom stripping |
| Hallucination mitigation | WEAK | No claim verification, no Cite Check |
| Prompt management | WEAK | Inline strings, no versioning |
| Evaluation | WEAK | Citation-only, no retrieval metrics |
| Cost controls | MISSING | No cost calculation or caps |
| AI observability | MISSING | No OTEL, no Langfuse |
| Structured outputs | MISSING | No schema validation |
| Multi-agent | MISSING | Single agent per run |

**Overall: The AI architecture has a solid RAG foundation but lacks production-grade model routing, evaluation, cost controls, and observability. The stub-model hardcoding in the runner is a critical defect that prevents real LLM usage for agents/workflows.**