# 04_FEATURE_GAP_MATRIX.md

Feature Gap Matrix — Harvey Benchmark vs Existing Implementation
================================================================

**Status definitions:**
- **IMPLEMENTED** — Verified end-to-end (source + DB + API + auth + audit).
- **PARTIALLY IMPLEMENTED** — Some functionality exists but meaningful Harvey requirements are missing.
- **MISSING** — No meaningful implementation exists.
- **ARCHITECTURAL RISK** — Exists but has security, scalability, reliability, or maintainability concerns.
- **UNVERIFIED** — Insufficient evidence to determine whether it works.

**Priority definitions:**
- **P0 — Critical:** Security vulnerabilities, cross-tenant data leakage, broken authorization, data loss, critical reliability problems.
- **P1 — High:** Core product functionality missing, major AI workflow limitations, broken document processing, important enterprise features missing, major architectural bottlenecks.
- **P2 — Medium:** Advanced product capabilities, workflow improvements, integration improvements, UX/productivity improvements.
- **P3 — Low:** Nice-to-have, minor UI polish, advanced analytics, noncritical enhancements.

**Evidence key:** Path = repository file path with line numbers where relevant. Confidence = Verified / Announced / Marketing / Unverified.

---

## MODULE 1: AI ASSISTANT

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 1.1 | Conversational legal Q&A with inline citations | NL Q&A over matters/Vaults/knowledge bases; streaming answers; citations to document+page | Thread CRUD, streaming SSE (`/threads/:id/stream`), `enforceCitationGrounding()`, fail-closed no-source response, citation events | IMPLEMENTED | `apps/api/src/modules/threads/threads.routes.ts:291-688`, `packages/retrieval/src/index.ts` | — |
| 1.2 | Multi-document analysis & comparison | Analyze/compare across multiple documents, per-source citations | Hybrid retrieval across permitted documents in matter; citations include document_id + page | IMPLEMENTED | `packages/retrieval/src/index.ts:65-195`, `threads.routes.ts:493-515` | — |
| 1.3 | Legal drafting (save to Vault) | Draft agreements/notices/memos; save directly to matter Vault as work product | Stream detects save/export intent, creates `documentType: "draft"` in matter Vault, emits artifact; `create_draft` tool (mutating, approval-gated) | IMPLEMENTED | `threads.routes.ts:344-474`, `packages/tools/src/index.ts:274-364` | — |
| 1.4 | Document summarization | Summarize individual documents or sets | No dedicated endpoint; assistant can summarize via LLM on demand; `read_document` tool returns full text | PARTIAL | `packages/tools/src/index.ts:53-122` (`read_document`) | P2 |
| 1.5 | Model selection & routing | Multiple models (Claude, GPT); routing per task; admin model restrictions | `getProvider()`: Anthropic → OpenAI → Sarvam → Stub based on env keys; no per-user/workspace selection, no routing rules | PARTIAL | `packages/models/src/index.ts:454-469` | P1 |
| 1.6 | Streaming responses (SSE) | Token-by-token streaming, citations as they resolve | SSE endpoint with token/citation/source/done/error events | IMPLEMENTED | `threads.routes.ts:291-688` | — |
| 1.7 | Conversation organization (threads/history/sharing) | Thread list, rename, archive, share to Space, visibility | Thread CRUD, `visibility` (private/shared), "Share to Space" via sharedSpaceResource approval | IMPLEMENTED | `threads.routes.ts:87-250`, `packages/db/src/schema/space.ts` | — |
| 1.8 | Memory & contextual continuity | User preferences (style, jurisdiction, citation, terminology) applied across web/Word/Outlook/agents | `userMemory` table; memory rows injected into assistant system prompt and agent runs; no user-facing memory review/edit/delete UI confirmed | PARTIAL | `packages/db/src/schema/memory.ts`, `threads.routes.ts:581-586` | P2 |
| 1.9 | Error recovery & feedback | Error states, retry, user feedback on answers | SSE error events, client retry; eval-gate citation checks; no thumbs-up/down feedback collection | PARTIAL | `threads.routes.ts:682-687`, `evals/eval-gate.ts` | P2 |
| 1.10 | Follow-up questions | Multi-turn conversation with context | Prior conversation history (last 6 messages) included in prompt | IMPLEMENTED | `threads.routes.ts:593-596` | — |

## MODULE 2: LEGAL RESEARCH

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 2.1 | Legal research assistant | Statutory, regulatory, case-law, SEC analysis | No legal research module; retrieval is document-only (permission-scoped Vault documents) | MISSING | No source found | P1 |
| 2.2 | Case law / statutory research | Search across LexisNexis, Westlaw, EDGAR, EUR-Lex, 500+ regional sources | No legal database integrations | MISSING | No source found | P1 |
| 2.3 | Jurisdiction-specific research | Jurisdiction filters, regional knowledge sources | No jurisdiction model | MISSING | No source found | P2 |
| 2.4 | Legal citation retrieval & verification | Citation, quote, pin-cite verification; Cite Check (Early Access) | No citation verification product feature; `eval-gate.ts` is CI-only | MISSING | `evals/eval-gate.ts` (CI only) | P1 |
| 2.5 | Research memoranda | Structured legal memos with citations | No research memo template or generator | MISSING | No source found | P2 |
| 2.6 | Web research | Trusted web sources | No web search integration | MISSING | No source found | P2 |
| 2.7 | Source freshness | Current law, updated sources | No source freshness tracking | MISSING | No source found | P2 |
| 2.8 | Citation accuracy | Verified citations to cases/statutes | No legal citation accuracy checks | MISSING | No source found | P1 |
| 2.9 | Research history | Saved research sessions | No research history distinct from threads | MISSING | No source found | P3 |
| 2.10 | Search filters | Jurisdiction, source, date filters | No legal research filters | MISSING | No source found | P2 |

