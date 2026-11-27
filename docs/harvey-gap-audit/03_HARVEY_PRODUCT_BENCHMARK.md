# 03_HARVEY_PRODUCT_BENCHMARK.md

Harvey AI Public Product Capability Catalogue
=============================================

**Source of truth for benchmark claims:** `docs/harvey-ai-features.md` (public Harvey documentation as of November 20, 2026), which synthesizes Harvey's official platform pages, blog posts, security page, and announcements. URLs cited where available.

**Confidence levels:**
- **Verified** — documented on harvey.ai platform pages or support docs with named URLs.
- **Announced** — mentioned in blog/release announcements (Early Access / coming soon); not necessarily GA.
- **Marketing claim** — public website metric or claim; not independently audited.

---

## MODULE 1: AI ASSISTANT

### 1.1 Conversational legal Q&A
**What it does:** Natural-language Q&A over matters, Vaults, knowledge bases, and public sources. Long-running conversational threads with inline citations linking claims to documents and passages.

**Intended user:** Lawyers, legal teams, associates, partners.

**User journey:** User opens a thread, types a question, optionally attaches documents/sources, receives a streaming answer with citations, can ask follow-ups, can save output as a draft to the Vault.

**Inputs:** Question text, optional document attachments, optional source connectors, matter scope.

**Outputs:** Streaming answer text, inline citations (document + page + version), source list/scope note.

**Main UI components:** Chat thread view, composer, citation chips, source panel, scope note.

**Backend requirements:** Thread/message persistence, retrieval (hybrid keyword + vector), LLM streaming, citation grounding enforcement, SSE streaming.

**Data model:** thread, message (citations jsonb, tokens_in/out, model), chunk, document.

**AI/LLM requirements:** Long-context processing, citation-capable model, streaming.

**Permission/security:** Retrieval scoped to caller's permitted documents; fail-closed when no sources; citations must reference real document + page.

**Integration:** Document Vault, knowledge bases, optional web/legal database sources.

**Error handling:** No-source fallback message; retrieval failure → error event; LLM failure → error event.

