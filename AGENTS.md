# AGENTS.md — Harvey (legal AI platform)

This file is the single source of truth for any agent working on this repo. It consolidates the product brief, architecture decisions, tech stack, folder structure, and UI parity rules. Read it in full before writing code.

---

## 1. Product brief (`resourses/build-brief.md`)

### What we are building
A workspace for a law firm where lawyers and legal teams use AI over their own documents and matters. Three things it must do well:

1. **Answer questions about the firm's documents, with citations.** Grounded in the matter's own files, every factual sentence traceable to a document and page.
2. **Produce work product.** Draft documents, build review tables across document sets, run repeatable multi-step workflows.
3. **Delegate.** Agents that run on a schedule or a trigger, with a human approval gate before anything is written, sent or deleted.

Users: associates and partners, knowledge/innovation teams, IT and general counsel. Every user is a professional whose time is expensive and whose tolerance for a confident wrong answer is zero.

### What it must never do
- Never show a user a document, matter, or snippet they are not permitted to see — not in results, not in counts, not in error messages, not in timing.
- Never present an unsupported claim as fact. If retrieval finds nothing inside the caller's permission scope, the product says so.
- Never take an irreversible action (write, send, delete, export) without an explicit human confirmation.
- Never train on customer data or send it anywhere it wasn't contracted to go.

### v1 scope (build this)
- Auth: SSO (SAML/OIDC) + SCIM group sync
- Workspace + matters + groups + roles
- Document vault: upload, ingestion, versioning, delete, retention
- Assistant: threads, streaming answers, inline citations, source panel
- Retrieval with permission-scoped hybrid search and reranking
- Model gateway with one provider, routing stub, token accounting
- Admin: users, groups, matters, connector enablement, audit log viewer
- Audit log written from day one

### Explicit non-goals for now
- Mobile apps
- Billing/subscriptions
- Public marketing site
- Fine-tuning or training any model
- Native iManage/NetDocuments write-back (read-only sync in v1.5)

### Non-negotiable architecture rules (enforce from first commit)
1. **Permissions resolve before retrieval.** Compute the permitted document set for the caller first, then search inside it. Never search broadly and filter afterwards.
2. **Every answer is grounded.** A response that makes a factual claim about a document must carry a citation pointing at document + version + page. Include an automated citation check in CI.
3. **Audit is append-only and synchronous.** Every prompt, retrieved document id, model call, tool call, output and export is recorded with a trace id. Losing audit events is a P1 incident.
4. **Everything runs as the invoking user.** No shared service identity for data access. An agent inherits the permissions of whoever triggered it.
5. **Indexes are disposable.** Postgres is the source of truth; the vector and search indexes can be dropped and rebuilt from Postgres + object store at any time.
6. **Workspace scoping is structural.** Every row carries `workspace_id`; every document row carries `matter_id` and its ACL. Use Postgres row-level security as a second line of defence, never as the only line.
7. **Fail closed.** If the permission service is unavailable, return no results.

### Request path (every feature follows it)
1. Authenticate — session → workspace + region pinned for the request.
2. Scope — permissions service returns the permitted matter/document set.
3. Retrieve — hybrid search inside that set, rerank, keep page anchors.
4. Reason — model gateway assembles the prompt with citations, streams tokens back.
5. Act — tool calls run as the user; writes/sends/deletes pause for confirmation.
6. Record — answer, citations, tool calls and exports appended to audit.

### Data model (core tables)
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

### API surface (v1)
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

### UI design tokens (from build-brief §7, copied verbatim)
| Token | Value |
|-------|-------|
| `--ink` | `#100F0C` |
| `--ink2` | `#524F49` |
| `--meta` | `#706D66` |
| `--faint` | `#ADABA5` |
| `--line` | `#ECEBE9` |
| `--fill` | `#F6F5F4` |
| `--card` | `#FAFAF9` |
| `--green` | `#4E7D68` |
| `--amber` | `#A5762A` |
| `--red` | `#B23B3B` |

Type: Inter (400/500/600), base 13.5px, line-height 1.4–1.5; page titles 26.5px/600, section heads 12.5px/600, meta 11.5px.
Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40.
Radii: 6 (buttons), 8 (inputs), 10 (cards), 12 (panels).
Borders: always 1px `--line`. **No drop shadows on cards.** One shadow only for floating popovers.
Layout: 224px fixed sidebar, content max-width 1220, 32px gutters. Tables: 46px rows, 38px header, hairline row dividers, no zebra striping.
Empty states: one line of text plus one action. Never an illustration.
Motion: 120ms ease on hover/active only. No entrance animations, no spinners longer than 200ms without a progress label.