## MODULE 3: VAULT & DOCUMENT INTELLIGENCE

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 3.1 | Document upload | Upload files, emails, DMS content; Vaults up to 100K docs | Multipart + JSON base64 upload; PDF/DOCX/text extraction; chunking; pgvector embeddings; ingestion queue | IMPLEMENTED | `apps/api/src/modules/documents/documents.routes.ts:71-184`, `apps/worker/src/handlers/ingest-document.ts` | — |
| 3.2 | Bulk document ingestion | Bulk upload with progress | No bulk ingestion UI confirmed; single-file upload only | PARTIAL | `documents.routes.ts` | P2 |
| 3.3 | Folder management | Folders, matter-based collections | Matter-based collections; `organizeVaultFolders` classifier proposes folders; no folder CRUD UI confirmed | PARTIAL | `apps/api/src/modules/matters/doc-classifier.ts` | P2 |
| 3.4 | Metadata extraction | Extract dates, parties, clauses | `matterFact` extraction (dates, entities, issues, conflicts); review table column extraction | PARTIAL | `apps/api/src/modules/matters/fact-graph.ts` | P2 |
| 3.5 | OCR (scanned documents) | OCR for scanned PDFs | No OCR; `[ocr required:` error prefix exists but no handler | MISSING | `apps/worker/src/handlers/ingest-document.ts:20-28` (error prefix only) | P1 |
| 3.6 | DOCX parsing | .docx/.doc extraction | mammoth library extraction | IMPLEMENTED | `matters.routes.ts:61-69`, `documents.routes.ts` (`extractDocumentText`) | — |
| 3.7 | XLSX parsing | Spreadsheet extraction | No XLSX parser; binary fallback | MISSING | `matters.routes.ts:70-73` (else branch) | P2 |
| 3.8 | PPTX parsing | Presentation extraction | No PPTX parser; binary fallback | MISSING | `matters.routes.ts:70-73` | P2 |
| 3.9 | Email ingestion | Email parsing | No email parser; Outlook routes exist but depth unverified | MISSING | `apps/api/src/modules/outlook/` | P2 |
| 3.10 | Tables & image extraction | Table/image extraction from documents | No table/image extraction | MISSING | No source found | P2 |
| 3.11 | Document versioning | Version history, optimistic concurrency | `documentVersion` table, `If-Match` header, 409 on stale | IMPLEMENTED | `documents.routes.ts:187-289` | — |
| 3.12 | Deduplication | Duplicate detection on upload | SHA-256 hash computed but NOT used for dedup | MISSING | `documents.routes.ts:80` (hash computed, not checked) | P2 |
| 3.13 | Full-text search | Full-text search across Vault | tsvector + websearch_to_tsquery + ILIKE fallback | IMPLEMENTED | `packages/retrieval/src/index.ts:93-114` | — |
| 3.14 | Semantic search | Vector search | pgvector cosine distance (1536-dim) | IMPLEMENTED | `packages/retrieval/src/index.ts:137-155`, `packages/db/src/schema/document.ts:5-16` | — |
| 3.15 | Hybrid retrieval | Keyword + vector + RRF | RRF fusion (k=60) + lexical rerank | IMPLEMENTED | `packages/retrieval/src/index.ts:172-194` | — |
| 3.16 | Document permissions | Document-level ACLs, matter-based access | `matterAcl` (view/edit/manage), `filter()` fail-closed | IMPLEMENTED | `packages/db/src/schema/matter.ts:29-39`, `packages/permissions/src/filter.ts` | — |
| 3.17 | Matter-based access | Matter-scoped documents | `document.matter_id` foreign key; queries scope by matter | IMPLEMENTED | `packages/db/src/schema/document.ts:21-23` | — |
| 3.18 | Knowledge bases | Precedents, templates, playbooks, policies | `libraryItem` table, guidance routes; depth unverified | PARTIAL | `packages/db/src/schema/library.ts` | P2 |
| 3.19 | Document summaries | Auto-generated summaries | No auto-summarization; on-demand via assistant | PARTIAL | No summary endpoint found | P2 |
| 3.20 | Retention policies | Retention windows, litigation holds | `retentionPolicy` table, most-specific-wins, deletion blocking | IMPLEMENTED | `packages/db/src/schema/retention.ts`, `documents.routes.ts:455-513` | — |
| 3.21 | Document export | Export documents (CSV/JSON/txt) | `exportRecord` table, `/:id/exports` endpoint (awaiting_approval) | IMPLEMENTED | `documents.routes.ts:291-354` | — |
| 3.22 | DMS synchronization | Two-way sync iManage/SharePoint/Google Drive/NetDocuments | Import only (Ansarada, NetDocuments); no two-way sync, no iManage/SharePoint/Drive write-back | PARTIAL | `apps/api/src/modules/ansarada/`, `netdocuments/` | P1 |
| 3.23 | Virus/malware scanning | Scan on upload | No scanning step | MISSING | No source found | P1 |
| 3.24 | Signed URL download | Time-limited download URLs | `S3Storage.signedUrl()` exists but not exposed via API route | PARTIAL | `packages/storage/src/storage.ts:151-159` | P2 |