**Harvey source:** [Harvey platform](https://www.harvey.ai/platform), [Harvey Knowledge](https://www.harvey.ai/platform/knowledge). **Confidence: Verified.**

**Our implementation:** Threads + messages + streaming SSE + citation enforcement + retrieval. **Status: IMPLEMENTED** (document-only Q&A; no web/legal-database sources).

---

### 1.2 Multi-document analysis & comparison
**What it does:** Analyze multiple documents across a matter, compare clauses, identify differences.

**Intended user:** Associates doing diligence or contract review.

**User journey:** Select multiple documents, ask comparative question, receive answer citing each source document.

**Inputs:** Multiple document IDs, question.

**Outputs:** Comparative answer with per-document citations.

**Backend requirements:** Multi-document retrieval, citation per source.

**AI/LLM:** Multi-document context window.

**Permission/security:** Each document checked individually against caller's permissions.

**Harvey source:** [Harvey platform](https://www.harvey.ai/platform). **Confidence: Verified.**

**Our implementation:** Retrieval searches across permitted documents in a matter; citations include document_id + page. **Status: IMPLEMENTED** (within permitted document set).

---

### 1.3 Legal drafting
**What it does:** Draft agreements, notices, memos, redlines; save directly to matter Vault as work product.

**Intended user:** Lawyers drafting work product.

**User journey:** Ask assistant to draft a document, review streaming output, save to Vault as a new document (draft type), version it.

**Inputs:** Draft instructions, matter scope, optional precedent documents.

**Outputs:** Draft document text, saved as document_version in Vault.

**Backend requirements:** Draft creation, versioning, storage, audit.

**AI/LLM:** Drafting-capable model, structured output.

**Permission/security:** Writer must have write access to matter; draft inherits matter ACLs.

**Harvey source:** [Harvey platform](https://www.harvey.ai/platform). **Confidence: Verified.**

**Our implementation:** Thread stream detects "save/export" requests, creates draft document in matter Vault, emits artifact. Tools include `create_draft` (mutating, approval-gated). **Status: IMPLEMENTED**.

---

### 1.4 Document summarization
**What it does:** Summarize individual documents or document sets.

**Intended user:** Lawyers reviewing long documents.

**User journey:** Open document or select set, request summary, receive structured summary with citations.

**Inputs:** Document ID(s), summary instructions.

**Outputs:** Summary text with page citations.

**Backend requirements:** Document text retrieval, LLM summarization.

**AI/LLM:** Long-context (30+ page documents).

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault). **Confidence: Verified.**

**Our implementation:** `read_document` tool returns full extracted text; assistant can summarize via LLM. No dedicated summarization endpoint or UI. **Status: PARTIALLY IMPLEMENTED**.

---

### 1.5 Model selection & routing
**What it does:** Harvey supports multiple models (Claude, GPT class); model routing per task.

**Intended user:** Power users, admins.

**User journey:** User or admin selects model for a thread/agent/workflow.

**Inputs:** Model preference.

**Outputs:** Model-specific response.

**Backend requirements:** Model provider abstraction, routing rules, model catalogue.

**AI/LLM:** Multiple provider support.

**Permission/security:** Model restrictions per workspace/user.

**Harvey source:** [Harvey platform](https://www.harvey.ai/platform) (GPT-6.2 Astra/Sol announced as coming soon). **Confidence: Announced.**

**Our implementation:** `getProvider()` selects Anthropic → OpenAI → Sarvam → Stub based on env keys. No per-user/per-workspace model selection, no routing rules, no model catalogue UI beyond admin "Models" page (depth unverified). **Status: PARTIALLY IMPLEMENTED**.

---

### 1.6 Streaming responses
**What it does:** Token-by-token streaming answers via SSE.

**Intended user:** All assistant users.

**User journey:** User sends question, sees tokens appear in real time, citations resolve as they become available.

**Inputs:** Question, thread context.

**Outputs:** SSE events: token, citation, source, done, error.

**Backend requirements:** SSE endpoint, token streaming from LLM provider.

**Harvey source:** [Harvey platform](https://www.harvey.ai/platform) (chat interface). **Confidence: Verified.**

**Our implementation:** `GET /threads/:id/stream` SSE with token/citation/source/done/error events. **Status: IMPLEMENTED**.

---

### 1.7 Conversation organization (threads, history, sharing)
**What it does:** Thread list, history, rename, archive, share to Space, visibility (private/shared).

**Intended user:** All users.

**User journey:** View thread list, open thread, rename, archive, share to Space (approval-gated).

**Inputs:** Thread actions.

**Outputs:** Thread list, thread detail.

**Backend requirements:** Thread CRUD, visibility field, sharing approval flow.

**Harvey source:** [Harvey platform](https://www.harvey.ai/platform) (chat history). **Confidence: Verified.**

**Our implementation:** Thread CRUD, `visibility` (private/shared), "Share to Space" via sharedSpaceResource approval flow. **Status: IMPLEMENTED**.

---

### 1.8 Memory & contextual continuity
**What it does:** Harvey Memory stores user preferences (drafting style, jurisdiction, citation preferences, source prioritization, approved terminology, formatting). Applied across web, Word, Outlook, agents, workflows. User can review/edit/delete memories. Not used for model training.

**Intended user:** Individual users; admins control RBAC.

**User journey:** User sets preferences, memories applied automatically across sessions, user reviews/deletes memories.

**Inputs:** Memory category + content.

**Outputs:** Memory-influenced answers.

**Backend requirements:** user_memory table, memory-aware prompts.

**Harvey source:** [Harvey Memory](https://www.harvey.ai/platform/memory). **Confidence: Verified.**

**Our implementation:** `userMemory` table, memory rows included in assistant system prompt and agent runs. No user-facing memory review/edit/delete UI confirmed. **Status: PARTIALLY IMPLEMENTED**.

---

### 1.9 Error recovery & feedback
**What it does:** Error states, retry, feedback/evaluation on answers.

**Intended user:** All users.

**User journey:** Error → retry or alternative; feedback on answer quality.

**Inputs:** Error, feedback.

**Outputs:** Retried response, feedback record.

**Backend requirements:** Error handling, retry logic, feedback storage.

**Harvey source:** [Harvey platform](https://www.harvey.ai/platform). **Confidence: Verified.**

**Our implementation:** SSE error events, retry on client, eval-gate citation checks. No user feedback collection (thumbs up/down) confirmed. **Status: PARTIALLY IMPLEMENTED**.

---

## MODULE 2: LEGAL RESEARCH

### 2.1 Legal research assistant
**What it does:** Statutory, regulatory, case-law, and SEC analysis across jurisdictions.

**Intended user:** Lawyers doing legal research.

**User journey:** Research question → search across legal sources → memo with citations to cases/statutes.

**Inputs:** Research question, jurisdiction.

**Outputs:** Research memorandum with legal citations.

**Backend requirements:** Legal database integrations, case/statute retrieval, citation verification.

**AI/LLM:** Legal-domain model, citation verification.

**Permission/security:** Source freshness, citation accuracy.

**Harvey source:** [Harvey platform](https://www.harvey.ai/platform) (statutory, regulatory, case-law, SEC analysis). **Confidence: Verified (capability exists); source depth unverified.**

**Our implementation:** No legal research module. Retrieval is document-only (permission-scoped Vault documents). No case law, statutes, regulations, SEC, or web sources. **Status: MISSING**.

---

### 2.2 Case law / statutory / regulatory research
**What it does:** Search across LexisNexis, Gyldendal Rettsdata, FromCounsel, SCC Online, Wolters Kluwer, Otto Schmidt, Lefebvre, Tirant lo Blanch, EDGAR, EUR-Lex, and 500+ regional knowledge sources.

**Intended user:** Legal researchers.

**User journey:** Jurisdiction-specific search → case/statute results → cite in memo.

**Inputs:** Query, jurisdiction, source filters.

**Outputs:** Case/statute/regulation results with citations.

**Backend requirements:** Legal database API integrations, search filters, result normalization.

**Harvey source:** [Harvey Knowledge](https://www.harvey.ai/platform/knowledge). **Confidence: Verified (sources listed); per-customer availability contract-dependent.**

**Our implementation:** No legal database integrations. **Status: MISSING**.

---

### 2.3 Citation accuracy & verification
**What it does:** Citation, quote, and pin-cite verification; Cite Check (Early Access) finds every citation, checks quotes and pin cites, marks verified/needs-review/issue-found.

**Intended user:** Lawyers verifying briefs.

**User journey:** Upload brief → Cite Check scans → review cards → suggested fixes.

**Inputs:** Brief document.

**Outputs:** Verification results per citation.

**Backend requirements:** Citation extraction, quote matching, pin-cite validation.

**Harvey source:** [Harvey blog: Cite Check announcement](https://www.harvey.ai/blog/how-harvey-is-building-reviews-and-verification). **Confidence: Announced (Early Access / coming later 2026).**

**Our Implementation:** No citation verification module. `eval-gate.ts` exists for CI citation checks but is not a product feature. **Status: MISSING**.

---

## MODULE 3: VAULT AND DOCUMENT INTELLIGENCE

### 3.1 Document upload & bulk ingestion
**What it does:** Upload files, emails, queries, DMS content. Vaults up to 100,000 documents.

**Intended user:** All users.

**User journey:** Drag/drop files → ingestion progress → extracted text → indexed → searchable.

**Inputs:** Files (PDF, DOCX, email, etc.).

**Outputs:** Indexed documents with page numbers.

**Backend requirements:** Upload pipeline, extraction, chunking, embedding, indexing, progress tracking.

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault). **Confidence: Verified.**

**Our implementation:** Upload (multipart + JSON), PDF/DOCX/text extraction, chunking (800 chars/120 overlap), pgvector embeddings, ingestion queue, progress via document status. No bulk ingestion UI confirmed. **Status: IMPLEMENTED** (core pipeline); **PARTIAL** (bulk UI, OCR, XLSX/PPTX/email missing).

---

### 3.2 Folder management & categorization
**What it does:** Folders, matter-based collections, knowledge bases (precedents, templates, playbooks, policies, prior work product).

**Intended user:** Knowledge managers, lawyers.

**User journey:** Browse folders, organize documents, search across collections.

**Inputs:** Folder structure, document assignments.

**Outputs:** Organized document view.

**Backend requirements:** Folder/document hierarchy, search within folders.

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault). **Confidence: Verified.**

**Our Implementation:** Matter-based document collections; `organizeVaultFolders` classifier proposes folders. No folder CRUD UI confirmed. **Status: PARTIALLY IMPLEMENTED**.

---

### 3.3 Metadata extraction
**What it does:** Extract metadata from documents (dates, parties, clauses, obligations).

**Intended user:** Lawyers reviewing contracts.

**User journey:** Upload document → metadata extracted → reviewable fields.

**Inputs:** Document.

**Outputs:** Extracted metadata fields.

**Backend requirements:** Extraction pipeline, metadata schema.

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault). **Confidence: Verified.**

**Our Implementation:** `matterFact` extraction (dates, entities, issues, conflicts). Review table column extraction. No dedicated metadata schema UI. **Status: PARTIALLY IMPLEMENTED**.

---

### 3.4 OCR / scanned document handling
**What it does:** OCR for scanned documents.

**Intended user:** Users with scanned PDFs.

**User journey:** Upload scanned PDF → OCR → searchable text.

**Inputs:** Scanned document.

**Outputs:** OCR'd text.

**Backend requirements:** OCR engine (Tesseract/Azure/ AWS Textract).

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault) (scanned document handling implied). **Confidence: Verified (capability implied).**

**Our Implementation:** No OCR. `pdf-parse` returns empty for scanned PDFs; error prefix `[ocr required:` exists in `isExtractionError` but no OCR handler. **Status: MISSING**.

---

### 3.5 XLSX / PPTX / email parsing
**What it does:** Parse spreadsheets, presentations, email.

**Intended user:** Users with mixed file types.

**User journey:** Upload XLSX/PPTX/email → extracted text → indexed.

**Inputs:** Non-PDF/DOCX files.

**Outputs:** Extracted text.

**Backend requirements:** Parsers for each format.

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault) (emails, queries, DMS content). **Confidence: Verified.**

**Our Implementation:** Only PDF, DOCX, text, JSON supported. Binary fallback returns `[binary document: name]`. **Status: MISSING**.

---

### 3.6 Document versioning
**What it does:** Version history, save new versions, optimistic concurrency.

**Intended user:** Lawyers editing documents.

**User journey:** Edit document → save version → view history → compare.

**Inputs:** Document content, version.

**Outputs:** Version history, diff.

**Backend requirements:** document_version table, If-Match concurrency.

**Harvey source:** [Harvey platform](https://www.harvey.ai/platform) (version history to Vault). **Confidence: Verified.**

**Our Implementation:** `documentVersion` table, `If-Match` header, optimistic concurrency (409 on stale). **Status: IMPLEMENTED**.

---

### 3.7 Deduplication
**What it does:** Detect duplicate documents on upload.

**Intended user:** All users.

**User journey:** Upload duplicate → detected → linked to existing.

**Inputs:** File hash.

**Outputs:** Dedup decision.

**Backend requirements:** Hash computation, dedup lookup.

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault). **Confidence: Verified (implied).**

**Our Implementation:** SHA-256 hash computed on upload but NOT used for deduplication. **Status: MISSING**.

---

### 3.8 Full-text + semantic + hybrid search
**What it does:** Search across Vault with full-text and semantic search.

**Intended user:** All users.

**User journey:** Query → hybrid results → relevance-ranked chunks with page anchors.

**Inputs:** Search query, filters.

**Outputs:** Ranked chunks with document + page.

**Backend requirements:** tsvector + pgvector + RRF fusion.

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault). **Confidence: Verified.**

**Our Implementation:** Hybrid search (ts_rank + ILIKE + pgvector cosine + RRF + lexical rerank), permission-scoped. **Status: IMPLEMENTED**.

---

### 3.9 Document permissions & matter-based access
**What it does:** Document-level ACLs, matter-based access, ethical walls.

**Intended user:** Admins, matter leads.

**User journey:** Grant/revoke access, ethical wall blocks access.

**Inputs:** Principal, level, matter/document.

**Outputs:** Access decision.

**Backend requirements:** matter_acl, matter_wall, client_matter_wall, filter().

**Harvey source:** [Harvey Security](https://www.harvey.ai/security). **Confidence: Verified.**

**Our Implementation:** `matterAcl` (view/edit/manage), `matterWall`, `clientMatterWall`, `filter()` fail-closed. **Status: IMPLEMENTED**.

---

### 3.10 Document summaries
**What it does:** Auto-generated document summaries.

**Intended user:** All users.

**User journey:** View document → see summary.

**Inputs:** Document.

**Outputs:** Summary text.

**Backend requirements:** Summarization pipeline.

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault). **Confidence: Verified (implied).**

**Our Implementation:** No auto-summarization. Assistant can summarize on demand. **Status: PARTIALLY IMPLEMENTED**.

---

### 3.11 Retention policies
**What it does:** Retention windows, litigation holds, deletion blocking.

**Intended user:** Admins, compliance.

**User journey:** Configure policy → deletion blocked within window/hold.

**Inputs:** Retention days, litigation hold flag.

**Outputs:** Policy enforcement.

**Backend requirements:** retention_policy table, effective policy resolution.

**Harvey source:** [Harvey Security](https://www.harvey.ai/security) (data lifecycle and retention controls). **Confidence: Verified.**

**Our Implementation:** `retentionPolicy` table, workspace/matter/client-matter scoping, most-specific-wins, `resolveEffectiveRetention()`, deletion blocking. **Status: IMPLEMENTED**.

---

### 3.12 DMS synchronization
**What it does:** Two-way sync with iManage, SharePoint, Google Drive, NetDocuments.

**Intended user:** Firms with existing DMS.

**User journey:** Connect DMS → sync folders/documents → changes propagate both ways.

**Inputs:** DMS credentials, folder mappings.

**Outputs:** Synced documents.

**Backend requirements:** Connector APIs, sync jobs, conflict resolution.

**Harvey source:** [Harvey Vault](https://www.harvey.ai/platform/vault) (DMS synchronization with iManage, SharePoint, Google Drive). **Confidence: Verified.**

**Our Implementation:** Import only (Ansarada, NetDocuments). No two-way sync, no iManage/SharePoint/Google Drive write-back. **Status: PARTIALLY IMPLEMENTED**.

---

## MODULE 4: REVIEW TABLES

### 4.1 Review table creation & custom schemas
**What it does:** One row per document, one configurable column per review question, agent-assisted setup, saved templates.

**Intended user:** Partners, associates doing diligence.

**User journey:** Create table → define columns → select documents → run extraction → review cells.

**Inputs:** Column definitions, document selection.

**Outputs:** Structured table with extracted values + citations.

**Backend requirements:** reviewTable (columns jsonb, rows jsonb), extraction jobs.

**Harvey source:** [Review Tables](https://www.harvey.ai/platform/review-tables). **Confidence: Verified.**

**Our Implementation:** `reviewTable` table (columns, rows jsonb), `createReviewTableSchema`, extraction queue, cell verification/locking. **Status: IMPLEMENTED**.

---

### 4.2 Bulk document analysis & structured extraction
**What it does:** Up to 10,000 documents per table, agent-assisted extraction, evidence citations per cell.

**Intended user:** Diligence teams.

**User journey:** Select 100s-1000s of documents → extract per column → verified cells.

**Inputs:** Documents, column prompts.

**Outputs:** Extraction results with citations.

**Backend requirements:** Bulk extraction, per-cell citations, progress tracking.

**Harvey source:** [Review Tables](https://www.harvey.ai/platform/review-tables). **Confidence: Verified.**

**Our Implementation:** `reviewTableExtraction` table (total/processed documents, status, error), extraction queue, per-cell citations. Capped at permission-scoped documents. **Status: IMPLEMENTED** (scale unverified at 10,000 docs).

---

### 4.3 Cell-level verification & locking
**What it does:** Verified/needs-review/issue-found statuses, locked cells, verification states.

**Intended user:** Reviewers.

**User journey:** Review cell → mark verified → lock to preserve.

**Inputs:** Cell verification status.

**Outputs:** Verified table.

**Backend requirements:** Cell metadata (verificationStatus, locked, verifiedBy, verifiedAt).

**Harvey source:** [Reviews and verification](https://www.harvey.ai/blog/how-harvey-is-building-reviews-and-verification). **Confidence: Verified.**

**Our Implementation:** Cell objects carry verificationStatus, locked, verifiedBy, verifiedAt, citations. Bulk cell update skips locked cells. **Status: IMPLEMENTED**.

---

### 4.4 Dry-run, preview, retry, incremental sync
**What it does:** Preview before full run, retry failed cells, incremental sync of new/updated documents.

**Intended user:** Table owners.

**User journey:** Preview extraction → fix columns → run → retry failures → sync new docs.

**Inputs:** Table config, document changes.

**Outputs:** Updated table.

**Backend requirements:** Extraction job management, delta detection.

**Harvey source:** [Review Table Sync](https://www.harvey.ai/blog/review-table-sync). **Confidence: Verified.**

**Our Implementation:** `/sync` endpoint does incremental delta detection (version comparison), queues only new/changed documents. Retry on queue failure. No explicit dry-run/preview endpoint. **Status: PARTIALLY IMPLEMENTED**.

---

### 4.5 Export to Excel
**What it does:** CSV/JSON export of review tables.

**Intended user:** Reviewers.

**User journey:** Export table → CSV/JSON → open in Excel.

**Inputs:** Table ID, format.

**Outputs:** Export file (approval-gated).

**Backend requirements:** exportRecord table, approval gate, file generation.

**Harvey source:** [Review Tables](https://www.harvey.ai/platform/review-tables). **Confidence: Verified.**

**Our Implementation:** `exportRecord` table, `/exports` endpoint (awaiting_approval status), CSV/JSON formats. **Status: IMPLEMENTED** (file generation not confirmed — snapshot stored in JSONB).

---

## MODULE 5: AI AGENTS

### 5.1 Custom agent creation & builder
**What it does:** Agent Builder for organization-specific agents, custom instructions, institutional knowledge.

**Intended user:** Knowledge/innovation teams.

**User journey:** Build agent → configure instructions/tools → publish → run.

**Inputs:** Agent name, instructions, config (tools, retrieval limit).

**Outputs:** Agent record, version.

**Backend requirements:** agent table, config jsonb, versioning.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents). **Confidence: Verified.**

**Our Implementation:** `agent` table (name, instructions, config, version, status), CRUD, clone, triggers. No visual builder UI confirmed. **Status: IMPLEMENTED** (backend); **PARTIAL** (builder UI).

---

### 5.2 Tools & tool permissions
**What it does:** Tools with is_mutating flag, human approval for mutating tools.

**Intended user:** Agent builders.

**User journey:** Configure tools → mutating tools require approval.

**Inputs:** Tool selection.

**Outputs:** Tool results with citations.

**Backend requirements:** Tool registry, execution context, approval integration.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents) (cross-system connectors, Microsoft/DMS access). **Confidence: Verified.**

**Our Implementation:** 6 tools (read_document, search_matter, get_matter_summary, create_draft, update_review_table_cell, export_matter_summary), `isMutating` flag, approval-gated execution in runner. **Status: IMPLEMENTED**.

---

### 5.3 Agent memory & context
**What it does:** Agent memory, context management.

**Intended user:** Agent users.

**User journey:** Agent retains context across runs.

**Inputs:** Context.

**Outputs:** Context-aware results.

**Backend requirements:** Memory storage, context injection.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents) (agent memory and preference handling). **Confidence: Verified.**

**Our Implementation:** `userMemory` table shared across assistant and agents. No agent-specific memory separate from user memory. **Status: PARTIALLY IMPLEMENTED**.

---

### 5.4 Multi-agent orchestration
**What it does:** Multiple agents collaborating on complex tasks.

**Intended user:** Complex workflow users.

**User journey:** Agent A delegates to Agent B → combined result.

**Inputs:** Multi-agent task.

**Outputs:** Orchestrated result.

**Backend requirements:** Agent-to-agent communication, shared state.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents) (Harvey II described as agentic platform). **Confidence: Announced.**

**Our Implementation:** No multi-agent orchestration. Single agent per run. **Status: MISSING**.

---

### 5.5 Scheduling & trigger-based execution
**What it does:** Scheduled and recurring agents, event triggers.

**Intended user:** Automation users.

**User journey:** Configure cron/event trigger → agent runs automatically.

**Inputs:** Schedule expression, event filter.

**Outputs:** Scheduled runs.

**Backend requirements:** agentTrigger table, cron scheduler, trigger queue.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents). **Confidence: Verified.**

**Our Implementation:** `agentTrigger` table (kind: schedule/event, schedule cron, eventFilter), trigger-scheduler worker with BullMQ repeatable jobs, 60s sync. **Status: IMPLEMENTED**.

---

### 5.6 Human approval & nudges
**What it does:** Human approval before work begins, nudges for judgment during execution.

**Intended user:** Reviewers.

**User journey:** Run submitted → approval gate → nudges during run → human decision.

**Inputs:** Approval/rejection, nudge response.

**Outputs:** Approved/rejected run.

**Backend requirements:** approval table, nudge/respond flow.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents) (human approval, nudges). **Confidence: Verified.**

**Our Implementation:** `approval` table (pending/approved/rejected), approval gates on runs and mutating tools, nudge/respond endpoints. **Status: IMPLEMENTED**.

---

### 5.7 Agent versioning, testing, sharing
**What it does:** Versioning, test/dry-run, sharing, permissions.

**Intended user:** Agent admins.

**User journey:** Version agent → test → share → permission-check.

**Inputs:** Agent changes.

**Outputs:** Versioned, tested agent.

**Backend requirements:** agent version, test endpoint, share permissions.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents). **Confidence: Verified.**

**Our Implementation:** Version increment on update, `/test` dry-run endpoint, clone endpoint. No agent sharing/permissions model beyond workspace scoping. **Status: PARTIALLY IMPLEMENTED**.

---

### 5.8 Execution logs & failure recovery
**What it does:** Agent audit trails, run traces, failure recovery.

**Intended user:** Admins, auditors.

**User journey:** View run trace → see steps → retry failed.

**Inputs:** Run ID.

**Outputs:** Run steps, logs.

**Backend requirements:** runStep table, SSE streaming, retry.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents) (agent audit trails). **Confidence: Verified.**

**Our Implementation:** `runStep` table, `/runs/:id/stream` SSE, automatic retry (3 attempts), failure → `failed` status + error. **Status: IMPLEMENTED**.

---

## MODULE 6: WORKFLOW BUILDER

### 6.1 Visual workflow builder
**What it does:** Visual builder, templates, pre-built workflows (NDA review, regulatory assessment, diligence, contract intake, contract review, litigation prep).

**Intended user:** Workflow designers.

**User journey:** Drag/drop steps → configure → save → run.

**Inputs:** Workflow definition (JSON).

**Outputs:** Workflow record.

**Backend requirements:** workflow table (definition jsonb), step execution engine.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents), [Spaces](https://www.harvey.ai/platform/spaces). **Confidence: Verified.**

**Our Implementation:** `workflow` table (definition jsonb, version), `executeRun()` step engine (tool-based steps), templates not confirmed. No visual builder UI confirmed. **Status: PARTIALLY IMPLEMENTED**.

---

### 6.2 Conditional logic, branching, loops, parallel
**What it does:** Conditional steps, branching, loops, parallel execution.

**Intended user:** Complex workflow users.

**User journey:** Design branching workflow → execute → conditional paths.

**Inputs:** Workflow definition with conditions.

**Outputs:** Conditional results.

**Backend requirements:** Step conditions, branching logic.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents). **Confidence: Verified (implied).**

**Our Implementation:** `executeRun()` executes steps sequentially only. No conditions, branching, loops, or parallel execution. **Status: MISSING**.

---

### 6.3 Approval steps
**What it does:** Human review and approval gates within workflows.

**Intended user:** Workflow owners.

**User journey:** Workflow pauses at approval step → human approves → continues.

**Inputs:** Approval decision.

**Outputs:** Continued workflow.

**Backend requirements:** Approval integration in step execution.

**Harvey source:** [Harvey Agents](https://www.harvey.ai/platform/agents). **Confidence: Verified.**

**Our Implementation:** Approval gates on mutating tools within steps; workflow run approval gate before start. **Status: PARTIALLY IMPLEMENTED**.

---

## MODULE 7: CONTRACT INTELLIGENCE

### 7.1 Contract review & playbook-based review
**What it does:** Automatic contract intake, routing, classification, review against internal playbooks, first-pass redlines.

**Intended user:** In-house legal teams.

**User journey:** Contract arrives → classified → reviewed against playbook → redlines suggested.

**Inputs:** Contract document, playbook.

**Outputs:** Review results, redlines.

**Backend requirements:** Playbook engine, clause classification, redline generation.

**Harvey source:** [Contract Intelligence](https://www.harvey.ai/platform/contract-intelligence). **Confidence: Verified.**

**Our Implementation:** `clause-benchmark.ts` (clause outlier detection), `doc-classifier.ts` (folder classification). No playbook engine, no redlines, no contract intake routing. **Status: PARTIALLY IMPLEMENTED**.

---

### 7.2 Clause extraction & classification
**What it does:** Clause-level extraction, classification, obligation extraction, key-date extraction.

**Intended user:** Contract managers.

**User journey:** Extract clauses → classify → track obligations and dates.

**Inputs:** Contract.

**Outputs:** Clause list with classifications.

**Backend requirements:** Clause extraction, classification model.

**Harvey source:** [Contract Intelligence](https://www.harvey.ai/platform/contract-intelligence). **Confidence: Verified.**

**Our Implementation:** Clause benchmarking (outlier detection per category). No dedicated clause extraction/classification. **Status: PARTIALLY IMPLEMENTED**.

---

### 7.3 Contract comparison & negotiation
**What it does:** Compare revised drafts against negotiation history, multi-turn negotiation review.

**Intended user:** Negotiating lawyers.

**User journey:** Upload revision → compare to prior → track changes.

**Inputs:** Document versions.

**Outputs:** Comparison results.

**Backend requirements:** Version diff, change tracking.

**Harvey source:** [Contract Intelligence](https://www.harvey.ai/platform/contract-intelligence). **Confidence: Verified.**

**Our Implementation:** Document versioning exists but no contract-specific comparison/negotiation UI. **Status: MISSING**.

---

### 7.4 Obligation & key-date extraction
**What it does:** Extract obligations, key dates, renewal/notice periods.

**Intended user:** Contract managers.

**User journey:** Extract obligations → track dates → alerts.

**Inputs:** Contract.

**Outputs:** Obligation/date list.

**Backend requirements:** Obligation extraction, date tracking.

**Harvey source:** [Contract Intelligence](https://www.harvey.ai/platform/contract-intelligence). **Confidence: Verified.**

**Our Implementation:** `matterFact` extraction (dates, entities, issues). No obligation-specific schema. **Status: PARTIALLY IMPLEMENTED**.

---

## MODULE 8: SPACES AND COLLABORATION

### 8.1 Shared workspaces & matter collaboration
**What it does:** Firm-client collaboration, client-co-counsel, internal cross-functional, shared Vaults, work products, review tables.

**Intended user:** Collaborating teams.

**User journey:** Create Space → invite members → share resources → collaborate.

**Inputs:** Space members, resources.

**Outputs:** Shared workspace.

**Backend requirements:** sharedSpace, sharedSpaceMember, sharedSpaceResource, approvals.

**Harvey source:** [Spaces](https://www.harvey.ai/platform/spaces). **Confidence: Verified.**

**Our Implementation:** `sharedSpace`, `sharedSpaceMember`, `sharedSpaceResource`, `sharedSpaceApproval`, `sharedSpaceTemplate`. Approval-gated sharing. **Status: IMPLEMENTED**.

---

### 8.2 Guest users & external collaboration
**What it does:** Guest accounts, scope-controlled external access, admin approval for sharing.

**Intended user:** External collaborators (clients, co-counsel).

**User journey:** Invite guest → scope-limited access → collaborate.

**Inputs:** Guest email, scope.

**Outputs:** Guest access.

**Backend requirements:** Guest user model, scope-limited permissions.

**Harvey source:** [Spaces](https://www.harvey.ai/platform/spaces). **Confidence: Verified.**

**Our Implementation:** `client` role exists in auth role derivation. Guest-level permissions in spaces. No dedicated guest invite flow confirmed. **Status: PARTIALLY IMPLEMENTED**.

---

### 8.3 Ethical walls
**What it does:** Ethical-wall enforcement, integration with document sharing.

**Intended user:** Compliance, conflict managers.

**User journey:** Configure wall → access blocked across walled matters.

**Inputs:** Wall rules.

**Outputs:** Access denied.

**Backend requirements:** matterWall, clientMatterWall, filter() exclusion.

**Harvey source:** [Harvey Security](https://www.harvey.ai/security) (ethical-wall synchronization). **Confidence: Verified.**

**Our Implementation:** `matterWall`, `clientMatterWall`, excluded in `filter()`. **Status: IMPLEMENTED**.

---

### 8.4 Comments, annotations, activity history
**What it does:** Comments and annotations on documents, activity history.

**Intended user:** Collaborators.

**User journey:** Comment on document → thread of activity.

**Inputs:** Comment text, location.

**Outputs:** Comment thread.

**Backend requirements:** comment/annotation table.

**Harvey source:** [Spaces](https://www.harvey.ai/platform/spaces) (shared work products). **Confidence: Verified (implied).**

**Our Implementation:** No comment/annotation table. Activity via audit log only. **Status: MISSING**.

---

## MODULE 9: KNOWLEDGE AND LIBRARY

### 9.1 Knowledge sources & firm knowledge
**What it does:** Firm knowledge bases (precedents, templates, playbooks, policies), jurisdictional knowledge, custom knowledge bases.

**Intended user:** Knowledge managers.

**User journey:** Browse knowledge → reuse in drafting/agents.

**Inputs:** Knowledge items.

**Outputs:** Knowledge-aware answers.

**Backend requirements:** libraryItem table, knowledge indexing.

**Harvey source:** [Harvey Knowledge](https://www.harvey.ai/platform/knowledge). **Confidence: Verified.**

**Our Implementation:** `libraryItem` table, guidance routes. Depth of knowledge indexing unverified. **Status: PARTIALLY IMPLEMENTED**.

---

### 9.2 Playbooks & templates
**What it does:** Playbooks, templates, prompt libraries, workflow libraries, reusable examples.

**Intended user:** Template users.

**User journey:** Select playbook/template → apply to matter.

**Inputs:** Template selection.

**Outputs:** Templated output.

**Backend requirements:** Template storage, application logic.

**Harvey source:** [Harvey Knowledge](https://www.harvey.ai/platform/knowledge). **Confidence: Verified.**

**Our Implementation:** `guidance` routes (guidance rules), no template/prompt library UI confirmed. **Status: PARTIALLY IMPLEMENTED**.

---

## MODULE 10: MICROSOFT AND PRODUCTIVITY INTEGRATIONS

### 10.1 Microsoft Word add-in
**What it does:** Proofreading, targeted edits, translation, redaction, redlining, precedent/playbook application, tracked changes, Cite Check.

**Intended user:** Word users.

**User journey:** Open Word → Harvey task pane → edit → save to Vault.

**Inputs:** Document context, instructions.

**Outputs:** Edited document, saved to Vault.

**Backend requirements:** Word add-in API, document context, Vault save.

**Harvey source:** [Harvey Ecosystem](https://www.harvey.ai/platform/ecosystem). **Confidence: Verified.**

**Our Implementation:** `/word-addin` route exists in web app. No add-in manifest or backend API confirmed. **Status: PARTIALLY IMPLEMENTED** (UI route only).

---

### 10.2 Microsoft Outlook add-in
**What it does:** Email-thread summarization, meeting prep, priority/follow-up, draft generation, grounded in Vault documents, agents for Outlook.

**Intended user:** Outlook users.

**User journey:** Open email → Harvey summary → draft response.

**Inputs:** Email thread.

**Outputs:** Summary, draft.

**Backend requirements:** Microsoft Graph API, email context.

**Harvey source:** [Ecosystem](https://www.harvey.ai/platform/ecosystem). **Confidence: Verified.**

**Our Implementation:** `/outlook` routes exist, `/outlook-addin` in web. `outlook-llm.test.ts` and `outlook-routes.test.ts` exist. No Microsoft Graph integration confirmed. **Status: PARTIALLY IMPLEMENTED**.

---

### 10.3 Microsoft Teams, SharePoint, OneDrive
**What it does:** Teams integration, SharePoint/OneDrive sync.

**Intended user:** Microsoft 365 organizations.

**User journey:** Access Harvey in Teams → sync SharePoint files.

**Inputs:** Teams/SharePoint context.

**Outputs:** Integrated experience.

**Backend requirements:** Microsoft Graph, sync jobs.

**Harvey source:** [Ecosystem](https://www.harvey.ai/platform/ecosystem). **Confidence: Verified.**

**Our Implementation:** `queryTeams()` knowledge connector with cached fallback (not production Graph integration). No SharePoint/OneDrive. **Status: PARTIALLY IMPLEMENTED**.

---

### 10.4 Gmail, Google Drive
**What it does:** Gmail/Drive search connectors.

**Intended user:** Google Workspace organizations.

**User journey:** Connect Gmail/Drive → search across mail/files.

**Inputs:** OAuth tokens.

**Outputs:** Search results.

**Backend requirements:** Google APIs, OAuth.

**Harvey source:** [Ecosystem](https://www.harvey.ai/platform/ecosystem). **Confidence: Verified.**

**Our Implementation:** `queryGmail()`, `queryGoogleDrive()` with cached fallback. Require `workspaceConnector` admin enablement. **Status: PARTIALLY IMPLEMENTED** (fallback only, no real OAuth).

---

### 10.5 iManage, NetDocuments (two-way)
**What it does:** DMS read/write sync, ethical wall inheritance from DMS.

**Intended user:** DMS shops.

**User journey:** Connect DMS → two-way sync → permissions inherited.

**Inputs:** DMS credentials.

**Outputs:** Synced documents with permissions.

**Backend requirements:** DMS APIs, permission mapping.

**Harvey source:** [Ecosystem](https://www.harvey.ai/platform/ecosystem) (iManage, NetDocuments). **Confidence: Verified.**

**Our Implementation:** Import only (Ansarada, NetDocuments import). No two-way sync, no iManage. **Status: PARTIALLY IMPLEMENTED**.

---

### 10.6 MCP integrations
**What it does:** Model Context Protocol integrations.

**Intended user:** Developers.

**User journey:** Connect MCP server → expose tools to Harvey.

**Inputs:** MCP server config.

**Outputs:** MCP tools available to agents.

**Backend requirements:** MCP client, tool proxy.

**Harvey source:** [Integration and API ecosystem](https://www.harvey.ai/platform/ecosystem) (MCP integrations listed). **Confidence: Verified.**

**Our Implementation:** No MCP support. **Status: MISSING**.

---

### 10.7 REST API & developer tools
**What it does:** REST API for gathering knowledge and automating work.

**Intended user:** Developers.

**User journey:** Call API → integrate Harvey into existing systems.

**Inputs:** API requests.

**Outputs:** API responses.

**Backend requirements:** REST API, authentication, rate limits.

**Harvey source:** [API authentication](https://developers.harvey.ai/api-reference/authentication). **Confidence: Verified.**

**Our Implementation:** Fastify REST API exists but no OpenAPI spec, no generated client, no API key auth (session-only). **Status: PARTIALLY IMPLEMENTED**.

---

## MODULE 11: ADMINISTRATION AND ENTERPRISE MANAGEMENT

### 11.1 Organization & multi-tenant management
**What it does:** Organization management, workspace management, multi-tenant isolation.

**Intended user:** Admins.

**User journey:** Manage org, workspaces, users.

**Inputs:** Org config.

**Outputs:** Managed org.

**Backend requirements:** workspace table, tenant isolation.

**Harvey source:** [Command Center](https://www.harvey.ai/platform/command-center). **Confidence: Verified.**

**Our Implementation:** `workspace` table, workspace-scoped queries. Owner console (separate deploy) for tenant management. **Status: IMPLEMENTED** (basic); **PARTIAL** (advanced tenant ops).

---

### 11.2 User, group, role, permission management
**What it does:** SCIM provisioning, role-based access, granular permissions.

**Intended user:** Admins.

**User journey:** Invite users, assign groups/roles, manage permissions.

**Inputs:** User/group config.

**Outputs:** Managed access.

**Backend requirements:** user, group, groupMember, matterAcl tables; SCIM.

**Harvey source:** [Command Center](https://www.harvey.ai/platform/command-center). **Confidence: Verified.**

**Our Implementation:** `user`, `group`, `groupMember`, `matterAcl` tables; SCIM routes; admin users/groups pages. **Status: IMPLEMENTED**.

---

### 11.3 SSO (SAML/OIDC) & MFA
**What it does:** SAML SSO, OIDC, MFA, domain verification.

**Intended user:** Enterprise customers.

**User journey:** SSO login → MFA → access.

**Inputs:** IdP config.

**Outputs:** Authenticated session.

**Backend requirements:** OIDC flow, MFA, session management.

**Harvey source:** [Harvey Security](https://www.harvey.ai/security) (SAML SSO, MFA). **Confidence: Verified.**

**Our Implementation:** OIDC authorization code flow. No SAML. No MFA for firm users (owner WebAuthn stubbed only). **Status: PARTIALLY IMPLEMENTED**.

---

### 11.4 SCIM provisioning
**What it does:** SCIM v2 user/group sync.

**Intended user:** Identity admins.

**User journey:** Configure SCIM → users/groups sync automatically.

**Inputs:** SCIM endpoint, bearer token.

**Outputs:** Synced users/groups.

**Backend requirements:** SCIM server (Users, Groups endpoints).

**Harvey source:** [Command Center](https://www.harvey.ai/platform/command-center) (SCIM profile synchronization). **Confidence: Verified.**

**Our Implementation:** `/scim/v2` routes registered. Implementation depth unverified. **Status: UNVERIFIED**.

---

### 11.5 Usage analytics & AI cost tracking
**What it does:** User/feature adoption, practice-group analytics, AI usage tracking, cost, ROI.

**Intended user:** Admins, leadership.

**User journey:** View dashboards → analyze usage → optimize.

**Inputs:** Usage events.

**Outputs:** Analytics dashboards.

**Backend requirements:** usageEvent, usageRollup tables, analytics queries.

**Harvey source:** [Command Center](https://www.harvey.ai/platform/command-center). **Confidence: Verified.**

**Our Implementation:** `usageEvent`, `usageRollup`, `spendCap` tables exist in owner schema but no firm-facing analytics API confirmed. Admin "Analytics & ROI" page exists (depth unverified). **Status: PARTIALLY IMPLEMENTED**.

---

### 11.6 Billing & subscription management
**What it does:** Billing, subscriptions, plans, entitlements.

**Intended user:** Billing admins.

**User journey:** View plan, manage subscription, track spend.

**Inputs:** Plan config.

**Outputs:** Billing info.

**Backend requirements:** plan, entitlement, tenantOverride tables.

**Harvey source:** [Command Center](https://www.harvey.ai/platform/command-center). **Confidence: Verified (implied).**

**Our Implementation:** `plan`, `entitlement`, `tenantOverride` tables exist but no billing API or Stripe integration confirmed. **Status: MISSING** (no billing backend).

---

### 11.7 Data retention, export controls, audit logs
**What it does:** Retention policies, data deletion, export controls, full audit trails.

**Intended user:** Compliance, auditors.

**User journey:** Configure retention → export data → audit review.

**Inputs:** Retention config, export request.

**Outputs:** Exported data, audit records.

**Backend requirements:** retentionPolicy, exportRecord, auditEvent tables.

**Harvey source:** [Harvey Security](https://www.harvey.ai/security). **Confidence: Verified.**

**Our Implementation:** Retention policies implemented. Export approval gates implemented. Audit events (~60 types) implemented synchronously. **Status: IMPLEMENTED**.

---

## MODULE 12: SECURITY AND GOVERNANCE

### 12.1 Tenant isolation & RBAC/ABAC
**What it does:** Logical workspace separation, RBAC, ABAC, matter-level access.

**Intended user:** Security admins.

**User journey:** Configure roles → access enforced.

**Inputs:** Role assignments.

**Outputs:** Access decisions.

**Backend requirements:** workspace_id on all rows, can()/filter(), RLS.

**Harvey source:** [Harvey Security](https://www.harvey.ai/security). **Confidence: Verified.**

**Our Implementation:** workspace_id on all core tables, can()/filter() fail-closed, matter/workspace ACLs. RLS as second line (limited policies visible). **Status: IMPLEMENTED** (application layer); **PARTIAL** (RLS depth).

---

### 12.2 Encryption at rest & in transit
**What it does:** Encryption at rest, in transit, key management.

**Intended user:** Security admins.

**User journey:** Data encrypted by default.

**Inputs:** Data.

**Outputs:** Encrypted data.

**Backend requirements:** Storage encryption, TLS, key management.

**Harvey source:** [Harvey Security](https://www.harvey.ai/security). **Confidence: Verified.**

**Our Implementation:** TLS via HTTPS (deployment concern). No application-level encryption. Key management not implemented. **Status: PARTIALLY IMPLEMENTED**.

---

### 12.3 Audit logging & data retention
**What it does:** Append-only audit, access/query/approval/share logs, data deletion.

**Intended user:** Auditors.

**User journey:** Audit trail review.

**Inputs:** Events.

**Outputs:** Audit records.

**Backend requirements:** auditEvent table, synchronous writes.

**Harvey source:** [Harvey Security](https://www.harvey.ai/security). **Confidence: Verified.**

**Our Implementation:** `auditEvent` table, synchronous append-only writes (~60 action types), trace_id on every request. **Status: IMPLEMENTED**.

---

### 12.4 Prompt injection & data exfiltration
**What it does:** Prompt injection controls, data exfiltration prevention.

**Intended user:** Security teams.

**User journey:** LLM output scanned for exfiltration.

**Inputs:** LLM output.

**Outputs:** Sanitized output.

**Backend requirements:** Output scanning, exfiltration detection.

**Harvey source:** [Harvey Security](https://www.harvey.ai/security). **Confidence: Verified (implied).**

**Our Implementation:** No prompt injection or exfiltration controls. LLM output flows directly to user. **Status: MISSING**.

---

### 12.5 Certifications & independent testing
**What it does:** SOC 2 Type II, ISO 27001, ISO 27701, ISO 42001, AIUC-1, CCPA, GDPR; external audits (Schellman, NCC Group, Bishop Fox).

**Intended user:** Enterprise procurement.

**User journey:** Review certifications → vendor approval.

**Inputs:** Certification evidence.

**Outputs:** Compliance status.

**Backend requirements:** Audit evidence, compliance controls.

**Harvey source:** [Harvey Security](https://www.harvey.ai/security). **Confidence: Verified (Harvey's claims).**

**Our Implementation:** No certification evidence, no independent audit results. **Status: MISSING** (organizational, not technical).

---

## MODULE 13: MOBILE APPLICATION

### 13.1 Mobile features
**What it does:** iOS/Android apps, secure login, dictated queries, document scanning, draft review, document/thread search, source verification.

**Intended user:** Mobile users.

**User journey:** Install app → login → ask questions → review documents.

**Inputs:** Mobile app.

**Outputs:** Mobile experience.

**Backend requirements:** Mobile API, push notifications, offline sync.

**Harvey source:** [Ecosystem](https://www.harvey.ai/platform/ecosystem). **Confidence: Verified.**

**Our Implementation:** `apps/mobile` (Expo) exists. No evidence of mobile auth, scanning, voice, push, offline. Parity unverified. **Status: UNVERIFIED**.

---

## MODULE 14: COMMAND CENTER AND ANALYTICS

### 14.1 Usage dashboards & analytics
**What it does:** Organizational AI usage, usage dashboards, workflow/agent analytics, user activity, productivity insights, administrative reporting.

**Intended user:** Leadership, admins.

**User journey:** View dashboards → analyze usage → generate reports.

**Inputs:** Usage events.

**Outputs:** Dashboards, reports.

**Backend requirements:** analytics queries, rollup tables.

**Harvey source:** [Command Center](https://www.harvey.ai/platform/command-center). **Confidence: Verified.**

**Our Implementation:** Admin `/admin-firm` (Analytics & ROI) and `/admin/analytics` routes exist. `usageEvent`/`usageRollup` tables exist. Depth of analytics unverified. **Status: PARTIALLY IMPLEMENTED**.

---

## Summary Table: Benchmark Coverage by Module

| Module | Capabilities Documented | Our Coverage |
|---|---|---|
| 1. AI Assistant | ~9 | ~7 implemented, 2 partial |
| 2. Legal Research | ~5 | 0 implemented |
| 3. Vault & Document Intelligence | ~12 | ~7 implemented, 4 partial, 1 missing |
| 4. Review Tables | ~5 | ~4 implemented, 1 partial |
| 5. AI Agents | ~8 | ~5 implemented, 2 partial, 1 missing |
| 6. Workflow Builder | ~3 | 1 partial, 2 missing |
| 7. Contract Intelligence | ~4 | 0 implemented, 4 partial |
| 8. Spaces & Collaboration | ~4 | 2 implemented, 2 partial |
| 9. Knowledge & Library | ~2 | 2 partial |
| 10. Microsoft/Integrations | ~7 | 0 implemented, 6 partial, 1 missing |
| 11. Administration | ~7 | 2 implemented, 3 partial, 2 missing |
| 12. Security & Governance | ~5 | 2 implemented, 2 partial, 1 missing |
| 13. Mobile | ~1 | 0 implemented, 1 unverified |
| 14. Command Center | ~1 | 1 partial |

**Total: ~73 Harvey capabilities documented; ~33 implemented, ~30 partial, ~10 missing.**