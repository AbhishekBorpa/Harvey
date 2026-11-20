# Platform owner console — features and design

Two admin layers. Keep them separate in the code, the permissions model and the UI.

| Layer | Who | Sees | Lives at |
|---|---|---|---|
| **Owner console** (this doc) | us — the platform team | every tenant, but never their document content | `admin.<domain>` |
| **Command Center** (brief §7) | the firm's IT / KM lead | only their own workspace | `app.<domain>/admin` |

The owner console manages *tenants and the product*. It does not read customer documents — not for support, not for debugging. If a support case needs content, the customer grants a time-boxed, audited session (§7).

---

## 1. What the owner actually manages

Eight jobs. Each becomes a section of the console.

1. **Tenants** — create, configure, suspend, delete a workspace.
2. **Entitlements** — which features and models a tenant gets, and the limits.
3. **Models** — which models are enabled, routing per task, cost ceilings, fallbacks.
4. **Connectors** — the catalogue we offer, partner credentials, per-tenant enablement.
5. **Usage and cost** — metering per tenant, margin, forecasts, spend caps.
6. **Reliability** — incidents, queues, failed runs, eval health across tenants.
7. **Support** — audited, time-boxed access when a customer asks for help.
8. **Product ops** — workflow/prompt library, feature flags, release gating.

---

## 2. Features

### 2.1 Tenants

- List with search, sort by usage/created/plan; columns: name, plan, region, seats used/limit, documents, runs 30d, status.
- Detail: identity config (IdP, domains, SCIM token), region, data stores, plan, limits, feature overrides, connector enablement, recent admin actions.
- Lifecycle actions: provision, suspend (read-only), archive, delete with a 30-day grace period and an export handover.
- Domain verification before SSO can be enforced.
- Every lifecycle action writes an audit event with the actor and a required reason string.

### 2.2 Plans and entitlements

- Plans: Trial, Team, Firm, Enterprise. A plan is a bundle of entitlements.
- Entitlement keys: `assistant`, `vault`, `workflows`, `agents`, `review_tables`, `drafting`, `connectors.<name>`, `models.<tier>`, `api_access`, `byo_mcp`, `data_residency.<region>`.
- Limits: seats, documents, storage GB, monthly model spend, runs/month, concurrent runs.
- Per-tenant overrides on top of the plan, each with an expiry date and a reason.
- Enforcement point is one function (`entitlements.check(tenantId, key)`) called in the edge policy gate — never scattered through feature code.

### 2.3 Models

- Catalogue: model id, provider, context window, cost per 1k in/out, latency class, status (ga/preview/deprecated).
- Routing table per task: `reason`, `extract`, `draft`, `summarise`, `verify` → ordered fallback chain.
- Per-tenant overrides (some firms contract a specific provider or region).
- Spend ceilings: per tenant, per day and per month, with soft warning at 80% and a hard stop at 100%.
- Kill switch per model and per provider — one click, no deploy.
- Deprecation workflow: mark deprecated → warn tenants → reroute → remove.

### 2.4 Connectors

- Catalogue of connectors we support, each with: name, logo, kind (API/MCP), scopes requested, status, partner credentials, docs URL.
- Per-tenant enablement matrix (tenant × connector), with the ability to disable globally in an incident.
- Health: auth failure rate, last successful sync per tenant, error samples (no content, ids only).
- Certification checklist per connector before it can be offered: scope review, rate limits, failure behaviour, data-retention terms.

### 2.5 Usage and cost

- Metering: tokens in/out, model cost, storage, runs, seats active, API calls — one `usage_event` stream, rolled up hourly and daily.
- Dashboard: MRR vs model cost, gross margin per tenant, cost per active user, top spenders.
- Forecasting: 30-day projection per tenant against their cap, alert before they hit it.
- Anomaly detection: a tenant whose spend triples in a day, or a workflow that suddenly costs 10× per run.
- Export to the billing system; usage is the source of truth for invoices.

### 2.6 Reliability

- Live: queue depth, run failure rate, retrieval hit rate, p95 time-to-first-token, model error rate, per region.
- Failed runs and failed ingestions across all tenants, with a retry action and a "notify tenant admin" action.
- Eval health: latest scores per practice area, delta vs last release, block status.
- Incident mode: banner to all tenants, disable a connector or model globally, pause new runs, drain a queue.

### 2.7 Support access

- Support session request → requires a reason, a scope (tenant + read-only/full), and a duration (max 4h).
- The customer's admin approves in their own console. No approval, no access.
- While active: a persistent banner in our console, every action audited with the session id, and the customer can see the session in their audit log.
- Break-glass path for a live incident: our CTO plus one other approver, 1-hour expiry, mandatory post-incident note.

### 2.8 Product ops

- Feature flags: global, per plan, per tenant; each with an owner and an expiry.
- Workflow and prompt library: publish a workflow to all tenants, or to a plan; version it; roll back.
- Release gating: a release can be held back for a tenant or a region.
- Content review queue: user-submitted workflows/agents flagged for review before they can be shared firm-wide.

---

## 3. Design

Same design system as the product — this is deliberately not a different-looking admin tool.

### Tokens

```
--ink #100F0C   --ink2 #524F49   --meta #706D66   --faint #ADABA5
--line #ECEBE9  --fill #F6F5F4   --card #FAFAF9
--green #4E7D68 --amber #A5762A  --red #B23B3B    --blue #2B5FA8
```