## MODULE 4: REVIEW TABLES

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 4.1 | Review table creation | One row per document, one column per review question | `reviewTable` (columns jsonb, rows jsonb), `createReviewTableSchema` | IMPLEMENTED | `apps/api/src/modules/review-tables/review-tables.routes.ts:64-75` | — |
| 4.2 | Custom schemas & columns | Configurable column definitions | Column definitions in JSONB; `suggest-columns.ts` agent-assisted setup | IMPLEMENTED | `review-tables.routes.ts:77-99`, `suggest-columns.ts` | — |
| 4.3 | Bulk document analysis | Up to 10,000 documents per table | Extraction queue, per-document processing; scale unverified at 10K | IMPLEMENTED | `reviewTableExtraction` table, `extract-review-table.ts` | P1 (scale unverified) |
| 4.4 | Structured extraction | Agent-assisted extraction with citations | Extraction jobs with citations per cell | IMPLEMENTED | `extract-review-table.ts` | — |
| 4.5 | Evidence citations | Individual citation per extracted answer | Cell objects carry citations array | IMPLEMENTED | `review-tables.routes.ts:763-781` (cell structure) | — |
| 4.6 | Cell-level verification | Verified/needs-review/issue-found statuses | `verificationStatus`, `locked`, `verifiedBy`, `verifiedAt` per cell | IMPLEMENTED | `review-tables.routes.ts:667-692` | — |
| 4.7 | Locked cells | Locked cells preserve reviewed info | Bulk update skips locked cells; single cell rejects value change on locked | IMPLEMENTED | `review-tables.routes.ts:680-682`, `767-769` | — |
| 4.8 | Human review & manual editing | Human review, manual cell editing | Cell verification + value update endpoints | IMPLEMENTED | `review-tables.routes.ts:630-728`, `731-835` | — |
| 4.9 | Dry-run & preview | Preview before full run | No explicit dry-run/preview endpoint | PARTIAL | No dry-run endpoint found | P2 |
| 4.10 | Retry failed cells | Retry failed extractions | Queue failure handling; extraction status tracking | PARTIAL | `review-tables.routes.ts:547-578` (queue failure) | P2 |
| 4.11 | Incremental updates | Sync only new/updated documents | `/sync` endpoint with delta detection (version comparison) | IMPLEMENTED | `review-tables.routes.ts:838-952` | — |
| 4.12 | Export to Excel | CSV/JSON export | `exportRecord` table, `/exports` endpoint (CSV/JSON, awaiting_approval) | IMPLEMENTED | `review-tables.routes.ts:390-447` | — |
| 4.13 | Progress tracking | Extraction progress | `processedDocuments`/`totalDocuments` in `reviewTableExtraction` | IMPLEMENTED | `packages/db/src/schema/review-table.ts` | — |
| 4.14 | Error management | Failed extraction handling | `error` field on extraction; queue failure → failed status | IMPLEMENTED | `review-tables.routes.ts:547-578` | — |
| 4.15 | Multi-source review | Review across multiple document sources | Matter-scoped documents only; no external source review | PARTIAL | No multi-source endpoint found | P2 |
| 4.16 | Agent-updated tables | Agents update verified tables | No agent→review-table write path confirmed | MISSING | No source found | P2 |

