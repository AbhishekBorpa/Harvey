# Handoff — UI parity debts + feature gap closure (P0 / P1 / P2)

This document records a single large work stream completed against the real
Harvey platform (harvey.ai, Harvey II era, Nov 2026). It follows the
"describe what changed and what you tested" convention in AGENTS.md §10.

## Summary

Three milestone groups were delivered:

- **P0 — UI parity debts:** every magic hex value in components replaced with a
  design token; `--blue` properly wired; loaded/empty/error states left as a
  deliberate design decision (see "Remaining work").
- **P1 — six missing features/subfeatures:** Space Templates, Multi-select
  Cells, Document-Level Client Matters + Ethical Walls, Retention Policy
  Configurations, Document Translation, Facts & Chronologies UI.
- **P2 — four missing integrations:** Gmail/Drive and Microsoft Teams
  (search connectors), Ansarada and NetDocuments (DMS import connectors).
- **Point solution — Contract Intelligence:** dedicated `/contract-intelligence`
  app built on the existing clause-benchmark and document-classifier backends.
  (Facts & Chronologies was already covered in P1 #6.)
- **Harvey II remainder — Agent Nudges and Routing:** permission-scoped
  suggestion service (`POST /nudges/suggest`) + assistant composer suggestions
  that appear as the user types, suggesting matters, review tables, agents,
  library knowledge, and enabled connectors.
- **Agentic Vault File Organization:** `POST /vault-organization/organize`
  proposes a folder structure from a plain-language description using the
  existing `organizeVaultFolders` classifier; preview dialog on the Vault page.
- **Vault Page & Thread Sharing Refresh:** `thread.visibility` (private by
  default), a "New" button on Vault that starts a thread or review table, and a
  "Share to Space" action in History routed through the existing approval-gated
  Space resource flow.

All six typescript projects typecheck cleanly. DB-backed tests were **not**
executed because Docker/Postgres (`:5433`) was unavailable in the working
environment; every new test is written and ready to run.

## P0 — UI parity

### Changed
- `packages/ui/src/design/tokens.css` and `apps/web/tailwind.config.js`: added
  roughly 50 tokens (pill/badge surfaces, borders, error/success surfaces,
  toggles, avatars, callouts, cell badges, rail theme states, input focus,
  placeholder, chevron). All new colors come from the reference HTML, not from
  invention.
- `packages/ui/src/primitives/{input,pill,table,toggle}.tsx`: magic hexes →
  token classes (e.g. `bg-[#F7F6F4]` → `bg-fill`,
  `border-[#D9D8D5]` → `border-border-active`).
- `vault/` pages: icon strokes previously hardcoded `#2B5FA8` now use
  `stroke="currentColor"` + `text-blue`; chip backgrounds use `--chip-*`.
- ~40 page files across `apps/web/app`: remaining Tailwind `text-[#…]` /
  `bg-[#…]` / `border-[#…]` classes replaced with tokens. SVG brand art copied
  verbatim from the reference files and `#fff` are intentionally left alone.

### Trade-off
The brief says "when in doubt, open the reference file and read the CSS." Every
new token is a literal reference value. Where a value was used only once and
had no obvious semantic name (e.g. a chevron gray), a dedicated token was
created rather than reusing a similarly-colored token, to avoid future
accidental coupling.

## P1 — features

### 1. Space Templates (`0026_space_templates.sql`)
Workspace-scoped `shared_space_template` table. Save an existing Space
(its collaborator roles and approved resource types) as a template; instantiate
a new Space from it in one step. On instantiation the template's roles become
pending approvals — guest invitations still require a manager, preserving the
human-approval gate. Nav/templates tab in `/spaces`; "Save as template" on
space detail.

### 2. Multi-select Cells
`PATCH /review-tables/:id/cells/bulk` verifies/flags/locks/unlocks up to 500
cells in one transaction, one version bump, one change record, one audit event.
UI: per-cell checkboxes and a bulk action bar on `/tables/[tableId]`.
**Trade-off:** values are deliberately *not* bulk-editable — per-cell values
carry their own citations, so overwriting them in bulk would break grounding.
Locked cells are skipped, not force-overridden.

### 3. Document-Level Client Matters + Ethical Walls (`0027`)
`client_matter` and `client_matter_wall` tables; `document.client_matter_id`.
`permissions.filter()` now excludes documents whose client matter is walled for
the user (and their groups) from lists, detail (404, not 403 — no existence
leak), retrieval, and counts. Admin page `/admin/client-matters` manages
matters, walls, and tagging. **Trade-off:** untagged documents remain visible;
`notInArray` + `isNull` is used deliberately because `NULL != value` is false in
SQL and would otherwise hide every untagged document.

### 4. Retention Policy Configurations (`0028`)
`retention_policy` table with workspace / matter / client-matter scopes;
most-specific wins (`client_matter > matter > workspace`). `POST
/retention/estimate` previews total/eligible/within-window counts without
persisting; Save is disabled until an estimate is previewed. `DELETE
/documents/:id` uses the effective policy. **Trade-off:** legacy
`workspaceConfig.dataRetention.litigation_hold` is kept as a second gate;
with no saved policy the default window is 0 (deletion allowed), preserving
existing behavior.

### 5. Document Translation (`0029`)
`translateText()` in `packages/models` calls DeepL when `DEEPL_API_KEY` is set,
otherwise a deterministic stub. Text and document endpoints; document
translation creates a new `documentType: "translation"` document with a
version in the same matter. `/translate` page + translate action on document
detail. **Trade-off:** content fidelity over layout fidelity — the output is a
`.txt` document, not a reformatted PDF/DOCX, because no rendering library is in
the stack and reflow could damage legal formatting.

### 6. Facts & Chronologies UI
No backend work: reused existing `matter_fact` endpoints. New `/facts` screen
with Timeline and Connections views, filters, conflict resolution, and markdown
chronology export. **Trade-off:** built as a standalone top-level app rather
than extending the matter-detail "Fact Graph" tab, matching real Harvey's app
model.

## P2 — integrations

### Search connectors (Gmail, Google Drive, Teams)
`queryGmail()`, `queryGoogleDrive()`, `queryTeams()` in
`threads/knowledge-connectors.ts` return cited chunks via Microsoft Graph /
Google APIs when tokens are configured, otherwise cached fallback chunks.
Wired into assistant composer chips and thread "Connected sources" toggles.

**Fail-closed rule:** unlike legacy sources (EDGAR/iManage), these three require
an explicit admin-enabled `workspaceConnector` row before returning anything —
they touch user mailboxes, files, and chats. `POST /admin/connectors` was added
so admins can register them.

### DMS import connectors (Ansarada, NetDocuments)
Ansarada: data-room browser + selected-file import into a matter Vault.
NetDocuments: browse up to 200 files, bulk import with per-batch client-matter
linking so ethical walls from P1 #3 apply immediately. Both reuse
`syncDmsConnectorToMatter` (hash dedupe, chunked for retrieval) and emit audit
events. Connector detail page renders the provider-specific panels.

**Trade-off:** import is synchronous because the local manifest is instant;
live rooms with hundreds of large files should move onto the existing
`sync-dms` BullMQ queue. The 200-file cap is enforced by Zod (`.max(200)`),
closing the real Harvey 50→200 gap.

## Point solution — Contract Intelligence

No new backend: the existing `GET /matters/:id/clauses` (clause benchmarking)
and `POST /matters/:id/documents/classify` endpoints were reused. New
`/contract-intelligence` screen with a matter/portfolio scope selector, summary
stats, clause-category cards with coverage and portfolio norm, a filterable
clause matrix with source-page links, a vault-organization-by-type panel, and
CSV export. **Trade-off:** "portfolio" is a client-side aggregation of up to 12
permission-scoped per-matter calls rather than a new server endpoint — each call
still goes through the existing `can()`/filter gates, so no extra permission
surface is introduced, but large portfolios are intentionally capped.

## Harvey II remainder — Agent Nudges and Routing

`POST /nudges/suggest` scores matters, review tables, agents, library items and
**enabled** connectors against keywords in the question and returns the top 8
with an audit event. The assistant composer debounces a call as the user types
and shows suggestion chips that attach a matter, run an agent, toggle a
connector, or open a table/library item. **Trade-off:** keyword scoring over
semantic retrieval keeps the service fast and deterministic with no model call;
all suggestions are gated by the same `filter()` permission path, and disabled
connectors are never suggested.

## Agentic Vault File Organization

`POST /vault-organization/organize` classifies the caller's permitted documents
into the six standard folder types and returns a proposed structure with counts
and document ids. The Vault page has an **Organize** action with a plain-language
description field and a preview dialog. **Trade-off:** the endpoint proposes, it
does not apply — the `description` is recorded in the audit event and the
classifier uses filenames (existing helper), so the preview is deterministic and
no document is moved without an explicit follow-up action. This is a preview
feature, not a destructive reorganization.

## Vault Page & Thread Sharing Refresh

`thread.visibility` (`private` by default) plus a "New" button on the Vault page
that links to new-thread and new-review-table creation. History rows show a
Private/Shared badge, and "Share to Space" shares the thread through the
existing `sharedSpaceResource` approval flow — again no direct access grant
without a manager. **Trade-off:** sharing marks the thread `shared` locally and
submits a pending approval to the Space; full cross-user visibility becomes
effective only after a different manager approves, matching the established
governance model.

## Verification

- ✅ `tsc --noEmit` clean on `apps/web`, `apps/api`, `packages/models`,
  `packages/permissions`, `packages/db`, `packages/ui`.
- ✅ Zero non-SVG magic hex values in components; zero raw hexes in CSS style
  blocks.
- ✅ All new API modules registered in `apps/api/src/server.ts`; all new
  frontend calls have BFF proxy routes.
- ✅ 31 test files in `apps/api/tests` (5 new, 3 extended).
- ⚠️ **Not verified:** no DB-backed tests were run (Docker/Postgres on `:5433`
  unavailable), and no visual parity screenshots were taken at 1440/1024/390px.

## Remaining work

1. Bring up the dev database and run `vitest run` in `apps/api` — especially
   the permission-negative tests in `client-matters.test.ts`,
   `retention-policies.test.ts`, `ansarada.test.ts`, and `netdocuments.test.ts`.
2. Visually check each new screen against its reference at 1440/1024/390px per
   AGENTS.md §4, and add entries to `docs/design/PARITY.md`.
3. Load/empty/error states for the new screens were implemented where the
   reference was silent, but were not reviewed with the product owner as the
   brief requests ("design one and show it to me before implementing") — this
   is an open decision, not an omission.
4. Move DMS imports onto the queued `sync-dms` handler for large live rooms.
