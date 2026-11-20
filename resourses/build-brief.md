# Build brief — "Harvey-style" legal AI platform

You are the lead engineer on a new product. Read this whole document before writing code. When something here conflicts with your instincts, this document wins; when this document is silent, ask me rather than inventing scope.

---

## 1. What we are building

A workspace for a law firm where lawyers and legal teams use AI over their own documents and matters.

Three things it must do well:

1. **Answer questions about the firm's documents, with citations.** Not general legal knowledge — answers grounded in the matter's own files, every factual sentence traceable to a document and page.
2. **Produce work product.** Draft documents, build review tables across document sets, run repeatable multi-step workflows.
3. **Delegate.** Agents that run on a schedule or a trigger, with a human approval gate before anything is written, sent or deleted.

Users: associates and partners (doing the work), knowledge/innovation teams (building workflows), IT and general counsel (administering access). Assume every user is a professional whose time is expensive and whose tolerance for a confident wrong answer is zero.

### What it must never do

- Never show a user a document, matter, or snippet they are not permitted to see — not in results, not in counts, not in error messages, not in timing.
- Never present an unsupported claim as fact. If retrieval finds nothing inside the caller's permission scope, the product says so.
- Never take an irreversible action (write, send, delete, export) without an explicit human confirmation.
- Never train on customer data or send it anywhere it wasn't contracted to go.

---

## 2. Scope

### v1 (build this)

- Auth: SSO (SAML/OIDC) + SCIM group sync
- Workspace + matters + groups + roles
- Document vault: upload, ingestion, versioning, delete, retention
- Assistant: threads, streaming answers, inline citations, source panel
- Retrieval with permission-scoped hybrid search and reranking
- Model gateway with one provider, routing stub, token accounting
- Admin: users, groups, matters, connector enablement, audit log viewer
- Audit log written from day one

### v1.5

- Workflows (multi-step runs) on the shared runner
- Review tables (column extraction over a document set, per-cell status, export)
- Drafting + document editor with tracked changes and versions

### v2

- Agents: builder, triggers, approval queue, run traces
- Tool runtime + MCP client (admin enables, user authorises, per-tool scopes)
- Evals harness with golden sets per practice area

### Explicit non-goals for now

- Mobile apps
- Billing/subscriptions
- Public marketing site
- Fine-tuning or training any model
- Native iManage/NetDocuments write-back (read-only sync in v1.5)

---

## 3. Non-negotiable architecture rules

These are the ones that are expensive to retrofit. Enforce them from the first commit.

1. **Permissions resolve before retrieval.** Compute the permitted document set for the caller *first*, then search inside it. Never search broadly and filter results afterwards — that leaks through counts, citations, timing and error messages.
2. **Every answer is grounded.** A response that makes a factual claim about a document must carry a citation pointing at document + version + page. Include an automated citation check in CI.
3. **Audit is append-only and synchronous.** Every prompt, retrieved document id, model call, tool call, output and export is recorded with a trace id. Losing audit events is a P1 incident.
4. **Everything runs as the invoking user.** No shared service identity for data access. An agent inherits the permissions of whoever triggered it.
5. **Indexes are disposable.** Postgres is the source of truth; the vector and search indexes can be dropped and rebuilt from Postgres + object store at any time.
6. **Workspace scoping is structural.** Every row carries `workspace_id`; every document row carries `matter_id` and its ACL. Use Postgres row-level security as a second line of defence, never as the only line.
7. **Fail closed.** If the permission service is unavailable, return no results.

---

## 4. Architecture

A modular monolith to start: one deployable, strict module boundaries, each module owning its tables and exposing a narrow interface. Split into services only when load or release cadence forces it.

```
Surfaces      web app · Word add-in · Outlook add-in · public API
Edge          identity (SSO/SCIM) · API gateway · workspace router · policy check
Experience    assistant · vault · workflows · agents · review tables · drafting
Core          permissions · retrieval · model gateway · tool runtime · job queue · audit
Data          postgres · vector index · object store · search index
External      model providers · DMS connectors · MCP servers · identity provider
```

