/**
 * Dev seed — idempotent. Safe to re-run.
 *   pnpm --filter @harvey/db seed
 *
 * Creates one workspace, one demo user and one matter with a manage-level
 * matter_acl row. The demo user's email is demo@firm.com (stub IdP login).
 */
import { config as loadDotenv } from "dotenv";
import { and, eq } from "drizzle-orm";
import { createDbClient } from "../src/client";
import { matter, matterAcl, user, workspace } from "../src/schema";

// tsx runs with cwd = packages/db; load the repo-root .env.
loadDotenv({ path: "../../.env" });

const connectionString =
  process.env.DATABASE_URL ?? "postgres://harvey:harvey@localhost:5433/harvey";

const db = createDbClient(connectionString);

async function main() {
  // Workspace
  let [ws] = await db
    .select()
    .from(workspace)
    .where(eq(workspace.name, "Harvey Dev Workspace"));
  if (!ws) {
    [ws] = await db
      .insert(workspace)
      .values({ name: "Harvey Dev Workspace", region: "eu-central-1" })
      .returning();
    console.log("created workspace", ws.id);
  } else {
    console.log("workspace exists", ws.id);
  }

  // Demo user (stub IdP)
  let [demoUser] = await db
    .select()
    .from(user)
    .where(and(eq(user.workspaceId, ws.id), eq(user.email, "demo@firm.com")));
  if (!demoUser) {
    [demoUser] = await db
      .insert(user)
      .values({
        workspaceId: ws.id,
        email: "demo@firm.com",
        name: "Demo Partner",
        status: "active",
        idpSubject: "stub|demo@firm.com",
      })
      .returning();
    console.log("created user", demoUser.id);
  } else {
    console.log("user exists", demoUser.id);
  }

  // Matter
  let [demoMatter] = await db
    .select()
    .from(matter)
    .where(and(eq(matter.workspaceId, ws.id), eq(matter.number, "1042-DS")));
  if (!demoMatter) {
    [demoMatter] = await db
      .insert(matter)
      .values({
        workspaceId: ws.id,
        name: "Delta Supply",
        client: "Delta Holdings Ltd",
        number: "1042-DS",
        status: "active",
        leadUserId: demoUser.id,
      })
      .returning();
    console.log("created matter", demoMatter.id);
  } else {
    console.log("matter exists", demoMatter.id);
  }

  // matter_acl — demo user manages the matter
  const [acl] = await db
    .select()
    .from(matterAcl)
    .where(
      and(
        eq(matterAcl.matterId, demoMatter.id),
        eq(matterAcl.principalType, "user"),
        eq(matterAcl.principalId, demoUser.id),
      ),
    );
  if (!acl) {
    await db.insert(matterAcl).values({
      matterId: demoMatter.id,
      principalType: "user",
      principalId: demoUser.id,
      level: "manage",
    });
    console.log("created matter_acl (user, manage)");
  } else {
    console.log("matter_acl exists");
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("seed failed:", err);
    process.exit(1);
  });
