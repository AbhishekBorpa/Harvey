import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { group, groupMember, user, workspace, matter, matterAcl, matterWall } from "@harvey/db";
import { logger } from "@harvey/shared";
import { createTestDb, ensureTestDatabase, truncateAll } from "@harvey/testing";
import { can, filter } from "../src/index";

const db = createTestDb();
let wsA: string;
let alice: string;
let bob: string;
let walledM: string;

beforeAll(async () => { await ensureTestDatabase(); });

beforeEach(async () => {
  await truncateAll(db);
  const [a] = await db.insert(workspace).values({ name: "W", region: "us-east-1" }).returning();
  wsA = a.id;
  const [aliceRow] = await db.insert(user).values({ workspaceId: wsA, email: "alice@firm.com", name: "Alice", idpSubject: "s|alice" }).returning();
  const [bobRow] = await db.insert(user).values({ workspaceId: wsA, email: "bob@firm.com", name: "Bob", idpSubject: "s|bob" }).returning();
  alice = aliceRow.id; bob = bobRow.id;
  const [gl] = await db.insert(group).values({ workspaceId: wsA, name: "Litigation", source: "local", leaderUserId: alice }).returning();
  await db.insert(groupMember).values({ groupId: gl.id, userId: bob });
});

describe("group leader", () => {
  it("records the group leader", async () => {
    const rows = await db.select().from(group).where(eq(group.workspaceId, wsA));
    expect(rows[0].leaderUserId).toBe(alice);
  });
});

describe("ethical walls", () => {
  beforeEach(async () => {
    const [m] = await db.insert(matter).values({ workspaceId: wsA, name: "Walled", client: "C", number: "9" }).returning();
    walledM = m.id;
    await db.insert(matterAcl).values({ matterId: m.id, principalType: "user", principalId: alice, level: "manage" });
    await db.insert(matterWall).values({ matterId: m.id, principalType: "user", principalId: alice, reason: "Confidential" });
  });

  it("denies the walled matter to the blocked user", async () => {
    const ids = await filter({ db, logger, user: { id: alice, workspaceId: wsA }, resourceType: "matter", resourceIds: [], action: "read" });
    expect(ids).not.toContain(walledM);
  });

  it("denies the walled matter via can()", async () => {
    expect(await can({ db, logger, user: { id: alice, workspaceId: wsA }, action: "read", resource: { type: "matter", id: walledM, workspaceId: wsA } })).toBe(false);
  });
});