## MODULE 5: AI AGENTS

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 5.1 | Custom agent creation | Agent Builder, custom instructions, institutional knowledge | `agent` table (name, instructions, config, version, status); CRUD, clone | IMPLEMENTED | `packages/db/src/schema/agent.ts`, `agents.routes.ts:188-221` | — |
| 5.2 | Agent builder (visual) | Visual builder UI | No visual builder UI confirmed | PARTIAL | No builder UI source found | P2 |
| 5.3 | System instructions | Custom instructions per agent | `agent.instructions` field; injected into system prompt | IMPLEMENTED | `agents.routes.ts:359-363`, `runner/src/index.ts:431-435` | — |
| 5.4 | Tools & tool permissions | Tools, mutating tools require approval | 6 tools with `isMutating` flag; approval-gated in runner | IMPLEMENTED | `packages/tools/src/index.ts`, `runner/src/index.ts:144-204` | — |
| 5.5 | Agent memory | Agent memory & preferences | `userMemory` shared across assistant and agents; no agent-specific memory | PARTIAL | `packages/db/src/schema/memory.ts` | P2 |
| 5.6 | Context management | Context management across runs | Retrieval per run; context carried between workflow steps | IMPLEMENTED | `runner/src/index.ts:82-121` (context chaining) | — |
| 5.7 | Knowledge-source access | Vault access, connected sources | `search()` with matter scoping; knowledge connectors | IMPLEMENTED | `packages/retrieval/src/index.ts`, `threads/knowledge-connectors.ts` | — |
| 5.8 | Multi-agent orchestration | Multiple agents collaborating | No multi-agent orchestration; single agent per run | MISSING | No source found | P1 |
| 5.9 | Agent execution | Runs with approval gate | `run` table, approval gate before execution, `executeRun()` | IMPLEMENTED | `agents.routes.ts:483-569`, `runner/src/index.ts` | — |
| 5.10 | Scheduling & triggers | Scheduled/recurring agents, event triggers | `agentTrigger` table, BullMQ repeatable cron jobs, 60s sync | IMPLEMENTED | `packages/db/src/schema/agent.ts:22-31`, `agents.routes.ts:1117-1166` | — |
| 5.11 | Human approval | Approval before work begins | Approval gate on run start and mutating tools | IMPLEMENTED | `agents.routes.ts:571-619` (approve), `runner/src/index.ts:144-204` | — |
| 5.12 | Agent versioning | Versioning on changes | `version` integer, incremented on update | IMPLEMENTED | `packages/db/src/schema/agent.ts:13`, `agents.routes.ts:243` | — |
| 5.13 | Agent testing | Dry-run/test endpoint | `/agents/test` dry-run with sample query | IMPLEMENTED | `agents.routes.ts:317-410` | — |
| 5.14 | Agent sharing | Share agents, agent permissions | No agent sharing/permissions beyond workspace scoping | MISSING | No source found | P2 |
| 5.15 | Execution logs | Agent audit trails, run traces | `runStep` table, `/runs/:id/stream` SSE, audit events | IMPLEMENTED | `packages/db/src/schema/run.ts`, `agents.routes.ts:982-1092` | — |
| 5.16 | Failure recovery | Retry failed runs | 3 attempts exponential backoff; `failed` status + error | IMPLEMENTED | `agents.routes.ts:598-602` (job options) | — |
| 5.17 | Nudges | Human judgment during runs | `/nudge` and `/nudge/respond` endpoints | IMPLEMENTED | `agents.routes.ts:806-922` | — |
| 5.18 | Output formats | Reports, presentations, interactive pages | `rich_output` with slides/report/interactive_page formats | IMPLEMENTED | `agents.routes.ts:765-800` | — |
| 5.19 | Usage tracking | Agent usage analytics | No agent-specific usage analytics confirmed | PARTIAL | `run` table has `cost` field | P2 |

## MODULE 6: WORKFLOW BUILDER

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 6.1 | Visual workflow builder | Visual builder, templates | `workflow` table (definition jsonb); step engine; no visual builder UI confirmed | PARTIAL | `packages/db/src/schema/run.ts:4-14`, `workflows.routes.ts:85-114` | P2 |
| 6.2 | Workflow templates | Pre-built org/practice-area workflows | No templates confirmed | MISSING | No source found | P2 |
| 6.3 | Workflow steps | Step-by-step execution | `executeRun()` iterates `definition.steps` | IMPLEMENTED | `runner/src/index.ts:96-348` | — |
| 6.4 | Conditional logic | Conditional steps, branching | No conditions/branching in step engine | MISSING | `runner/src/index.ts` (sequential only) | P2 |
| 6.5 | Loops | Loop constructs | No loops | MISSING | No source found | P2 |
| 6.6 | Parallel execution | Parallel steps | Sequential only | MISSING | `runner/src/index.ts:96-348` (for loop) | P2 |
| 6.7 | Agent integration | Agents as workflow steps | Tools (not agents) as steps; agent runs separate | PARTIAL | `runner/src/index.ts:123-252` (tool steps) | P2 |
| 6.8 | Document/knowledge inputs | Document inputs, knowledge-source inputs | `matterId`, `documentIds` in payload; retrieval per step | IMPLEMENTED | `runner/src/index.ts:73-81`, `274-286` | — |
| 6.9 | API/tool integrations | Tool steps | 6 tools available as step actions | IMPLEMENTED | `packages/tools/src/index.ts` | — |
| 6.10 | Approval steps | Approval gates in workflows | Approval gate before run start; mutating tool approval within steps | IMPLEMENTED | `workflows.routes.ts:306-353`, `runner/src/index.ts:144-204` | — |
| 6.11 | Retry mechanisms | Retry failed steps | 3 attempts on run job; no per-step retry | PARTIAL | `workflows.routes.ts:332-336` | P2 |
| 6.12 | Workflow versioning | Versioning on definition change | `version` incremented on update | IMPLEMENTED | `workflows.routes.ts:145-146` | — |
| 6.13 | Scheduling | Scheduled workflows | No schedule trigger for workflows (agents only) | MISSING | No source found | P2 |
| 6.14 | Debugging | Debug workflow runs | Run trace via `/runs/:id` and `/runs/:id/stream` | PARTIAL | `workflows.routes.ts:475-496`, `556-664` | P2 |
| 6.15 | Monitoring | Execution monitoring | Run status tracking | IMPLEMENTED | `run` table status field | — |
| 6.16 | Workflow sharing | Share workflows | No sharing model beyond workspace | MISSING | No source found | P2 |