### How to work with me (brief §10)
- One milestone at a time. Propose the plan for the milestone, wait for approval, then build.
- Small PRs. One concern each; describe what changed and what you tested.
- Ask before inventing. If a requirement is ambiguous, ask one question rather than guessing and building the wrong thing.
- No silent scope. If you think something should be added, propose it; do not add it.
- Report honestly. If a test fails or a feature is half-done, say so plainly. Do not claim something works without running it.
- Show, don't summarise. When you finish a UI screen, tell me the route to open and what to look at.

### Definition of done (every feature)
- Works end to end in the real UI, not just in tests
- Permissions tested positively and negatively
- Audit event written
- Empty, loading and error states designed
- Responsive at 1440, 1024 and 390px
- No console errors; no unhandled promise rejections
- One paragraph in the PR explaining the trade-off you made

### Milestones
**M1 — Skeleton:** Auth against a stub IdP, workspace + user + matter tables, sidebar shell, one page per nav item with empty states. Done when: I can log in, see the shell, and create a matter.
**M2 — Vault:** Upload → ingest → extract → chunk → index, with a progress state. Document list and detail. Done when: I upload a 30-page PDF and see it chunked with page numbers in the DB.
**M3 — Assistant:** Thread, streaming answer, retrieval, citations, source panel. Done when: I ask a question about my uploaded document and every claim has a working citation.
**M4 — Permissions hardening:** Groups, matter ACLs, the permitted-set filter in retrieval, and the full test suite. Done when: the negative tests pass — user A cannot see matter B's content by any route, including counts and errors.
**M5 — Audit + Admin:** Audit written on every path, admin user/group pages, audit viewer with filters. Done when: I can trace one question from click to audit row and back.
Then v1.5 and v2 as scoped in §2.

---

## 2. Folder structure (`resourses/folder-structure.md`)

Top level (`legal-ai/`):
```
legal-ai/
├── apps/                  # deployable applications
├── packages/              # shared libraries, one per domain module
├── infra/                 # terraform, docker, deploy config
├── evals/                 # golden sets and eval runners (CI-blocking)
├── docs/                  # ADRs, runbooks, API reference
├── scripts/               # one-off and dev utilities
├── .github/workflows/     # CI: lint, test, eval, deploy
├── turbo.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── README.md
```

**Hard boundary rule:** `apps/*` may import from `packages/*`. `packages/*` may never import from `apps/*`. A package may only import another package's public entrypoint (`src/index.ts`), never its internals.

### apps/web — Next.js 15 App Router
```
apps/web/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── callback/route.ts
│   ├── (app)/
│   │   ├── layout.tsx        # sidebar shell, auth guard
│   │   ├── assistant/page.tsx
│   │   ├── threads/
│   │   │   ├── page.tsx              # history list
│   │   │   └── [threadId]/page.tsx   # chat
│   │   ├── vault/
│   │   │   ├── page.tsx
│   │   │   └── matters/[matterId]/page.tsx
│   │   ├── workflows/
│   │   │   ├── page.tsx
│   │   │   └── [workflowId]/page.tsx
│   │   ├── agents/
│   │   │   ├── page.tsx
│   │   │   ├── new/page.tsx
│   │   │   └── [agentId]/
│   │   │       ├── page.tsx          # overview
│   │   │       └── edit/page.tsx     # builder
│   │   ├── tables/[tableId]/page.tsx # review table
│   │   ├── library/page.tsx
│   │   ├── guidance/page.tsx
│   │   └── admin/
│   │       ├── users/page.tsx
│   │       ├── groups/page.tsx
│   │       ├── connectors/page.tsx
│   │       └── audit/page.tsx
│   └── api/                  # only BFF routes (session, upload proxy)
├── components/
│   ├── shell/                # sidebar, page header, nav
│   ├── chat/                 # thread, message, composer, citation chip
│   ├── vault/                # document table, uploader, matter card
│   ├── editor/               # document model renderer, tracked changes
│   ├── tables/               # review table grid
│   ├── agents/               # card, builder form, run trace
│   └── common/               # button, input, pill, empty state, table
├── lib/
│   ├── api-client.ts         # typed client generated from OpenAPI
│   ├── sse.ts                # streaming reader
│   └── permissions.ts        # UI-level "can I see this" helpers
├── styles/
│   ├── tokens.css            # design tokens from the brief §7
│   └── globals.css
└── tests/                    # playwright e2e
```