### Request path (every feature follows it)

1. **Authenticate** — session → workspace + region pinned for the request.
2. **Scope** — permissions service returns the permitted matter/document set.
3. **Retrieve** — hybrid search inside that set, rerank, keep page anchors.
4. **Reason** — model gateway assembles the prompt with citations, streams tokens back.
5. **Act** — tool calls run as the user; writes/sends/deletes pause for confirmation.
6. **Record** — answer, citations, tool calls and exports appended to audit.

### Module interfaces (design these first)

```
permissions.can(userId, action, resourceId) -> bool
permissions.filter(userId, resourceIds) -> resourceIds
retrieval.retrieve(query, scope, k) -> Passage[]
retrieval.verify(answer, passages) -> {supported, unsupported[]}
models.complete(prompt, task, budget) -> Completion
models.stream(prompt, task) -> AsyncIterator<Token>
tools.call(toolId, args, userId) -> ToolResult
tools.approve(requestId, userId) -> ToolResult
jobs.enqueue(job) -> jobId
audit.write(event) -> void
```

---

## 5. Data model (core tables)

```
workspace(id, name, region, created_at)
user(id, workspace_id, email, name, status, idp_subject)
group(id, workspace_id, name, source)          -- source: local | scim
group_member(group_id, user_id)
matter(id, workspace_id, name, client, number, status, lead_user_id)
matter_acl(matter_id, principal_type, principal_id, level)   -- level: view | edit | manage
document(id, workspace_id, matter_id, name, mime, size, hash, current_version, status)
document_version(id, document_id, version, storage_key, extracted_text, page_count, created_by)
chunk(id, document_id, version, page, ord, text, embedding_ref)
thread(id, workspace_id, user_id, matter_id, title, created_at)
message(id, thread_id, role, content, citations jsonb, model, tokens_in, tokens_out)
workflow(id, workspace_id, name, definition jsonb, version)
run(id, workspace_id, kind, ref_id, status, started_at, finished_at, cost, error)
run_step(id, run_id, ord, name, status, input, output, started_at, finished_at)
agent(id, workspace_id, name, instructions, config jsonb, version, status, owner_id)
agent_trigger(id, agent_id, kind, schedule, event_filter, enabled)
approval(id, run_id, action, payload, status, decided_by, decided_at)
audit_event(id, workspace_id, actor_id, action, resource_type, resource_id, trace_id, payload, created_at)
```

Rules: soft-delete documents and users; never hard-delete audit rows; every table has `created_at`, `updated_at`; every write carries the trace id.

---

## 6. API surface (v1)

```
POST   /auth/session
GET    /me

GET    /matters
POST   /matters
GET    /matters/:id
PATCH  /matters/:id
GET    /matters/:id/documents
POST   /matters/:id/documents          multipart upload
GET    /documents/:id
GET    /documents/:id/versions
DELETE /documents/:id

GET    /threads
POST   /threads
GET    /threads/:id
POST   /threads/:id/messages           -> { messageId }
GET    /threads/:id/stream             SSE: token | citation | done | error

GET    /admin/users
POST   /admin/users/invite
GET    /admin/groups
GET    /admin/audit                    filters: actor, action, resource, from, to
GET    /admin/connectors
PATCH  /admin/connectors/:id
```

Conventions: JSON, snake_case, cursor pagination (`?cursor=&limit=`), `Idempotency-Key` required on all POSTs that create resources, errors as `{ error: { code, message, trace_id } }`, 403 (not 404) only when the user already knows the resource exists — otherwise 404.

---

## 7. UI

14 screens, all already designed in HTML. Rebuild them in the app with these tokens; do not invent new styles.

### Design tokens