Inter 400/500/600. Base 13.5px. Page titles 26.5/600. Section heads 12.5/600. Meta 11.5. Radii 6/8/10/12. 1px `--line` borders, no card shadows.

### Layout

- 224px left rail, same as the product, with owner-console sections: Overview, Tenants, Plans, Models, Connectors, Usage, Reliability, Support, Flags.
- Content max-width 1320, 32px gutters.
- Tables are the default surface. 46px rows, 38px header, hairline dividers, no zebra.
- Detail pages use the two-column pattern from the product: main column + 280–296px right rail of key/value cards.
- Status is always a pill with a dot, never bare coloured text.

### Screens (12)

1. **Overview** — tenants, seats, MRR vs model cost, incidents, eval health, queue depth. Six stat tiles + two lists.
2. **Tenants list** — table with plan, region, seats, docs, runs, status, last admin action.
3. **Tenant detail** — header + tabs: General, Identity, Entitlements, Connectors, Usage, Audit.
4. **Plan editor** — entitlement matrix (rows: keys, columns: plans), limits table, override list.
5. **Model catalogue** — table of models with cost, status, and a kill switch per row.
6. **Routing table** — one row per task, ordered fallback chain, editable.
7. **Spend** — per-tenant cost table with forecast, cap, and a burn-down chart per tenant.
8. **Connector catalogue** — grid of connector cards with kind badge, health, enablement count.
9. **Connector detail** — scopes, partner credentials (masked), per-tenant enablement table, error samples.
10. **Reliability** — live metrics strip, failed runs table, incident controls panel.
11. **Support sessions** — request form, active sessions with countdown, history.
12. **Feature flags** — table: flag, scope, owner, expiry, rollout percentage, kill switch.

### Table conventions

- First column is the identity (name + one line of meta), never an id.
- Numbers right-aligned, `tabular-nums`.
- Every table has a filter row above it and a footer with "showing X of Y" plus sort.
- Row actions live behind an overflow menu; only the primary action is a visible button.
- Destructive actions are behind a confirm dialog that requires typing the tenant name.

### Colour rules for status

| Meaning | Colour | Use |
|---|---|---|
| Active / healthy / passing | green | pills, dots |
| Trial / draft / paused | amber | pills |
| Suspended / failing / over cap | red | pills, row left-border |
| Informational | blue | links, doc references only |

Never colour a whole row. A row-level signal is a 2px left border plus a pill.

---

## 4. Data model additions

```
tenant(id, name, slug, region, plan_id, status, created_at, suspended_at, deleted_at, grace_until)
tenant_domain(id, tenant_id, domain, verified_at)
plan(id, name, price_seat_month, is_public)
entitlement(plan_id, key, value)                  -- value: bool | limit
tenant_override(id, tenant_id, key, value, reason, expires_at, created_by)
usage_event(id, tenant_id, kind, quantity, cost_usd, model, occurred_at, trace_id)
usage_rollup(tenant_id, day, kind, quantity, cost_usd)
model(id, provider, name, context, cost_in, cost_out, status, latency_class)
routing_rule(id, task, chain jsonb, updated_by)
spend_cap(id, tenant_id, period, limit_usd, action)   -- action: warn | stop
connector(id, name, kind, scopes jsonb, status, partner_ref)
connector_tenant(connector_id, tenant_id, enabled, enabled_by)
feature_flag(id, key, scope, scope_ref, enabled, rollout, owner, expires_at)
support_session(id, tenant_id, requested_by, approved_by, scope, expires_at, reason, status)
admin_audit(id, actor_id, action, target_type, target_id, reason, payload, trace_id, created_at)
```

Rules: `admin_audit` is separate from tenant `audit_event` and never joins across tenants. Support sessions are rows, not tokens — expiry is enforced on read.

---

## 5. Guardrails (non-negotiable)

1. **No cross-tenant reads of customer content.** Owner console queries `tenant`, `usage_event`, `run` metadata — never `document`, `chunk`, `message.content`.
2. **Support access needs customer approval** and expires. Every session is visible in the customer's own audit log.
3. **Every owner action carries a reason string.** Empty reason = rejected at the API layer.
4. **Two-person approval** for: deleting a tenant, raising a spend cap by more than 2×, enabling break-glass.
5. **Kill switches must work without a deploy.** Model, connector, feature, tenant — all runtime flags.
6. **Owner console is a separate deploy** on a separate hostname, separate session cookie, hardware-key MFA required.
7. **No impersonation that writes.** Support sessions are read-only by default; write scope needs a second approver.

---

## 6. Build order

| Phase | Ship | Proves |
|---|---|---|
| 1 | Tenants list + detail, plans/entitlements, admin audit | You can onboard a customer manually |
| 2 | Usage metering + spend dashboard + caps | You can invoice and you can't be surprised by a bill |
| 3 | Model catalogue + routing + kill switches | You can swap a model or stop a bad one in seconds |
| 4 | Connector catalogue + enablement | You can ship a connector to one tenant or all |
| 5 | Reliability + incident controls | You can run an incident from one screen |
| 6 | Support sessions with approval | You can help a customer without a security exception |
| 7 | Feature flags + library publishing | You can ship to 1% before 100% |

Phase 1 and 2 are the ones that let you take money. Everything after that is scale.