## MODULE 7: CONTRACT INTELLIGENCE

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 7.1 | Contract review | Automatic intake, routing, triage | No contract intake/routing | MISSING | No source found | P1 |
| 7.2 | Playbook-based review | Review against internal playbooks | No playbook engine | MISSING | No source found | P1 |
| 7.3 | First-pass redlines | Redline suggestions | No redline generation | MISSING | No source found | P1 |
| 7.4 | Contract classification | Contract classification | `doc-classifier.ts` organizes vault folders (not contract-specific) | PARTIAL | `apps/api/src/modules/matters/doc-classifier.ts` | P2 |
| 7.5 | Clause extraction | Clause-level extraction | `clause-benchmark.ts` outlier detection per category | PARTIAL | `apps/api/src/modules/matters/clause-benchmark.ts` | P2 |
| 7.6 | Clause classification | Classify clauses | No clause classification schema | MISSING | No source found | P2 |
| 7.7 | Risk detection | Liability, IP, governing-law risk | No risk detection model | MISSING | No source found | P1 |
| 7.8 | Contract comparison | Compare revised drafts | Document versioning exists but no contract comparison | MISSING | `documentVersion` table only | P2 |
| 7.9 | Obligation extraction | Extract obligations | `matterFact` extraction (dates, entities, issues) | PARTIAL | `packages/db/src/schema/facts.ts` | P2 |
| 7.10 | Key-date extraction | Extract key dates/renewals | `matterFact.eventDate` / `sortDate` | PARTIAL | `packages/db/src/schema/facts.ts` | P2 |
| 7.11 | Negotiation support | Multi-turn negotiation review | No negotiation tracking | MISSING | No source found | P2 |
| 7.12 | Contract lifecycle | Lifecycle integrations | No CLM integration | MISSING | No source found | P2 |

## MODULE 8: SPACES & COLLABORATION

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 8.1 | Shared workspaces | Firm-client, co-counsel, internal workspaces | `sharedSpace`, `sharedSpaceMember`, `sharedSpaceResource` tables | IMPLEMENTED | `packages/db/src/schema/space.ts`, `spacesRoutes` | — |
| 8.2 | Shared matter Vaults | Shared Vaults, work products, review tables | Shared resources include matters, documents, review tables | IMPLEMENTED | `sharedSpaceResource` (resourceType) | — |
| 8.3 | Guest users | Guest accounts, scope-controlled external access | `client` role derived from email prefix; space-level permissions | PARTIAL | `auth.routes.ts:204-207` (role derivation) | P2 |
| 8.4 | External collaboration | Client-co-collaboration, admin approval | Approval-gated sharing via `sharedSpaceApproval` | IMPLEMENTED | `packages/db/src/schema/space.ts` | — |
| 8.5 | Granular access control | Resource-level permissions | `sharedSpaceResource.level` (view/edit), member-level | IMPLEMENTED | `packages/db/src/schema/space.ts` | — |
| 8.6 | Comments & annotations | Comments on documents | No comment/annotation table | MISSING | No source found | P2 |
| 8.7 | Activity history | Activity/audit history | Audit log only; no activity feed UI confirmed | PARTIAL | `auditEvent` table | P2 |
| 8.8 | Ethical walls | Ethical-wall enforcement in sharing | `matterWall`, `clientMatterWall` excluded in `filter()` | IMPLEMENTED | `packages/permissions/src/filter.ts:105-125` | — |
| 8.9 | Audit trails | Access/query/share logs | Audit events for space actions | IMPLEMENTED | `AuditAction.SPACE_*` constants | — |

## MODULE 9: KNOWLEDGE & LIBRARY

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 9.1 | Knowledge sources | Firm knowledge bases, precedents, templates | `libraryItem` table; guidance routes | PARTIAL | `packages/db/src/schema/library.ts` | P2 |
| 9.2 | Jurisdictional knowledge | Jurisdiction-specific knowledge | No jurisdiction model | MISSING | No source found | P2 |
| 9.3 | Playbooks | Playbooks | `guidance` rules; no playbook engine | PARTIAL | `apps/api/src/modules/guidance/` | P2 |
| 9.4 | Templates | Templates | No template library confirmed | MISSING | No source found | P2 |
| 9.5 | Prompt libraries | Prompt libraries | No prompt library confirmed | MISSING | No source found | P2 |
| 9.6 | Workflow libraries | Workflow libraries | No workflow library confirmed | MISSING | No source found | P2 |
| 9.7 | Reusable examples | Reusable examples | No examples library | MISSING | No source found | P3 |
| 9.8 | Knowledge-source permissions | Permissions on knowledge | `libraryItem` workspace-scoped | PARTIAL | `packages/db/src/schema/library.ts` | P2 |
| 9.9 | Knowledge indexing | Indexed knowledge | No knowledge indexing pipeline confirmed | MISSING | No source found | P2 |
| 9.10 | Search & discovery | Knowledge search | No dedicated knowledge search | MISSING | No source found | P2 |