### apps/api — Fastify
```
apps/api/
├── src/
│   ├── server.ts
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── matters.routes.ts
│   │   ├── documents.routes.ts
│   │   ├── threads.routes.ts
│   │   ├── workflows.routes.ts
│   │   ├── agents.routes.ts
│   │   ├── tables.routes.ts
│   │   └── admin.routes.ts
│   ├── middleware/
│   │   ├── session.ts        # resolve user + workspace + region
│   │   ├── policy.ts         # coarse entitlement gate
│   │   ├── trace.ts          # trace id on every request
│   │   └── rate-limit.ts
│   └── openapi.ts
└── tests/
```

### apps/worker — same image, different entrypoint
```
apps/worker/
├── src/
│   ├── main.ts
│   ├── handlers/
│   │   ├── ingest-document.ts
│   │   ├── embed-chunks.ts
│   │   ├── run-workflow.ts
│   │   ├── run-agent.ts
│   │   ├── execute-tool.ts
│   │   └── export-table.ts
│   └── queues.ts
└── tests/
```

### packages/ — one per domain module
Each package has this shape:
```
packages/<name>/
├── src/
│   ├── index.ts          # the ONLY public surface
│   ├── <domain>/         # implementation, split by concern
│   ├── types.ts
│   └── errors.ts
├── tests/
├── package.json
└── tsconfig.json
```

Packages: db, permissions, retrieval, models, tools, runner, audit, jobs, storage, identity, ingestion, drafting, shared, ui, testing.

### Conventions
- **Naming** — folders `kebab-case`; files `kebab-case.ts`; React components `PascalCase.tsx`; DB tables `snake_case` plural; types `PascalCase`; events `domain.verb` (`document.ingested`).
- **Boundaries** — a package exposes one `index.ts`. If you need something from another package's internals, that's a signal the API is wrong — fix the API, don't reach in.
- **Migrations** — numbered, reversible, never edited after merge. One migration per PR.
- **Tests** — colocated in `tests/` per package. Permissions, retrieval and audit require tests on every PR; UI tests are per milestone.
- **Env** — one `.env.example` per app; no secrets in the repo; config parsed and validated at boot in `packages/shared/config.ts`.
- **Dead code** — delete it. No `_old`, `_v2`, or commented-out blocks.

