# Owner console — build status (all screens, UI-first)

Source of truth: `resourses/platform-owner-console.md`. This console is a
**separate deploy** from the product (`apps/web`) and from the firm's Command
Center (`apps/web/app/(app)/admin`). It lives at `admin.<domain>` in production,
runs on port 3002 locally, and uses its own `owner_session` cookie.

## Scope built

| Screen | Route | Status |
|--------|-------|--------|
| Overview | `/` | Built — 6 stat tiles, recent admin actions, queue/eval card, attention list |
| Tenants list | `/tenants` | Built — search, status filter, sort, 46px rows, overflow actions, footer |
| Tenant detail | `/tenants/[tenantId]` | Built — General / Identity / Entitlements / Connectors / Usage / Audit tabs + 296px key/value rail |
| Plans & entitlements | `/plans` | Built — entitlement matrix, limits table, override list |
| Admin audit | `/audit` | Built — actor/action/target/date filters, append-only table |
| Model catalogue | `/models` | Built — cost/status table, runtime kill switches, deprecation flow |
| Routing table | `/models/routing` | Built — ordered fallback chains, editable with reason, tenant overrides |
| Spend | `/usage` | Built — MRR/cost/margin tiles, anomaly card, per-tenant caps and forecast, 2× cap approval |
| Connector catalogue | `/connectors` | Built — 3-up card grid, kind badge, health, global disable |
| Connector detail | `/connectors/[connectorId]` | Built — scopes, masked credentials, per-tenant enablement, error samples, certification |
| Reliability | `/reliability` | Built — live metrics strip, failed runs with retry/notify, incident controls, eval health |
| Support sessions | `/support` | Built — request form with scope/duration/second approver/break-glass, countdown, history |
| Feature flags | `/flags` | Built — scope, owner, expiry, rollout, runtime kill switch |
| Workflow & prompt library | `/library` | Built — publish to all/plan/tenant with versioning, rollback and deprecation |
| Release gating | `/release-gating` | Built — hold releases for tenants/regions, release with reason |
| Content review | `/content-review` | Built — queue of tenant submissions, approve/reject before firm-wide sharing |

## Guardrails modelled in the UI

- No customer document content appears in any fixture, field, table or list. Metering screens show counts and cost only.
- Every action that changes tenant state requires a reason; empty reason disables confirmation.
- Tenant deletion additionally requires typing the tenant name **and** a second approver email; the action is described as queued, not executed.
- Status is always a pill with a dot. Suspended rows get a 2px red left border, never a coloured row.
- The console header shows the persistent support-session banner pattern (SS-2048, read-only, with expiry and a link).

## Deliberate decisions / deferrals

- **Blue is `#2B5FA8`** in `apps/admin/app/owner-tokens.css`, overriding the product's `#3B7EA1` after the shared token layer. This follows the console doc §3; the two apps intentionally differ until the palette is reconciled.
- Sign-in is a two-step stub (email → "Approve with security key"). WebAuthn/hardware-key MFA is **not implemented**; the UI says so explicitly.
- All data is fixture-driven from `apps/admin/lib/fixtures.ts`. Actions render a "queued / audit event recorded" notice but persist nothing and write no audit row.
- Real `tenant`, `entitlement`, `tenant_override`, `usage_event` and `admin_audit` tables and APIs are not built. Neither is the `entitlements.check(tenantId, key)` enforcement function.
- All twelve screens from the doc's §3 plus the three product-ops screens from §2.8 are built in the UI; every phase is an interaction over fixtures, not a working backend. In particular, support approval still happens in the customer's console, break-glass is a form pattern only, kill switches do not affect any real model or connector routing, and library publishing does not touch tenant documents.
- The doc says kill switches are "one click, no deploy" (§2.3) while guardrail 3 requires a reason on every owner action. Resolved in favour of the guardrail: toggles open a reason-required dialog and take effect in local UI state only.

## Verification

- `pnpm --filter @harvey/admin build` — succeeds; 19 routes generated.
- `npx tsc --noEmit` in `apps/admin` — passes.
- Smoke test against `next start`: `/` without cookie → 307 to `/login`; `POST /api/owner/session` → 200 + httpOnly `owner_session`; every console route returns 200, including `/library`, `/release-gating`, `/content-review`.
- DOM check of the three new screens: correct titles, row counts (5 library items, 4 releases, 5 review submissions) and zero console errors. Screenshot capture was unavailable in this session; visual parity for these three screens is inferred from the shared table/pill CSS already verified on other screens.
- Built CSS contains the `#2b5fa8` override.
- Browser review at the available 1056px viewport, screenshot scaled to 1440: no console errors on `/`, `/tenants`, `/tenants/tn_01`, `/plans`, `/audit`; login → shell flow lands at scroll position 0 with the topbar visible.
- Responsive rules: rail collapses at 900px, content grids stack at 900px, tiles go 6→3→2 columns, tables scroll horizontally below ~860px.

## Visual review — diff found and fixed

| Screen | Diff found | Fixed |
|--------|-----------|-------|
| Tenants | Identity cell wrapped, making rows ~92px instead of the specified 46px | `nowrap` + ellipsis on `.ad-td`, `.ad-identity`, `.ad-meta-line`; measured rows now 46px, header 38px |
| Shell | After stub sign-in, client navigation preserved the login page's scroll position, hiding topbar/banner/title | `window.scrollTo(0, 0)` on successful sign-in |
| All | Width utilities `w-180`/`w-260`/`w-400`/`max-w-360` are outside the px spacing map and generated no CSS | Replaced with arbitrary values `w-[180px]`, `w-[260px]`, `w-[400px]`, `max-w-[360px]` |
| Tenant detail | Status pill showed lowercase `active` in the General tab | Uses `TenantStatusPill` like the rest of the console |
| Audit | Filter row overflowed at narrow widths | `flex-wrap` on `.ad-filter-bar` |
| Plans | Enforcement callout wrapped the function signature mid-token | `whitespace-nowrap` on the callout |
| Support | Page rendered without the shell's `ad-page` wrapper, so it lost the 32px gutters and 1320px max-width | Wrapped in `<main className="ad-page">` |
| Usage | Gross margin showed −590% because fixture model cost was an order of magnitude above plan revenue | Rebalanced fixture spend/caps; margin is now positive and the "over 90% of cap" tile is computed |
| Connectors | "1 tenants enabled" and "1 scopes" | Pluralisation in the card grid |

Deferred visual debt: at 1056px the wide tables scroll horizontally inside their card (by design — `min-width: 860px`); the status and overflow columns are off-screen until scrolled. No 1440px-capable viewport was available in the review browser, so the 1440px check is inferred from the CSS rather than screenshotted.

## Run it

```
pnpm --filter @harvey/admin dev     # http://localhost:3002
```

Sign in with any email, approve the stub security key, then open `/tenants`.
