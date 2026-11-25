import { config as loadDotenv } from "dotenv";
import { and, eq } from "drizzle-orm";
import { createDbClient } from "../src/client";
import { matter, matterAcl, user, workspace } from "../src/schema";
import { agent } from "../src/schema/agent";
import { tenant, tenantDomain, plan, entitlement, tenantOverride, adminAudit, model, routingRule, connector, featureFlag, incident } from "../src/schema/owner";
import { workspaceConnector } from "../src/schema/workspace-connector";
import { workflow, run, approval } from "../src/schema/run";

loadDotenv({ path: "../../.env" });

const connectionString =
  process.env.DATABASE_URL ?? "postgres://harvey:harvey@localhost:5433/harvey";

const db = createDbClient(connectionString);

async function main() {
  // Workspace
  let [ws] = await db.select().from(workspace).where(eq(workspace.name, "Harvey Dev Workspace"));
  if (!ws) {
    [ws] = await db.insert(workspace).values({ name: "Harvey Dev Workspace", region: "eu-central-1" }).returning();
    console.log("created workspace", ws.id);
  } else {
    console.log("workspace exists", ws.id);
  }

  // Demo user
  let [demoUser] = await db.select().from(user).where(and(eq(user.workspaceId, ws.id), eq(user.email, "demo@firm.com")));
  if (!demoUser) {
    [demoUser] = await db.insert(user).values({
      workspaceId: ws.id,
      email: "demo@firm.com",
      name: "Demo Partner",
      status: "active",
      role: "admin",
      idpSubject: "stub|demo@firm.com",
    }).returning();
    console.log("created user", demoUser.id);
  } else {
    await db.update(user).set({ role: "admin" }).where(eq(user.id, demoUser.id));
    console.log("user exists", demoUser.id, "(role=admin)");
  }

  // Matter
  let [demoMatter] = await db.select().from(matter).where(and(eq(matter.workspaceId, ws.id), eq(matter.number, "1042-DS")));
  if (!demoMatter) {
    [demoMatter] = await db.insert(matter).values({
      workspaceId: ws.id,
      name: "Delta Supply",
      client: "Delta Holdings Ltd",
      number: "1042-DS",
      status: "active",
      leadUserId: demoUser.id,
    }).returning();
    console.log("created matter", demoMatter.id);
  } else {
    console.log("matter exists", demoMatter.id);
  }

  const [acl] = await db.select().from(matterAcl).where(
    and(eq(matterAcl.matterId, demoMatter.id), eq(matterAcl.principalType, "user"), eq(matterAcl.principalId, demoUser.id)),
  );
  if (!acl) {
    await db.insert(matterAcl).values({ matterId: demoMatter.id, principalType: "user", principalId: demoUser.id, level: "manage" });
    console.log("created matter_acl (user, manage)");
  } else {
    console.log("matter_acl exists");
  }

  // Plans
  const planDefs = [
    { name: "Trial", priceSeatMonth: 0, isPublic: true },
    { name: "Team", priceSeatMonth: 45, isPublic: true },
    { name: "Firm", priceSeatMonth: 90, isPublic: true },
    { name: "Enterprise", priceSeatMonth: 0, isPublic: false },
  ];
  const planIds: Record<string, string> = {};
  for (const p of planDefs) {
    let [row] = await db.select().from(plan).where(eq(plan.name, p.name));
    if (!row) {
      [row] = await db.insert(plan).values(p).returning();
      console.log("created plan", row.name);
    }
    planIds[p.name] = row.id;
  }

  const entitlementDefs: Record<string, string[]> = {
    Trial: ["assistant", "vault"],
    Team: ["assistant", "vault", "workflows", "review_tables"],
    Firm: ["assistant", "vault", "workflows", "agents", "review_tables", "drafting", "connectors.slack", "models.standard"],
    Enterprise: ["assistant", "vault", "workflows", "agents", "review_tables", "drafting", "connectors.slack", "models.premium", "api_access", "byo_mcp"],
  };
  const limits: Record<string, Record<string, string>> = {
    Trial: { seats: "5", documents: "100", monthly_model_spend: "50" },
    Team: { seats: "25", documents: "1000", monthly_model_spend: "500" },
    Firm: { seats: "100", documents: "10000", monthly_model_spend: "5000" },
    Enterprise: { seats: "1000", documents: "100000", monthly_model_spend: "50000" },
  };
  for (const [planName, keys] of Object.entries(entitlementDefs)) {
    const pid = planIds[planName];
    for (const k of keys) {
      const existing = await db.select().from(entitlement).where(and(eq(entitlement.planId, pid), eq(entitlement.key, k)));
      if (existing.length === 0) {
        await db.insert(entitlement).values({ planId: pid, key: k, value: "true" });
      }
    }
    for (const [lk, lv] of Object.entries(limits[planName])) {
      const existing = await db.select().from(entitlement).where(and(eq(entitlement.planId, pid), eq(entitlement.key, lk)));
      if (existing.length === 0) {
        await db.insert(entitlement).values({ planId: pid, key: lk, value: lv });
      }
    }
  }

  const tenantDefs = [
    { name: "Delta Supply Co", slug: "delta-supply", region: "eu-central-1", plan: "Firm", status: "active", domain: "delta-supply.com" },
    { name: "Northwind Legal", slug: "northwind-legal", region: "us-east-1", plan: "Team", status: "trial", domain: "northwind-legal.com" },
    { name: "Acme Corp", slug: "acme-corp", region: "us-east-1", plan: "Enterprise", status: "active", domain: "acme.com" },
  ];
  for (const t of tenantDefs) {
    let [row] = await db.select().from(tenant).where(eq(tenant.slug, t.slug));
    if (!row) {
      [row] = await db.insert(tenant).values({ name: t.name, slug: t.slug, region: t.region, planId: planIds[t.plan], status: t.status }).returning();
      console.log("created tenant", row.name);
    }
    const [dom] = await db.select().from(tenantDomain).where(eq(tenantDomain.domain, t.domain));
    if (!dom) {
      await db.insert(tenantDomain).values({ tenantId: row.id, domain: t.domain, verifiedAt: new Date() });
    }
  }

  const [existingAudit] = await db.select().from(adminAudit).limit(1);
  if (!existingAudit) {
    await db.insert(adminAudit).values({
      actorId: "owner@harvey.ai",
      action: "tenant.created",
      targetType: "tenant",
      targetId: null,
      reason: "Initial seed",
      payload: { name: "Delta Supply Co" },
      traceId: crypto.randomUUID(),
    });
    console.log("created admin_audit sample");
  }

  // Models
  const modelDefs = [
    { id: "anthropic/claude-sonnet-4", provider: "anthropic", name: "Claude Sonnet 4", context: 200000, costIn: "3.00", costOut: "15.00", status: "ga", latencyClass: "standard" },
    { id: "openai/gpt-4o", provider: "openai", name: "GPT-4o", context: 128000, costIn: "2.50", costOut: "10.00", status: "ga", latencyClass: "standard" },
    { id: "anthropic/claude-haiku-3-5", provider: "anthropic", name: "Claude Haiku 3.5", context: 200000, costIn: "0.80", costOut: "4.00", status: "ga", latencyClass: "fast" },
  ];
  for (const m of modelDefs) {
    const [existing] = await db.select().from(model).where(eq(model.id, m.id));
    if (!existing) await db.insert(model).values(m);
  }
  const routingDefs = [
    { task: "reason", chain: ["anthropic/claude-sonnet-4", "openai/gpt-4o"] },
    { task: "extract", chain: ["anthropic/claude-haiku-3-5"] },
    { task: "draft", chain: ["anthropic/claude-sonnet-4"] },
    { task: "summarise", chain: ["anthropic/claude-haiku-3-5"] },
    { task: "verify", chain: ["anthropic/claude-sonnet-4"] },
  ];
  for (const r of routingDefs) {
    const [existing] = await db.select().from(routingRule).where(eq(routingRule.task, r.task));
    if (!existing) await db.insert(routingRule).values({ task: r.task, chain: r.chain });
  }

  // Connectors
  const connectorDefs = [
    { id: "slack", name: "Slack", kind: "API", scopes: ["channels:read", "chat:write"], status: "ga", partnerRef: "slack", globalEnabled: true },
    { id: "imanage", name: "iManage", kind: "API", scopes: ["documents:read"], status: "preview", partnerRef: "imanage", globalEnabled: true },
    { id: "mcp-custom", name: "Custom MCP", kind: "MCP", scopes: [], status: "ga", partnerRef: null, globalEnabled: true },
  ];
  for (const c of connectorDefs) {
    const [existing] = await db.select().from(connector).where(eq(connector.id, c.id));
    if (!existing) await db.insert(connector).values(c);
  }

  // Feature flags
  const [ff] = await db.select().from(featureFlag).where(eq(featureFlag.key, "new-agent-builder"));
  if (!ff) {
    await db.insert(featureFlag).values({ key: "new-agent-builder", scope: "global", enabled: false, rollout: 10, owner: "platform", expiresAt: null });
  }

  // Incident sample
  const [inc] = await db.select().from(incident).limit(1);
  if (!inc) {
    await db.insert(incident).values({ title: "Elevated model latency", severity: "minor", status: "resolved", banner: null, pauseNewRuns: false, resolvedAt: new Date() });
  }

  // Workspace connectors (firm Command Center)
  const [existingWc] = await db.select().from(workspaceConnector).where(eq(workspaceConnector.workspaceId, ws.id)).limit(1);
  if (!existingWc) {
    const wcDefs = [
      { name: "iManage", kind: "API", enabled: true, health: "healthy", authorisedUsers: "22 of 42" },
      { name: "NetDocuments", kind: "API", enabled: true, health: "healthy", authorisedUsers: "9 of 42" },
      { name: "SharePoint", kind: "API", enabled: true, health: "healthy", authorisedUsers: "14 of 42" },
      { name: "Notion", kind: "API", enabled: true, health: "degraded", authorisedUsers: "3 of 42" },
      { name: "Atlassian MCP", kind: "MCP", enabled: true, health: "healthy", authorisedUsers: "6 of 42" },
      { name: "Box", kind: "API", enabled: false, health: "down", authorisedUsers: "—" },
      { name: "EDGAR", kind: "API", enabled: false, health: "healthy", authorisedUsers: "—" },
    ];
    for (const c of wcDefs) {
      await db.insert(workspaceConnector).values({ workspaceId: ws.id, ...c });
    }
    console.log("created workspace connectors");
  }

  // Pending approval so the owner approve/decline flow is testable in the UI.
  const [existingApproval] = await db
    .select({ id: approval.id })
    .from(approval)
    .innerJoin(run, eq(approval.runId, run.id))
    .where(and(eq(run.workspaceId, ws.id), eq(approval.status, "pending")))
    .limit(1);
  if (!existingApproval) {
    let [wf] = await db.select().from(workflow).where(eq(workflow.workspaceId, ws.id)).limit(1);
    if (!wf) {
      [wf] = await db.insert(workflow).values({
        workspaceId: ws.id,
        name: "Draft client alert",
        definition: { steps: ["Retrieve", "Draft", "Review"] },
      }).returning();
    }
    const [r] = await db.insert(run).values({
      workspaceId: ws.id,
      kind: "workflow",
      refId: wf.id,
      status: "awaiting_approval",
    }).returning();
    await db.insert(approval).values({
      runId: r.id,
      action: "workflow.export_document",
      payload: { workflow: wf.name, reason: "Export draft client alert" },
      status: "pending",
    });
    console.log("created pending approval", r.id);
  }

  // Seed sample agents for the Agents workspace
  const seedAgents = [
    {
      name: "Diligence summariser",
      instructions: "Reads every document in a data room and drafts a diligence summary organised by workstream. Identify key obligations, termination provisions, and compliance flags.",
      status: "published",
      config: {
        description: "Reads every document in a data room and drafts a diligence summary organised by workstream.",
        icon: "pdf",
        runsCount: 128,
        lastRun: "2h ago",
        initials: "MT",
        shared: false,
        practiceArea: "Corporate",
      },
    },
    {
      name: "Clause extractor",
      instructions: "Pulls termination, liability and governing-law clauses out of a document set into a review table. Highlights uncapped liability and deviations from standard governing law.",
      status: "published",
      config: {
        description: "Pulls termination, liability and governing-law clauses out of a document set into a review table.",
        icon: "table",
        runsCount: 342,
        lastRun: "40m ago",
        initials: "MT",
        shared: false,
        practiceArea: "Commercial",
      },
    },
    {
      name: "Deposition prep",
      instructions: "Builds a witness prep pack from deposition transcripts, pleadings and prior testimony. Flags inconsistencies and timelines.",
      status: "published",
      config: {
        description: "Builds a witness prep pack from deposition transcripts, pleadings and prior testimony.",
        icon: "chat",
        runsCount: 57,
        lastRun: "Yesterday",
        initials: "AK",
        shared: false,
        practiceArea: "Litigation",
      },
    },
    {
      name: "Client alert drafter",
      instructions: "Turns a new judgment or filing into a client alert in the firm's house style. Focuses on practical implications for general counsels.",
      status: "draft",
      config: {
        description: "Turns a new judgment or filing into a client alert in the firm's house style.",
        icon: "alert",
        runsCount: 0,
        lastRun: "Not run yet",
        initials: "AK",
        shared: true,
        practiceArea: "Regulatory",
      },
    },
    {
      name: "Contract deviation check",
      instructions: "Compares incoming agreements against the firm playbook and flags departures clause by clause. Recommends standard fallback language.",
      status: "published",
      config: {
        description: "Compares incoming agreements against the firm playbook and flags departures clause by clause.",
        icon: "contract",
        runsCount: 96,
        lastRun: "3d ago",
        initials: "RS",
        shared: true,
        practiceArea: "Commercial",
      },
    },
    {
      name: "Filing tracker",
      instructions: "Watches court dockets for new filings in open matters and posts a daily digest of entries and scheduled hearings.",
      status: "published",
      config: {
        description: "Watches court dockets for new filings in open matters and posts a daily digest.",
        icon: "clock",
        runsCount: 1204,
        lastRun: "5d ago",
        initials: "RS",
        shared: true,
        paused: true,
        practiceArea: "Litigation",
      },
    },
  ];

  for (const a of seedAgents) {
    const [existing] = await db.select().from(agent).where(and(eq(agent.workspaceId, ws.id), eq(agent.name, a.name))).limit(1);
    if (!existing) {
      await db.insert(agent).values({
        workspaceId: ws.id,
        name: a.name,
        instructions: a.instructions,
        status: a.status,
        config: a.config,
        ownerId: demoUser.id,
        version: 1,
      });
      console.log("seeded agent:", a.name);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("seed failed:", err);
    process.exit(1);
  });