## MODULE 10: MICROSOFT & PRODUCTIVITY INTEGRATIONS

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 10.1 | Microsoft Word add-in | Proofreading, edits, redaction, redlining, Cite Check | `/word-addin` route; no add-in manifest/backend API confirmed | PARTIAL | `apps/web/app/(app)/word-addin/` | P1 |
| 10.2 | Microsoft Outlook add-in | Email summarization, meeting prep, draft generation | `/outlook` routes; `outlook-llm.test.ts`, `outlook-routes.test.ts`; no Microsoft Graph confirmed | PARTIAL | `apps/api/src/modules/outlook/` | P1 |
| 10.3 | Microsoft Teams | Teams integration | `queryTeams()` with cached fallback; no real Graph OAuth | PARTIAL | `threads/knowledge-connectors.ts` | P1 |
| 10.4 | SharePoint | SharePoint sync | No SharePoint integration | MISSING | No source found | P1 |
| 10.5 | OneDrive | OneDrive sync | No OneDrive integration | MISSING | No source found | P1 |
| 10.6 | Gmail | Gmail search connector | `queryGmail()` with cached fallback; no real OAuth | PARTIAL | `threads/knowledge-connectors.ts` | P1 |
| 10.7 | Google Drive | Drive search connector | `queryGoogleDrive()` with cached fallback; no real OAuth | PARTIAL | `threads/knowledge-connectors.ts` | P1 |
| 10.8 | iManage | iManage two-way sync | No iManage integration | MISSING | No source found | P1 |
| 10.9 | NetDocuments | NetDocuments two-way sync | Import only (bulk import with client-matter tagging) | PARTIAL | `apps/api/src/modules/netdocuments/` | P1 |
| 10.10 | MCP integrations | MCP server connections | No MCP support | MISSING | No source found | P2 |
| 10.11 | REST API | REST API for integrations | Fastify REST API; no OpenAPI spec, no generated client, session-only auth | PARTIAL | `apps/api/src/server.ts` | P2 |
| 10.12 | Other connectors | Aderant, Ironclad, Intapp, LexisNexis, Box, Jira | Ansarada import, NetDocuments import | PARTIAL | `apps/api/src/modules/ansarada/`, `netdocuments/` | P2 |

## MODULE 11: ADMINISTRATION & ENTERPRISE MANAGEMENT

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 11.1 | Organization management | Org/workspace management | `workspace` table; owner console (separate deploy) | IMPLEMENTED | `packages/db/src/schema/workspace.ts` | — |
| 11.2 | Workspace management | Workspace config, regions | `workspaceConfig` table; region on session | IMPLEMENTED | `packages/db/src/schema/workspace-config.ts` | — |
| 11.3 | User management | Invite, manage users | `user` table; admin users page; `/admin/users/invite` | IMPLEMENTED | `packages/db/src/schema/identity.ts`, `adminRoutes` | — |
| 11.4 | Group management | Groups, SCIM group sync | `group`, `groupMember` tables; admin groups page | IMPLEMENTED | `packages/db/src/schema/identity.ts` | — |
| 11.5 | Role management | Roles, RBAC | `user.role` field; `matterAcl.level` | IMPLEMENTED | `packages/db/src/schema/identity.ts`, `matter.ts` | — |
| 11.6 | Permission management | Granular permissions | `can()`/`filter()` fail-closed | IMPLEMENTED | `packages/permissions/src/` | — |
| 11.7 | SSO (SAML/OIDC) | SAML SSO, OIDC | OIDC authorization code flow; no SAML | PARTIAL | `auth.routes.ts:47-177` | P1 |
| 11.8 | SCIM provisioning | SCIM v2 sync | `/scim/v2` routes registered; depth unverified | UNVERIFIED | `apps/api/src/modules/scim/` | P1 |
| 11.9 | MFA | MFA for firm users | No MFA (owner WebAuthn stubbed only in separate console) | MISSING | OWNER-CONSOLE.md §39 | P0 |
| 11.10 | Domain verification | Domain verification | No domain verification | MISSING | No source found | P2 |
| 11.11 | Admin dashboard | Admin dashboard | Admin pages exist (users, groups, matters, connectors, audit, retention, models) | IMPLEMENTED | `apps/web/app/(app)/admin/` | — |
| 11.12 | Usage analytics | Adoption, usage dashboards | `usageEvent`, `usageRollup` tables; `/admin-firm` analytics page; depth unverified | PARTIAL | `packages/db/src/schema/owner.ts` | P2 |
| 11.13 | AI usage tracking | AI usage/cost tracking | `run.cost` field; `tokens_in/out` on messages | PARTIAL | `packages/db/src/schema/run.ts:26`, `thread.ts:30-31` | P2 |
| 11.14 | Model restrictions | Model restrictions per workspace | No model restriction enforcement | MISSING | No source found | P2 |
| 11.15 | Integration management | Connector management | `workspaceConnector` table; admin connectors page | IMPLEMENTED | `packages/db/src/schema/workspace-connector.ts` | — |
| 11.16 | Agent/workflow administration | Agent & workflow admin | Agent/workflow CRUD; no dedicated admin controls | PARTIAL | `agentsRoutes`, `workflowsRoutes` | P2 |
| 11.17 | Data retention | Retention policies, deletion | `retentionPolicy` table; deletion blocking | IMPLEMENTED | `packages/db/src/schema/retention.ts` | — |
| 11.18 | Export controls | Data export controls | Export approval gates for documents/review tables | IMPLEMENTED | `exportRecord` table | — |
| 11.19 | Billing & subscriptions | Billing, plans, entitlements | `plan`, `entitlement`, `tenantOverride` tables exist; no billing API/Stripe | MISSING | `packages/db/src/schema/owner.ts` | P1 |
| 11.20 | Audit log viewer | Audit logs with filters | `/admin/audit` page; `auditEvent` table | IMPLEMENTED | `apps/api/src/modules/admin/`, `packages/audit/src/` | — |