```
--ink        #100F0C   primary text
--ink2       #524F49   secondary text
--meta       #706D66   meta text, icons
--faint      #ADABA5   timestamps, disabled
--line       #ECEBE9   1px borders, dividers
--fill       #F6F5F4   input backgrounds, active nav
--card       #FAFAF9   cards, panels
--green      #4E7D68   success / resolved
--amber      #A5762A   warning / paused
--red        #B23B3B   error / disputed
```

- Type: Inter (400/500/600), base 13.5px, line-height 1.4–1.5; page titles 26.5px/600, section heads 12.5px/600, meta 11.5px.
- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40.
- Radii: 6 (buttons), 8 (inputs), 10 (cards), 12 (panels).
- Borders: always 1px `--line`. **No drop shadows on cards.** One shadow only for floating popovers.
- Layout: 224px fixed sidebar, content max-width 1220, 32px gutters. Tables: 46px rows, 38px header, hairline row dividers, no zebra striping.
- Empty states: one line of text plus one action. Never an illustration.
- Motion: 120ms ease on hover/active only. No entrance animations, no spinners longer than 200ms without a progress label.

### Screen list

1. Assistant — landing with composer and quick actions
2. Chat — thread with citations, sources, follow-ups
3. Chat, generating — artifact card with live step list
4. Chat, artifact ready — document card with open/download
5. Draft split view — chat left, document editor right, tracked changes
6. Word add-in — 352px task pane with selection actions
7. Vault — matters + recent documents
8. Matter detail — documents table, tabs, activity
9. Workflows — library, grouped by practice area
10. Workflow detail — steps, sample output, run panel
11. Agents — library
12. Agent builder — step rail, instructions, tools, test panel
13. Agent overview — stats, recent runs, config, versions
14. Review table — grid with column menus, status pills, export
15. Connectors — admin grid with API/MCP badges
16. History, Library, Guidance — list and grid views
17. Command Center — users, groups, audit

---

## 8. Rules for AI behaviour

### Retrieval
- Hybrid: keyword + vector, then rerank. Never vector-only — "find the file called…" breaks it.
- Chunk by document structure (clause, paragraph), not fixed token windows; carry page numbers.
- If the top passages are below the relevance threshold, return empty and let the answer say what is missing.
- Cap context per request; prefer 8 precise passages over 40 loose ones.

### Answering
- Answer the question first, in the first sentence. No preamble ("Certainly! Here is…").
- Every factual claim about a document carries a citation chip. Grouped citations at the end of a paragraph, not after every sentence.
- Distinguish "the document says X" from "in my assessment X" explicitly.
- If the corpus does not answer it, say so in one line and offer the closest adjacent finding.
- Never quote more than ~25 words verbatim without a block quote.

### Drafting
- Work in a document model (blocks with styles), not plain text — tracked changes, versions and selection rewrites depend on it.
- Apply firm guidance silently; never mention that guidance exists.
- Every edit reports what changed in one line ("3 changes: notice now mutual, exclusion mutual, 12-month fee cap").

### Agents and tools
- Read-only tools run freely; write/send/delete require confirmation with a diff preview.
- A run is durable and resumable; steps are idempotent by key.
- An agent can never exceed the permissions of the user who triggered it.
- Publish requires passing the agent's own eval set.

---

## 9. Quality gates (CI, blocking)

- Unit tests on permissions: every access path has a positive and a negative test.
- Citation check on a golden set of 50 Q&A pairs per practice area; fail if unsupported-claim rate > 2%.
- Refusal test: 20 unanswerable questions must all produce "not found", zero fabrications.
- Latency budget: p95 time-to-first-token < 2.5s in the test environment.
- No new dependency without justification in the PR description.
- Migrations must be reversible.

---

## 10. How to work with me

- **One milestone at a time.** Propose the plan for the milestone, wait for approval, then build.
- **Small PRs.** One concern each; describe what changed and what you tested.
- **Ask before inventing.** If a requirement is ambiguous, ask one question rather than guessing and building the wrong thing.
- **No silent scope.** If you think something should be added, propose it; do not add it.
- **Report honestly.** If a test fails or a feature is half-done, say so plainly. Do not claim something works without running it.
- **Show, don't summarise.** When you finish a UI screen, tell me the route to open and what to look at.

