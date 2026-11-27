# 08_FRONTEND_UX_AUDIT.md

Frontend UX Audit
=================

**Scope:** `apps/web/` (Next.js 15 App Router), `packages/ui/` (design tokens + primitives).

**Evidence:** Direct source-code inspection of app routes, components, layout, BFF routes, UI packages, PARITY.md log, HANDOFF doc, and reference HTML files in `resourses/`.

**Methodology:** Code inspection only. Visual parity was NOT verified at 1440/1024/390px (no screenshots available; PARITY.md §197 notes this as deferred).

---

## 1. Design System & Tokens

### Strengths
- **Design tokens from brief §7:** `packages/ui/src/design/tokens.css` defines `--ink`, `--ink2`, `--meta`, `--faint`, `--line`, `--fill`, `--card`, `--green`, `--amber`, `--red`. Plus `--blue` (#2B5FA8) added per HANDOFF P0.
- **No magic hex values:** P0 completion — all component hexes replaced with token classes (`bg-[#F7F6F4]` → `bg-fill`, `border-[#D9D8D5]` → `border-border-active`). Zero raw hexes in CSS style blocks (PARITY.md §79-80, HANDOFF §38).
- **Inter font:** `next/font/google` Inter with `display: "swap"`, `--font-sans` variable. (`apps/web/app/layout.tsx:6`)
- **Type scale:** 13.5px base, 11.5px meta, 12.5px section heads, 26.5px page titles (via `text-[36px]` per PARITY fix).
- **Spacing scale:** 4, 8, 12, 16, 20, 24, 32, 40.
- **Radii:** 6 (buttons), 8 (inputs), 10 (cards), 12 (panels).
- **Borders:** Always 1px `--line`. No drop shadows on cards. One shadow for floating popovers only.

### Gaps
- **No Radix primitives:** UI primitives are hand-rolled (button, input, pill, table, toggle, dialog, error state, skeleton, spinner, avatar stack). No Radix for accessibility primitives. **P2.**
- **No shared component library versioning:** `packages/ui` versioning strategy unclear.

---

## 2. Component Reusability

### Strengths
- **Primitive layer:** `packages/ui` exports button, input, pill, empty state, table, sidebar shell, dialog, error state, skeleton, spinner, toggle, segmented control, avatar stack.
- **Sidebar shell:** Role-based navigation (member/owner/admin), matter list as Vault children, workspace switcher, create button, search, help/tips dialogs. (`apps/web/app/(app)/layout.tsx`)
- **State components:** `Spinner`, `Skeleton`, `EmptyState`, `ErrorState` designed per UI parity brief §2 (loading/empty/error states, no illustrations). (`docs/design/PARITY.md §46-52`)
- **Focus rings:** 2px `--blue` outline globally. (PARITY.md §51)

### Gaps
- **No component documentation:** No Storybook or component docs.
- **No accessibility audit:** Focus rings exist but no WCAG conformance testing confirmed.
- **Hand-rolled complex components:** Table, dialog, dropdown built custom — a11y (keyboard navigation, ARIA, screen reader) not verified.

---

## 3. State Management

### Strengths
- **No global store:** Per AGENTS.md convention — `useState`/`useReducer` for local, no Redux/Zustand.
- **TanStack Query not installed:** Confirmed gap (AGENTS.md "planned vs installed"). Server state managed via fixtures/local state and BFF proxies.

### Gaps
- **No server-state caching:** Every navigation re-fetches. No stale-while-revalidate, no optimistic updates at client level.
- **Auth guard is client-side only:** `useEffect` fetches `/api/me` on mount; flash of unauthenticated UI possible before redirect. (`apps/web/app/(app)/layout.tsx:90-102`)
- **No offline support:** No service worker, no offline queue.

---

## 4. API Integration

### Strengths
- **BFF routes:** `apps/web/app/api/` proxies (`auth/session`, `me`, `documents` upload) forward session cookies to API. (`PARITY.md §39-45`)
- **Typed fetch:** Hand-written client (no generated OpenAPI client).
- **SSE support:** Thread streaming and run streaming via EventSource (implied by SSE endpoints).

### Gaps
- **No OpenAPI-generated client:** Hand-written API client, not type-generated from schemas. **P2.**
- **No SSE reader utility:** `lib/sse.ts` listed as missing in AGENTS.md "planned vs installed". SSE handling is inline in components.
- **No request retry logic:** No automatic retry on transient failures.

---

## 5. Loading States

### Strengths
- **Spinner component:** Track `--line`, head `--ink2`; inverse variant uses white for `--ink` surfaces. Mandatory label. (`packages/ui`, PARITY.md §47)
- **Skeleton:** `--fill` + opacity pulse. (`PARITY.md §47`)
- **Assistant state preview routes:** `/assistant?state=loading|empty|submitting|error|no-sources` for fixture-driven state testing. (PARITY.md §55-62)

### Gaps
- **No global loading skeleton on page transitions:** Each screen manages its own loading state.
- **No optimistic UI:** Mutations (matter create, cell update) likely show loading then replace, not optimistic.

---

## 6. Error States

### Strengths
- **ErrorState component:** `--red` text, 1px border on `--card`, never red fill, one recovery action. Permission case says "No documents in your permitted matters." with no counts (no existence leak). (`PARITY.md §49`)
- **SSE error events:** Thread and run streams emit `error` events with code/message/trace_id. (`threads.routes.ts:682-687`, `agents.routes.ts:1084-1087`)
- **404-not-403:** Backend returns 404 for unauthorized; frontend shows "not found" without confirming existence.

### Gaps
- **No global error boundary:** React error boundaries not confirmed.
- **No retry-with-backoff at client level:** Retry is manual (user clicks Retry).

---

## 7. Empty States

### Strengths
- **EmptyState:** One line of `--ink2` text + one `--blue` text action, no illustration. (UI parity brief §2, PARITY.md §48)
- **Every nav item has an empty state:** Per M1 acceptance criteria.

### Gaps
- **Empty states not verified against references:** PARITY.md notes they were "designed in docs/design/assistant-states.html, approved, then implemented" but visual verification pending.

---

## 8. Responsive Design

### Strengths
- **Breakpoints documented:** 900px hides sidebar (collapses to rail), 1150px drops right rails, grids go 4→2→1. (PARITY.md §53)
- **Sidebar collapse:** Collapses to 48px rail with toggle button. (`apps/web/app/(app)/layout.tsx:141-153`)
- **Responsive matter list:** Cards with `line-clamp-2` titles, `truncate` + `title` on chips. (PARITY.md §53)
- **Pagination dialog:** "View all" opens token-styled dialog with 46px rows, 38px header, cursor pagination. (PARITY.md §53)

### Gaps
- **Not verified at 390px:** PARITY.md §197 — no visual parity screenshots at 1440/1024/390px. Mobile responsiveness inferred from CSS, not verified.
- **No mobile-specific navigation:** Sidebar collapse at 900px; below that, behavior unclear.

---

## 9. Navigation

### Strengths
- **Role-based navigation:** Member (16 items), Owner (11 items), Admin (13 items). (`apps/web/app/(app)/layout.tsx:12-75`)
- **Active item tracking:** Matches pathname to nav href. (`layout.tsx:134-137`)
- **Matter children in Vault:** Vault nav item expands to show matter list. (`layout.tsx:118-132`)
- **BFF auth guard:** Redirects to `/login` on 401.

### Gaps
- **No breadcrumb navigation:** Deeply nested routes (e.g., `/tables/[tableId]`) have no breadcrumb.
- **No recent items global:** "Recents" link only on assistant topbar.

---

## 10. Search Experience

### Strengths
- **SearchDialog:** Sidebar search opens dialog, filters fixtures, Enter/click navigates. (PARITY.md §64-65)
- **Global search entry:** Sidebar search button on every page.

### Gaps
- **Search scope unclear:** No indication of what's searched (matters, documents, threads, all).
- **No search filters UI:** No document type, date, matter filters in search.
- **No saved searches:** No ability to save search queries.

---

## 11. Complex Document Interfaces

### Strengths
- **Review table UI:** Dark sheet modal, column builder, status pills, SSE change stream with cursor. (PARITY.md §25, `review-tables.routes.ts:313-388`)
- **Draft split view:** Composed from chat + editor patterns (no reference HTML; built from tokens). (PARITY.md §35)
- **Word add-in:** Stage layout, task pane, rewrite chip (route exists; depth unverified). (PARITY.md §34)

### Gaps
- **No ProseMirror/TipTap editor:** Editor listed as v1.5+, not M1. No rich text editor confirmed. **P2.**
- **No tracked changes UI:** Draft split view exists but tracked changes not confirmed.
- **No version bar UI:** PARITY.md §87 lists "Version bar semantics" as not yet implemented.

---

## 12. Collaboration UX

### Strengths
- **Thread sharing:** "Share to Space" through approval-gated `sharedSpaceResource` flow. (PARITY.md §74, HANDOFF §174-183)
- **Thread visibility:** `private` by default, can be `shared`. (`packages/db/src/schema/thread.ts:16`, HANDOFF §29)
- **Review table collaboration:** SSE change stream, bulk cell updates, change history. (`review-tables.routes.ts:284-388`)
- **Spaces:** Shared workspaces, members, resources, approvals, templates. (`packages/db/src/schema/space.ts`)

### Gaps
- **No comments/annotations:** No comment table or UI. (Gap matrix M8.6)
- **No @mentions:** No mention system.
- **No presence indicators:** No online/away status.
- **No real-time co-editing:** Review table changes stream via SSE but no cursor presence or conflict UI beyond optimistic concurrency.

---

## 13. Performance

### Strengths
- **Server components:** Sidebar shell and lists use server components for permissions-resolved data. (AGENTS.md frontend specifics)
- **Client components only where interaction demands:** Composer, streaming thread, editor are client components. (AGENTS.md)
- **Cursor pagination:** Review table change stream, workflow runs list use cursor pagination. (`workflows.routes.ts:667-700`)

### Gaps
- **No virtual scrolling:** Large lists (200+ documents) use "View all" dialog, not virtualization. **P3.**
- **No image optimization:** Next.js Image not confirmed used.
- **No bundle analysis:** No webpack bundle inspection configured.

---

## 14. Accessibility

### Strengths
- **Focus rings:** 2px `--blue` outline, 2px offset, globally. (PARITY.md §51)
- **Keyboard shortcuts:** ⌘↵ to send, Esc to close panels, documented in Help dialog. (`layout.tsx:207-214`)
- **ARIA labels:** Sidebar toggle, buttons have aria-label. (`layout.tsx:144-152`)

### Gaps
- **No WCAG audit:** No accessibility testing confirmed.
- **No screen reader testing:** No evidence of screen reader compatibility.
- **Color contrast:** Not verified against WCAG AA.
- **Hand-rolled components may lack ARIA:** Custom table, dialog, dropdown may lack proper ARIA roles/states.

---

## 15. Harvey Benchmark Comparison

| Harvey UX Capability | Our Status | Gap |
|---|---|---|
| Chat interface with streaming | IMPLEMENTED | SSE streaming works; citation chips link to sources |
| Conversation history | IMPLEMENTED | Thread list, rename, archive |
| Document viewer | PARTIAL | Document detail route exists; viewer depth unverified |
| Review table grid | IMPLEMENTED | Column builder, cell verification, SSE stream |
| Agent builder | PARTIAL | Routes exist; visual builder UI depth unverified |
| Workflow builder | PARTIAL | JSONB definition; no visual builder confirmed |
| Admin dashboard | IMPLEMENTED | Users, groups, matters, connectors, audit, retention pages |
| Word add-in | PARTIAL | Route exists; add-in manifest/backend unverified |
| Mobile app | UNVERIFIED | Expo app exists; parity unverified |
| Empty/loading/error states | IMPLEMENTED | Designed per parity brief; implemented in packages/ui |
| Focus rings/keyboard | PARTIAL | Focus rings exist; full a11y unverified |
| Responsive (1440/1024/390) | UNVERIFIED | Breakpoints in CSS; not visually verified |

---

## Frontend UX Rating Summary

| Dimension | Rating |
|---|---|
| Design system | GOOD (tokens match brief, no magic hexes) |
| Components | GOOD (comprehensive primitive set) |
| State management | FAIR (no server-state cache; local state only) |
| API integration | FAIR (hand-written client; no OpenAPI generated client) |
| Loading/empty/error | GOOD (all states designed and implemented) |
| Responsive | FAIR (breakpoints defined; not visually verified) |
| Navigation | GOOD (role-based, active tracking) |
| Search | FAIR (basic dialog; no filters/saved searches) |
| Complex document UI | FAIR (review tables good; editor/version bar missing) |
| Collaboration | FAIR (sharing + spaces good; comments/mentions missing) |
| Accessibility | FAIR (focus rings + shortcuts; no WCAG audit) |
| Performance | FAIR (server components; no virtualization) |

**Overall: The frontend has a strong design system and all required states, but lacks a generated API client, server-state caching, visual builder UIs, and verified accessibility/responsive parity.**