### Actual layout (verified 2026-11-19)
The tree above is the target, not the current state. Deviations found in the repo:
- Code lives at the repo root, **not** in a `legal-ai/` subfolder. No root `package.json`, `README.md`, `.env.example`, `evals/`, `scripts/` or `.github/workflows/`. Not a git repo.
- `apps/admin` is a **separate owner-console app** (port 3002, own `owner_session` cookie), built from `resourses/platform-owner-console.md`. Phase 1 UI is done; see `docs/design/OWNER-CONSOLE.md`. It is not the firm's Command Center (`apps/web/app/(app)/admin`).
- `packages/ui` also exports `src/globals.css` and `src/design/tokens.css`; it has more primitives than the M1 list (card, dialog, error state, skeleton, spinner, toggle, segmented control, avatar stack).
- `apps/web` has extra routes (admin/*, drafts/*, connectors/*, documents/*, tables/new, threads/new) and four BFF routes under `app/api/`; there is no generated API client or `lib/sse.ts`.
- `apps/api` has only `auth.routes.ts` and `matters.routes.ts`; `openapi.ts` and `rate-limit.ts` are unused placeholders. `apps/worker` is an entrypoint stub with no handlers.
- Only `0001_initial.sql` exists; it is not accompanied by a Drizzle migration journal/config.

---

## 3. Tech stack (`resourses/tech-stack.md`)

| Layer | Choice | Why |
|-------|--------|-----|
| Language | TypeScript everywhere | One language across web, API, worker, add-ins |
| Runtime | Node 22 LTS | Native fetch, stable ESM, good streaming primitives |
| Package manager | pnpm workspaces + Turborepo | Fast, strict, cached task graph |
| Web | Next.js 15 (App Router) | Server components for the shell, streaming for chat |
| UI | Tailwind + Radix primitives + own design tokens | Tokens from the brief; Radix for a11y without restyling |
| API | Fastify | Fast, schema-first, first-class SSE and plugin isolation |
| Validation | Zod | One schema for request, response and env config |
| DB | Postgres 16 | RLS, JSONB, full-text search, proven |
| ORM | Drizzle | Typed SQL, migrations you can read, no runtime magic |
| Vector | pgvector | Keeps vectors next to permissions — no second system to keep in sync |
| Keyword | Postgres `tsvector` | Same database, same transaction, same permissions |
| Queue | BullMQ on Redis | Retries, delays, dead-letter, idempotency keys |
| Object store | S3-compatible (AWS S3 / R2 / MinIO) | Signed URLs, cheap, portable |
| Models | Provider-agnostic gateway; Claude + GPT class models | Never hardcode one vendor |
| Embeddings | One hosted embedding model, pinned version | Changing embedders = full re-index |
| Auth | WorkOS or Auth0 for SSO/SCIM; own session layer | Don't build SAML yourself |
| Streaming | SSE | Simpler than WebSockets, survives proxies |
| Observability | OpenTelemetry → Grafana/Langfuse | Trace one request from click to audit row |
| Testing | Vitest + Playwright | Unit fast, e2e on the milestone screens |
| CI | GitHub Actions | Lint, test, eval gate, deploy |
| Deploy | Containers on ECS/Fly/Cloud Run + managed Postgres | No Kubernetes until you must |
| IaC | Terraform | Boring, reviewable |

**Frontend specifics:**
- Server components for the sidebar shell and any list that needs permissions resolved server-side.
- Client components only where interaction demands it: composer, streaming thread, editor, review-table grid.
- TanStack Query for server state, `useState`/`useReducer` for local. No global store in v1.
- SSE reader yields typed events (`token | citation | step | done | error`). Same reader in chat, workflows and agent traces.
- Editor: TipTap (ProseMirror) — v1.5+, not M1.
- Tailwind with a token layer: define the brief's tokens as CSS variables, expose them to Tailwind. No ad-hoc hex values in components — if a colour isn't a token, it's a bug.

**Backend specifics:**
- Fastify, one deployable. Route plugins per domain.
- Schema-first: Zod schemas generate the OpenAPI spec; the web client is generated from it.
- Background work is the same image with a different entrypoint (`apps/worker`). Handlers are idempotent by job key.

**Data specifics:**
- Postgres 16 as the single source of truth. Everything else is derived and rebuildable.
- pgvector with HNSW; keyword search via `tsvector` in the same table.
- RLS as a second line. The permissions package is the first line.
- Drizzle-generated SQL, reviewed by hand, reversible, one per PR.

**Auth specifics:**
- httpOnly cookie, short-lived access token + refresh, workspace id and region embedded. No JWTs in localStorage.

**Deliberately not using:** Separate vector DB, GraphQL, Microservices, Kubernetes, Redux, LangChain-style orchestration, Fine-tuning, A second language (Python).

### Planned vs actually installed (verified 2026-11-19)
- Installed and in use: TypeScript, Node/tsx, pnpm workspaces, Turborepo config, Next.js 15, React 19, Tailwind 3.4, Fastify 4, Zod, Drizzle 0.33 + `pg`, pgvector in the migration, pino, BullMQ/ioredis (worker, idle).
- **Not installed**: Radix primitives, TanStack Query, Playwright, OpenTelemetry, `@fastify/swagger`, `@fastify/swagger-ui`. The UI primitives are hand-rolled; server state is fixtures/local state; the API client is hand-written, not OpenAPI-generated.
- `@tailwindcss/postcss` v4 is installed alongside `tailwindcss` v3.4, but `postcss.config.js` uses the v3 plugin. No SSE reader, model gateway, retrieval or embedding code exists yet.

---

## 4. UI parity rules (from UI parity brief)

### Source of truth
The files in `resourses/` (19 hand-built HTML files: references for 15 of the 17 build-order screens — Admin and Draft split view have no reference — plus two chat variants and two architecture diagrams; see §6) are the visual source of truth — not inspiration, not a starting point to improve on. Port them.

### Absolute rules
1. **Do not redesign, restyle, or "improve" anything.** If the reference has a 1px border, use 1px. If it has no shadow, add none.
2. **Copy values literally from the reference CSS:** colours, font sizes (13.5px, 11.5px, 26.5px), line heights, paddings, gaps, radii (6/8/10/12), border colours. Do not round them to a Tailwind scale unless the value matches exactly.
3. **No new colours.** The palette is `#100F0C #524F49 #706D66 #ADABA5 #ECEBE9 #F6F5F4 #FAFAF9` plus `#4E7D68` green, `#A5762A` amber, `#B23B3B` red, `#2B5FA8` blue. Anything else is a bug.
4. **Inter only.** Weights 400/500/600. No other font.
5. **When in doubt about a measurement, open the reference file and read the CSS. Never estimate.**

### Data vs copy
The reference files use placeholder text ("Delta Supply", "Michael Turner", "1,284 runs"). These are **fixtures, not requirements**. Real screens pull from the API. Keep the same shape of content (a two-line description, a meta line, an avatar stack) so the layout still holds.

### Missing states
The references are static: no loading, no empty, no error states, no focus rings, no disabled styles, no long-text overflow, no 200-item lists. Where the reference has no state, **design one that uses the same tokens and show it to me before implementing.** Otherwise it invents a spinner in the wrong colour.

### Behaviour rules (references can't infer these)
- **Streaming answers:** render token-by-token; citations appear as they resolve (SSE `token | citation | done | error` events).
- **Composer:** clears on ⌘↵.
- **Citation click:** opens the source document at that page.
- **Version bar:** means "this document, this revision" — not a generic progress indicator.
- Hover, active, focus, empty, loading, error states on every interactive element.

### Taste on ambiguous bits — deliberate choices
- **Grid columns:** workflows show 4-up, agents show 3-up. This is deliberate. Do not normalise them to a single column count. Match each reference exactly.
- **Two accent greens:** keep them distinct (`#4E7D68` success/resolved; any other green used in references). Do not merge into one.

### Screen build order
1. Assistant
2. Chat
3. Vault
4. Matter detail
5. Workflows
6. Workflow detail
7. Agents
8. Agent builder
9. Agent overview
10. Review table
11. History
12. Library
13. Guidance
14. Connectors
15. Admin
16. Draft split view
17. Word add-in

### Per-screen process
For each screen:
1. Take a screenshot of the reference at 1440px.
2. Screenshot your build at 1440px.
3. Compare side by side and fix every difference before moving on.
4. Report the diff to me, not just "done".
5. Check 1440, 1024 and 390px. The reference files already define the responsive behaviour — copy those breakpoints (900px hides the sidebar, 1150px drops right rails, grids go 4→2→1).

### Definition of done for a screen
- Visually indistinguishable from the reference at 1440px
- Real data from the API, not hardcoded — the reference copy is placeholder text
- All interactive states present: hover, active, focus, empty, loading, error
- Keyboard accessible; the reference is mouse-only, that is the one place you improve on it
- No inline styles, no magic hex values, no duplicated CSS

### Start here (historical — done)
The token file (`packages/ui/src/design/tokens.css`) and primitives were built first and all screens ported; `docs/design/PARITY.md` records the per-screen diffs. For work still outstanding on this checklist see §7.

### PARITY.md log
Keep `docs/design/PARITY.md` as a review checklist:
| Screen | Reference file | Diff found | Fixed / Deferred |

Every screen gets an entry before moving to the next. This stops parity drift.

---

## 5. M1 plan (the build that was executed; see §7 for actual status)

### Repo scaffolding
- `legal-ai/` root with `turbo.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`
- `apps/web` (Next.js 15 App Router, Tailwind with `tokens.css` from brief §7)
- `apps/api` (Fastify)
- `apps/worker` (stub entrypoint for M1)
- `infra/docker/docker-compose.dev.yml` (Postgres + Redis + MinIO for dev)
- `packages/shared` (config, logger, Result type, errors)
- `packages/ui` (design tokens + primitives: button, input, pill, empty state, table, sidebar shell)
- `packages/db` (Drizzle schema: workspace, user, group, matter, matter_acl; migrations numbered + reversible; client.ts; rls.ts)
- `packages/permissions` (can.ts, filter.ts, cache.ts — the most important package)
- `packages/audit` (write.ts synchronous append-only, events.ts)
- `packages/identity` (stub session layer for M1 — real WorkOS/Auth0 later)

### Build order
1. Repo scaffolding + Docker Compose (Postgres, Redis, MinIO)
2. `packages/db` schema + migration 0001 (workspace, user, group, matter, matter_acl; soft deletes, workspace_id on every row, RLS policies)
3. `packages/shared` + `packages/ui` tokens/primitives
4. `packages/identity` stub (`/auth/session`, `/me`; httpOnly cookie session)
5. `packages/permissions` (can/filter) + `packages/audit` (write)
6. `apps/api` routes: auth, matters (GET/POST/GET/PATCH), with Zod validation, trace middleware, idempotency keys, error shape `{ error: { code, message, trace_id } }`
7. `apps/web` shell: sidebar (identical to HTML), auth guard layout, one page per nav item with empty states (text + action, no illustrations)
8. Matter create flow end-to-end: log in → shell → create matter → see it in list
9. Tests: Vitest unit tests on permissions (positive + negative), CI gate

### M1 acceptance criteria ("done when")
- Log in against stub IdP, see the shell, create a matter
- Every matter write carries trace ID + audit row
- Negative permission tests pass (user A cannot see matter B by any route)
- Responsive at 1440/1024/390px; no console errors

---

## 6. Reference files location
All reference HTML files live in `/Users/abhishek/Desktop/Harvey/resourses/` (note: directory is spelled "resourses", not "resources"):
- `harvey-assistant.html`, `chat.html`, `chat-generating.html`, `chat-artifact.html`
- `vault.html`, `matter.html`, `review-table.html`, `workflows.html`
- `workflow-detail.html`, `agent-builder.html`, `agent-overview.html`, `agents.html`
- `history.html`, `library.html`, `guidance.html`, `connectors.html`
- `word-addin.html`, `architecture.html`, `architecture-deep.html`
- `build-brief.md`, `folder-structure.md`, `tech-stack.md`

---

## 7. Current status (updated 2026-11-20)

**M1 has been built in code, but it is not yet "done" against the acceptance criteria in §1/§5.** The UI parity work went further than M1: `docs/design/PARITY.md` records all 17 build-order screens as Fixed/Created. This section is the source of truth for what actually works; §5 is the historical plan.

### What exists
- Root-level workspace (not `legal-ai/`): `apps/{web,api,worker,admin}`, `packages/{shared,ui,db,permissions,audit,identity}`, `infra/docker/docker-compose.dev.yml` (Postgres 16 + pgvector, Redis 7, MinIO), `turbo.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `pnpm-lock.yaml`.
- `packages/db`: Drizzle schema for all 12 core tables from §1, `migrations/0001_initial.sql` (pgvector extension, soft deletes, `created_at/updated_at`, RLS enabled on every table with a bootstrap `workspace_isolation` policy keyed on `app.current_workspace_id`), `client.ts`, `rls.ts`.
- `packages/ui`: reference-extracted tokens plus button, input, pill, card, dialog, empty/error states, skeleton, spinner, table, toggle, segmented control, avatar stack, sidebar and page header.
- `packages/shared` (config/errors/logger/Result), `packages/permissions` (`can`/`filter`/cache), `packages/audit` (`write` + action constants), `packages/identity` (in-memory stub session store).
- `apps/api`: Fastify server with trace → session → policy middleware; `POST /auth/session`, `GET /auth/me`, `GET/POST /matters`, `GET/PATCH /matters/:id`; httpOnly session cookie compatible with the BFF.
- `apps/web`: Next.js 15 App Router shell (sidebar, workspace switcher, search, help/tips, matter-create dialog), all 17 build-order screens plus creation/detail variants and four admin pages, and four BFF routes (`/api/auth/session`, `/api/me`, `/api/matters`, `/api/documents`). Fixture-driven state previews are documented in `docs/design/assistant-states.html` and reachable via `/assistant?state=loading|empty|submitting|error|no-sources`.
- `apps/worker`: entrypoint stub only — no handlers. `docs/design/PARITY.md` + `assistant-states.html` are the product design docs.
- `apps/admin` (owner console, `resourses/platform-owner-console.md`): all 12 §3 screens plus the three §2.8 product-ops screens (workflow/prompt library, release gating, content review) built UI-first as a separate Next.js app on port 3002 with its own `owner_session` cookie and stub hardware-key MFA sign-in. Fixture data only, no customer content anywhere, no real persistence or approvals. Details and verification in `docs/design/OWNER-CONSOLE.md`.

### What is not actually implemented
- **No real data access.** API routes never call `createDbClient()`; `db: undefined as any` is passed to `can()` and `audit()`. Success branches contain fixture responses (`{ matters: [] }`, hardcoded "Delta Supply"), but they are unreachable today because `can()` denies when `db` is missing.
- **Permissions are a stub in both directions.** `filter()` returns `[]` when `db` is falsy — and every API route passes `db: undefined as any` — so protected GET/PATCH routes return 403 in practice; when a real db *is* supplied it returns every requested id unchanged (allow-all). No matter/group ACL query, no permitted-set filtering, no negative tests.
- **Audit is log-only.** `write()` emits a pino line; no `audit_event` row is inserted, so a trace id cannot be followed to an audit row.
- **Session gate is ineffective.** `/auth/session` mints a UUID cookie but never calls `StubIdentity.createSession()`, so `sessionMiddleware` never sets `request.session`. The policy hook is not blocking requests in practice (a live `POST /matters` with a cookie returned 201); route handlers only check cookie *presence*.
- **All screens use hardcoded fixtures** (matters, documents, threads, workflows, agents, admin lists). No SSE streaming, retrieval, citations, model gateway, ingestion, chunking, or worker jobs.
- **No tests or CI.** `vitest` scripts are declared in every package but there are zero test files; no Playwright, no `.github/workflows/`, no eval gate, no citation check.
- **`packages/db` does not typecheck as written.** `src/client.ts` imports `drizzle-orm/pg-client` (absent in installed drizzle-orm 0.33) and `./schema` (no barrel file exists); `schema/agent.ts` uses `boolean()` without importing it, and unused imports in `workspace.ts`/`identity.ts`/`document.ts` violate `noUnusedLocals`. No Drizzle config/journal. Undeclared imports also exist in `packages/shared` (`pino`) and `apps/api/src/openapi.ts` (Swagger packages).
- **Repo hygiene gaps.** No root `package.json`/`README.md`/`.env.example`; API has no dotenv loader, so `pnpm --filter @harvey/api dev` fails with a ZodError unless env vars are exported. Not a git repo.
- **Parity debts.** Several screens use inline `style={{...}}` and raw hex values (e.g. `border-[#E3E2DF]`, `bg-[#F7F6F4]`) despite the "no inline styles / no magic hex" rule. `--blue` is `#3B7EA1` in `tokens.css` but §4 lists `#2B5FA8` — resolve before claiming palette parity.

### Verification performed
- API: with env exported, boots and logs `harvey api listening`; without env, exits with a ZodError for `DATABASE_URL`/`REDIS_URL`/`NEXTAUTH_SECRET`.
- Live API smoke test (2026-11-20): login → list → create → list works end to end; new users see an empty list and get 404 (not 403) on another user's matter; audit rows are written in the same transaction as creation; 23 tests pass (permissions 14, audit 2, API 7); web vault shows real matters with loading/empty/error states; no console errors.
- Web: `npx tsc --noEmit` passes with no errors. `.next/` contains dev-mode artifacts for a subset of routes only; `dist/` contains only a tsbuildinfo cache — no production build output.
- `git status` fails (not a git repository); no test files or CI configs found.

### Completed in this pass (M1 backend + tests)
1. API wired to Postgres via dotenv loader, `createDbClient`, and `buildApp()` (injectable for tests); matter creation is transactional with ACL + audit.
2. `permissions.filter()` now resolves the permitted matter/document set from `matter_acl` (direct user + group membership) inside the workspace; `can()` checks a single resource; both fail closed; cross-workspace access is denied.
3. `audit.write()` inserts an append-only `audit_event` row with the trace id; a missing db throws instead of dropping the event.
4. Session middleware resolves the in-memory session; the policy gate blocks protected routes without a session; matter writes require a real permission check.
5. Root `package.json`, `.env.example`, `README.md`, `.gitignore` and `.github/workflows/ci.yml` added; `packages/testing` added; 23 tests; `pnpm typecheck` green across all workspaces.
6. Web: BFF `GET /api/matters`, `useMatters` hook, vault lists real matters with loading/empty/error states, sidebar matter list is data-driven, auth guard, BFF session returns JSON.

### Remaining gaps (M2 and beyond)
- Documents: upload, ingestion, extraction, chunking, indexing.
- Assistant: threads, streaming, retrieval, citations, source panel.
- Admin screens not backed by the API; owner console is fixture-only.
- Most screens still render fixture data (recent documents, workflows, agents, etc.).
- Lint is not wired (no ESLint config yet); no Playwright; no eval gate.
- Sessions are in-memory (reset on API restart); real SSO/SCIM still pending.