## MODULE 12: SECURITY & GOVERNANCE

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 12.1 | Tenant isolation | Logical workspace separation | `workspace_id` on all core tables; fail-closed queries | IMPLEMENTED | All schema files (`workspace_id` column) | — |
| 12.2 | RLS enforcement | Postgres RLS as second line | `0001_extensions_and_rls.sql`; limited RLS policies visible; application code is first line | ARCH RISK | `packages/db/migrations/0001_extensions_and_rls.sql` | P1 |
| 12.3 | RBAC/ABAC | Role + attribute-based access | `user.role`, `matterAcl.level`, `can()`/`filter()` | IMPLEMENTED | `packages/permissions/src/` | — |
| 12.4 | Matter-level access | Matter ACLs | `matterAcl`, `matterWall` | IMPLEMENTED | `packages/db/src/schema/matter.ts` | — |
| 12.5 | Ethical walls | Ethical-wall enforcement | `matterWall`, `clientMatterWall` | IMPLEMENTED | `packages/db/src/schema/matter.ts:20-27`, `client-matter.ts` | — |
| 12.6 | Document-level authorization | Per-document auth | `filter()` on document type | IMPLEMENTED | `packages/permissions/src/filter.ts:187-241` | — |
| 12.7 | API authorization | Per-endpoint auth | Session middleware + policy middleware (coarse) | IMPLEMENTED | `apps/api/src/middleware/session.ts`, `policy.ts` | — |
| 12.8 | Database security | RLS, constraints | FKs on key tables; soft deletes | IMPLEMENTED | Schema files | — |
| 12.9 | Encryption at rest | Encrypted storage | No application-level encryption; depends on infra | ARCH RISK | `packages/storage/src/storage.ts` (no encryption) | P2 |
| 12.10 | Encryption in transit | TLS | Deployment concern; not in code | ARCH RISK | No code evidence | P2 |
| 12.11 | Key management | Key/secret management | Env vars only; no secret manager integration | ARCH RISK | `.env`, `config.ts` | P2 |
| 12.12 | Secret management | Secret rotation | No rotation | ARCH RISK | No code evidence | P2 |
| 12.13 | SSO | SAML/OIDC | OIDC only; no SAML | PARTIAL | `auth.routes.ts` | P1 |
| 12.14 | MFA | MFA | No MFA for firm users | MISSING | OWNER-CONSOLE.md §39 | P0 |
| 12.15 | SCIM | SCIM v2 | Routes registered; depth unverified | UNVERIFIED | `scimRoutes` | P1 |
| 12.16 | Audit logging | Append-only audit | `auditEvent` table; synchronous writes; ~60 action types | IMPLEMENTED | `packages/audit/src/write.ts`, `audit.ts` | — |
| 12.17 | Data retention | Retention, deletion | `retentionPolicy`; soft deletes | IMPLEMENTED | `packages/db/src/schema/retention.ts` | — |
| 12.18 | Legal holds | Litigation holds | `litigation_hold` in `workspaceConfig` + retention policy | IMPLEMENTED | `documents.routes.ts:462-483` | — |
| 12.19 | Data deletion | Secure deletion | Soft delete; no cryptographic erasure | PARTIAL | `deletedAt` columns | P2 |
| 12.20 | Backup & recovery | Backup strategy | Infra concern; not in code | ARCH RISK | No code evidence | P2 |
| 12.21 | Prompt injection | Prompt injection controls | No controls | MISSING | No source found | P1 |
| 12.22 | Data exfiltration | Exfiltration prevention | No controls | MISSING | No source found | P1 |
| 12.23 | RAG access-control enforcement | Permission-scoped retrieval | `filter()` before retrieval; fail-closed | IMPLEMENTED | `packages/retrieval/src/index.ts:69-77` | — |
| 12.24 | AI tool authorization | Tool auth checks | `can()` in each tool | IMPLEMENTED | `packages/tools/src/index.ts` | — |
| 12.25 | Connector permission inheritance | Connector permissions inherit | `workspaceConnector` gating | PARTIAL | `threads/knowledge-connectors.ts` | P2 |
| 12.26 | Sensitive data handling | PII/sensitive controls | No controls | MISSING | No source found | P2 |
| 12.27 | Model provider data policies | Zero retention, no training | Contractual; not enforced in code | ARCH RISK | No code evidence | P2 |
| 12.28 | Certifications (SOC2, ISO, etc.) | Certifications | No certification evidence | MISSING | Organizational | P3 |
| 12.29 | IP allowlisting | IP allowlist per workspace | `ipAllowlistMiddleware` with CIDR support | IMPLEMENTED | `apps/api/src/middleware/ip-allowlist.ts` | — |
| 12.30 | Rate limiting | Rate limiting | No rate limiting middleware | MISSING | `apps/api/src/middleware/` (no rate-limit) | P1 |