---

## 11. Milestones and acceptance criteria

**M1 — Skeleton (1)**
Auth against a stub IdP, workspace + user + matter tables, sidebar shell, one page per nav item with empty states.
*Done when:* I can log in, see the shell, and create a matter.

**M2 — Vault (2)**
Upload → ingest → extract → chunk → index, with a progress state. Document list and detail.
*Done when:* I upload a 30-page PDF and see it chunked with page numbers in the DB.

**M3 — Assistant (3)**
Thread, streaming answer, retrieval, citations, source panel.
*Done when:* I ask a question about my uploaded document and every claim has a working citation.

**M4 — Permissions hardening (4)**
Groups, matter ACLs, the permitted-set filter in retrieval, and the full test suite.
*Done when:* the negative tests pass — user A cannot see matter B's content by any route, including counts and errors.

**M5 — Audit + Admin (5)**
Audit written on every path, admin user/group pages, audit viewer with filters.
*Done when:* I can trace one question from click to audit row and back.

Then v1.5 and v2 as scoped in §2.

---

## 12. Definition of done (every feature)

- Works end to end in the real UI, not just in tests
- Permissions tested positively and negatively
- Audit event written
- Empty, loading and error states designed
- Responsive at 1440, 1024 and 390px
- No console errors; no unhandled promise rejections
- One paragraph in the PR explaining the trade-off you made

---

Start with M1. Propose your plan — file structure, stack choices, and the order you'll build it — and wait for my approval before writing code.

Here are the follow-up prompts — one per milestone, paste them in order.

M1 — Skeleton

Build M1 from the brief: auth against a stub IdP, workspace/user/matter tables and migrations, the app shell (224px sidebar, the 7 nav items), and one empty-state page per nav item using the design tokens in §7. No business logic yet. Show me the file structure and stack choices first, then build. Done when I can log in, see the shell, and create a matter.

M2 — Vault

Build M2: document upload (multipart, idempotency key), ingestion pipeline (extract → page-aware chunking → embed → index), versioning, and the Vault + matter detail screens. Ingestion must be a queued job with visible status. Done when I upload a 30-page PDF and can see its chunks with page numbers in the DB.

M3 — Assistant

Build M3: threads, message POST with SSE streaming, permission-scoped hybrid retrieval with reranking, citation assembly, and the chat screen with inline citation chips and the sources panel. Done when I ask a question about an uploaded document and every factual sentence has a working citation that opens the right page.

M4 — Permissions hardening

Build M4: groups, matter ACLs (view/edit/manage), the permitted-set filter applied before retrieval, and the full positive/negative test suite for every access path. Include tests that assert nothing leaks through counts, error codes or timing. Done when user A cannot reach matter B's content by any route.

M5 — Audit + Admin

Build M5: synchronous append-only audit on every path (prompt, retrieval, model call, tool call, export), admin pages for users and groups, and the audit viewer with actor/action/resource/date filters. Done when I can trace one question from click to audit row and back.

M6 — Workflows

Build M6: the shared run state machine (steps, retries, checkpoints, resumable), workflow definitions as JSON, the run executor, and the Workflows library + detail screens. Done when a 4-step workflow runs end to end, survives a worker restart mid-run, and shows its step history.

M7 — Review tables

Build M7: column definitions, per-cell extraction over a document set with citations per cell, cell status (resolved/disputed/indeterminate), inline editing, and CSV/XLSX export. Done when a 20-document set produces a populated table where every cell cites its source.

M8 — Drafting + editor

Build M8: document model (blocks with styles), generation, tracked changes, versions, selection-level rewrite, .docx export, and the split view screen. Done when I can generate a memo, ask for a clause rewrite, and see it as an accepted/rejected tracked change with a version bump.

M9 — Agents

Build M9: agent config with versions, builder screen, triggers (manual/schedule/event), runs on the shared runner, approval queue for write actions, run traces, and run-as-user enforcement. Done when a scheduled agent runs, pauses at a write, and waits for my approval.

