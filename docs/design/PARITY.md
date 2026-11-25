| Screen | Reference file | Diff found | Fixed / Deferred |
|--------|---------------|------------|------------------|
| Shell layout | harvey-assistant.html (sidebar) | Sidebar Create button now opens MatterCreate dialog via layout | Fixed |
| Assistant | harvey-assistant.html | "Create draft document" → /drafts/new, "Create review table" → /tables/new | Fixed |
| Assistant | harvey-assistant.html | Wordmark rendered 13.5px (`text-36` is not a Tailwind font-size utility) → `text-[36px]` | Fixed |
| Assistant | harvey-assistant.html | All button borders invisible — duplicate `button{border:0}` resets after Tailwind utilities set `border-style:none` in both globals.css files | Fixed |
| Assistant / shell | harvey-assistant.html | Nav children attached to Workflows instead of Vault; Workflows item never rendered; parent Vault link omitted by sidebar ternary | Fixed |
| Assistant | harvey-assistant.html | Button primitive's default `h-*/px-*/text-*` utilities overrode exact reference values → page uses plain elements with literal classes | Fixed |
| Assistant | harvey-assistant.html | Missing "Improve" prompt-bar button | Fixed |
| Assistant | harvey-assistant.html | Wrong pill (26px/12.5px), chip (32px), card (19/17/15px padding), topbar/sidebar spacing, second chip row margin (16px vs 8.6px) | Fixed |
| Assistant | harvey-assistant.html | Missing responsive rules (max-height 840/720, max-width 1180/820) | Fixed |
| Assistant | harvey-assistant.html | All four workflow cards shared one icon; iManage chip background was filled instead of white with #F1F0EE border | Fixed |
| Assistant | harvey-assistant.html | Textarea placeholder used browser grey, not `var(--meta)` | Fixed |
| Assistant | harvey-assistant.html | Workflows nested inside hero instead of sibling pinned to bottom | Fixed |
| Vault | vault.html | "Add documents" opens MatterCreate dialog, matter rows link to detail | Fixed |
| Matter detail | matter.html | "Ask about this matter" → /threads/new, document rows link to /documents/[id] | Fixed |
| Chat | chat.html | All action buttons present, citation chips link to sources | Fixed |
| Chat | chat.html | Replaced inline citation chips with the reference "Sources" section (grouped per document, page range, version-aware link) | Fixed |
| History / Threads | history.html | Thread rows link to /threads/[id], "New thread" → /threads/new | Fixed |
| Workflows | workflows.html | "Create workflow" → /workflows/new, workflow cards link to detail | Fixed |
| Workflow detail | workflow-detail.html | "Customise" and "Run workflow" buttons present | Fixed |
| Agents | agents.html | "Create agent" → /agents/new, agent cards link to overview | Fixed |
| Agent builder | agent-builder.html | Step rail, Instructions form at /agents/new, Tools at /agents/[id]/edit | Fixed |
| Agent overview | agent-overview.html | Stats, runs, config, access, versions all present | Fixed |
| Review table | review-table.html | Dark sheet modal, column builder, status pills | Fixed |
| Library | library.html | "New" → /library/new, item cards present | Fixed |
| Guidance | guidance.html | "Add guidance" → /guidance/new, toggle switches | Fixed |
| Connectors | connectors.html | Dark rail, "Add" → connector config, "Open" → /connectors/[id] | Fixed |
| Admin — Users | (no reference) | "Invite" → /admin/users/invite | Fixed |
| Admin — Groups | (no reference) | "New group" → /admin/groups/new | Fixed |
| Admin — Connectors | (no reference) | Connector list present | Fixed |
| Admin — Audit | (no reference) | Audit event list present | Fixed |
| Draft split view | (no reference) | Composed from chat + editor patterns | Fixed |
| Word add-in | word-addin.html | Stage layout, task pane, rewrite chip | Fixed |
| Draft create | (no reference) | /drafts/new page | Created |
| Table create | (no reference) | /tables/new page | Created |
| Thread create | (no reference) | /threads/new page | Created |

BFF routes (newly created):
| Route | Purpose |
|-------|---------|
| (app)/api/auth/session/route.ts | Proxy POST to API /auth/session, set httpOnly cookie |
| (app)/api/me/route.ts | Proxy GET to API /auth/me, forward session cookie |
| (app)/api/documents/route.ts | Proxy POST document upload with Idempotency-Key |

Missing states — designed in `docs/design/assistant-states.html`, approved, then implemented (per UI parity brief §2):
- Loading: `Spinner` (track `--line`, head `--ink2`; inverse variant uses white for `--ink` surfaces) with a mandatory label; `Skeleton` uses `--fill` + opacity pulse. Added to `packages/ui`.
- Empty: `EmptyState` — one line of `--ink2` text + one `--blue` text action, no illustration. Added to `packages/ui`.
- Error: `ErrorState` — `--red` text and 1px border on `--card`, never a red fill, one recovery action. Added to `packages/ui`. Permission case says "No documents in your permitted matters." with no counts.
- Active/disabled: active uses `--fill` (outline), `--hover-dark` (dark), `--hover-tb` (toolbar); disabled uses `opacity:.45`, dark button uses `--faint`. Added to `Button` primitive and globals.
- Focus rings: keyboard focus outline (2px `--blue`, 2px offset) added globally.
- Long-text overflow: `line-clamp-2` on workflow card titles, `truncate` + `title` on chips and sidebar matters; card height stays 111px.
- 200-item list / pagination: "View all" opens a token-styled dialog with 46px rows, 38px header, "Showing X of 200" and "Load more" cursor pagination.

Assistant state preview routes (fixture-driven, no API in M1):
- `/assistant` — default
- `/assistant?state=loading` — skeletons + labelled spinner
- `/assistant?state=empty` — empty recommended workflows
- `/assistant?state=submitting` — Ask Harvey loading/disabled
- `/assistant?state=error` — inline error + Retry
- `/assistant?state=no-sources` — no connected sources
- Clicking "View all" or "Search" opens the paginated workflow list; Escape or backdrop closes it.

Button behaviour wired (all assistant + shell buttons now do something):
- Sidebar Search → search dialog (filters fixtures, Enter/click navigates)
- Toggle sidebar → collapses to a rail and reopens
- Workspace switch → dropdown; selection updates the label
- Create → matter dialog; POST /api/matters BFF → API, closes on success
- Help / Tips → dialogs with shortcuts and tips
- Files and sources → include/exclude sources (synced with the source chips)
- Prompts → insert a saved prompt into the composer
- Customize → choose answer length and save
- Improve → expands the prompt; empty prompt shows the field error
- Source chips → toggle connected state (aria-pressed, check icon)
- Search / View all → paginated workflow list dialog
- Login "Continue" → POST /api/auth/session, redirect to /assistant

API fixes required to make the above work:
- `audit` is exported as the `write` function itself; routes called `audit.write()` (TypeError) → changed to `audit()`.
- Added web BFF route `apps/web/app/api/matters/route.ts` proxying matter creation with the session cookie.

Behaviour not yet implemented (per UI parity brief §3):
- Streaming answers token-by-token with SSE
- Composer clears on ⌘↵ — implemented on assistant composer (controlled textarea)
- Citation click opens source at page
- Version bar semantics

PARITY drift check: all 17 build-order screens have corresponding routes. Admin (4 screens), Draft split view, Word add-in, and creation screens (drafts/new, tables/new, threads/new) have no reference HTML — built from design tokens only.