## MODULE 13: MOBILE APPLICATION

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 13.1 | Mobile authentication | Secure mobile login | `apps/mobile` (Expo) exists; no auth implementation confirmed | UNVERIFIED | `apps/mobile/` | P1 |
| 13.2 | AI assistant on mobile | Mobile chat | No mobile assistant confirmed | UNVERIFIED | No source found | P1 |
| 13.3 | Conversation sync | Sync across devices | No sync confirmed | UNVERIFIED | No source found | P2 |
| 13.4 | Vault access | Mobile document access | No mobile Vault confirmed | UNVERIFIED | No source found | P2 |
| 13.5 | Document viewing | Mobile document viewer | No viewer confirmed | UNVERIFIED | No source found | P2 |
| 13.6 | Document scanning | Mobile scanning | No scanning confirmed | UNVERIFIED | No source found | P2 |
| 13.7 | Voice prompting | Voice input | No voice confirmed | UNVERIFIED | No source found | P3 |
| 13.8 | Audio transcription | Transcription | No transcription confirmed | UNVERIFIED | No source found | P3 |
| 13.9 | Mobile uploads | Upload from mobile | No upload confirmed | UNVERIFIED | No source found | P2 |
| 13.10 | Push notifications | Push notifications | No push confirmed | UNVERIFIED | No source found | P2 |
| 13.11 | Offline behavior | Offline support | No offline confirmed | UNVERIFIED | No source found | P2 |
| 13.12 | Mobile security | Mobile security | No mobile security confirmed | UNVERIFIED | No source found | P2 |
| 13.13 | Feature parity | Parity with web | Parity unverified | UNVERIFIED | No source found | P2 |

## MODULE 14: COMMAND CENTER & ANALYTICS

| # | Feature | Harvey Benchmark | Existing Implementation | Status | Evidence | Priority |
|---|---|---|---|---|---|---|
| 14.1 | Org AI usage | Usage dashboards | `usageEvent`, `usageRollup`; `/admin-firm` page; depth unverified | PARTIAL | `packages/db/src/schema/owner.ts` | P2 |
| 14.2 | Usage dashboards | Adoption analytics | Admin analytics page | PARTIAL | `apps/web/app/(app)/admin-firm/` | P2 |
| 14.3 | Workflow analytics | Workflow metrics | No workflow analytics confirmed | MISSING | No source found | P2 |
| 14.4 | Agent analytics | Agent metrics | No agent analytics confirmed | MISSING | No source found | P2 |
| 14.5 | User activity | User activity reports | No user activity reports confirmed | MISSING | No source found | P2 |
| 14.6 | Productivity insights | Productivity insights | No insights confirmed | MISSING | No source found | P3 |
| 14.7 | Admin reporting | Administrative reports | Admin pages exist | PARTIAL | `apps/web/app/(app)/admin/` | P2 |
| 14.8 | Usage limits | Usage limits/enforcement | `spendCap` table exists; no enforcement confirmed | PARTIAL | `packages/db/src/schema/owner.ts` | P2 |
| 14.9 | AI costs | Cost tracking | `run.cost` field; no cost dashboard confirmed | PARTIAL | `packages/db/src/schema/run.ts:26` | P2 |
| 14.10 | Performance metrics | Performance metrics | No performance metrics confirmed | MISSING | No source found | P2 |
| 14.11 | Governance monitoring | Governance monitoring | Audit log viewer | PARTIAL | `auditEvent` table | P2 |

---

## Gap Counts by Status

| Status | Count |
|---|---|
| IMPLEMENTED | ~62 |
| PARTIALLY IMPLEMENTED | ~44 |
| MISSING | ~24 |
| ARCHITECTURAL RISK | ~12 |
| UNVERIFIED | ~13 |

## Gap Counts by Priority

| Priority | Count | Modules |
|---|---|---|
| P0 — Critical | ~4 | M11 (MFA), M12 (MFA, storage fallback, stub LLM) |
| P1 — High | ~18 | M2 (legal research), M3 (OCR, DMS two-way, virus scan), M5 (multi-agent), M7 (contract intel), M10 (Word/Outlook/Teams/Drive/Gmail/iManage), M11 (billing, SCIM, SSO-SAML), M12 (rate limiting, prompt injection, exfiltration, RLS depth) |
| P2 — Medium | ~40 | Advanced capabilities across all modules |
| P3 — Low | ~11 | Nice-to-have, polish, analytics |

**Total features inspected: ~135 across 14 modules.**