M10 — Tools + evals

Build M10: tool runtime with MCP client, per-user OAuth, per-tool scopes and confirmation gates; plus the evals harness (golden sets, citation accuracy, refusal correctness) wired into CI as blocking checks. Done when a published agent must pass its eval set before it can be shared with a group.

Start with M1 — and before each milestone, give me a short plan and wait for my go-ahead.





UI parity brief

design/reference/ contains 17 hand-built HTML screens that define this product's UI. They are the visual source of truth — not inspiration, not a starting point to improve on. Port them.

Absolute rules

Do not redesign, restyle, or "improve" anything. If the reference has a 1px border, use 1px. If it has no shadow, add none.
Copy values literally from the reference CSS: colours, font sizes (13.5px, 11.5px, 26.5px), line heights, paddings, gaps, radii (6/8/10/12), border colours. Do not round them to a Tailwind scale unless the value matches exactly.
No new colours. The palette is #100F0C #524F49 #706D66 #ADABA5 #ECEBE9 #F6F5F4 #FAFAF9 plus #4E7D68 green, #A5762A amber, #B23B3B red, #2B5FA8 blue. Anything else is a bug.
Inter only. Weights 400/500/600. No other font.
When in doubt about a measurement, open the reference file and read the CSS. Never estimate.
Process

Extract design/tokens.css from the reference files (they share one token set) and wire it into Tailwind as CSS variables.
Build the primitives in packages/ui from the reference markup: sidebar shell, page header, card, table, pill/badge, button (dark/ghost), input, search field, segmented control, avatar stack, empty state, toggle. Each one must be visually identical to its appearance in the references.
Build screens one at a time, in this order: Assistant, Chat, Vault, Matter detail, Workflows, Workflow detail, Agents, Agent builder, Agent overview, Review table, History, Library, Guidance, Connectors, Admin, Draft split view, Word add-in.
For each screen: take a screenshot of the reference at 1440px, screenshot your build at 1440px, compare side by side, and fix every difference before moving on. Report the diff to me, not just "done".
Check 1440, 1024 and 390px. The reference files already define the responsive behaviour — copy those breakpoints (900px hides the sidebar, 1150px drops right rails, grids go 4→2→1).
Definition of done for a screen

Visually indistinguishable from the reference at 1440px
Real data from the API, not hardcoded — the reference copy is placeholder text
All interactive states present: hover, active, focus, empty, loading, error
Keyboard accessible; the reference is mouse-only, that is the one place you improve on it
No inline styles, no magic hex values, no duplicated CSS
Start by building the token file and the primitives, show me those, and wait for my approval before building any screens.


 four things the prompt above doesn't cover.

1. The data, not the copy. The reference files use placeholder text ("Delta Supply", "Michael Turner", "1,284 runs"). Tell the agent those are fixtures, not requirements — real screens pull from the API, and it should keep the same shape of content (a two-line description, a meta line, an avatar stack) so the layout still holds.

2. What's missing from the references. They're static: no loading, no empty, no error states, no focus rings, no disabled styles, no long-text overflow, no 200-item lists. Say explicitly: "where the reference has no state, design one that uses the same tokens and show it to me before implementing." Otherwise it invents a spinner in the wrong colour.

3. Behaviour they can't infer. The files are pictures of a UI, not a spec. Give it the rules: streaming answers render token-by-token with citations appearing as they resolve; the composer clears on ⌘↵; clicking a citation opens the source at that page; the version bar means "this document, this revision". One page of interaction notes saves a week of guessing.

4. Your taste on the ambiguous bits. The references show 4-up grids in one place and 3-up in another (workflows vs agents) — that was a deliberate choice, tell it why, or it will normalise them. Same for the two accent greens.

One more: ask it to keep a design/PARITY.md log — screen, reference file, diff found, fixed or deferred. It becomes your review checklist and stops parity drift six weeks in.