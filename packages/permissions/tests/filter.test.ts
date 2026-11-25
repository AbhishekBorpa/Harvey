import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  document,
  group,
  groupMember,
  matter,
  matterAcl,
  matterWall,
  sharedSpace,
  sharedSpaceMember,
  sharedSpaceResource,
  user,
  workspace,
} from "@harvey/db";
import { logger } from "@harvey/shared";
import { createTestDb, ensureTestDatabase, truncateAll } from "@harvey/testing";
import { can, filter } from "../src/index";

const db = createTestDb();

let wsA: string;
let wsB: string;
let alice: string;
let bob: string;
let m1: string;
let m2: string;
let m3: string;
let m4: string;
let d1: string;
let d2: string;
let d3: string;

beforeAll(async () => {
  await ensureTestDatabase();
});

beforeEach(async () => {
  await truncateAll(db);

  const [a] = await db
    .insert(workspace)
    .values({ name: "Workspace A", region: "eu-central-1" })
    .returning();
  const [b] = await db
    .insert(workspace)
    .values({ name: "Workspace B", region: "eu-central-1" })
    .returning();
  wsA = a.id;
  wsB = b.id;

  const [aliceRow] = await db
    .insert(user)
    .values({
      workspaceId: wsA,
      email: "alice@firm.com",
      name: "Alice",
      idpSubject: "stub|alice@firm.com",
    })
    .returning();
  const [bobRow] = await db
    .insert(user)
    .values({
      workspaceId: wsA,
      email: "bob@firm.com",
      name: "Bob",
      idpSubject: "stub|bob@firm.com",
    })
    .returning();
  alice = aliceRow.id;
  bob = bobRow.id;

  const [litigation] = await db
    .insert(group)
    .values({ workspaceId: wsA, name: "Litigation", source: "local" })
    .returning();
  await db.insert(groupMember).values({ groupId: litigation.id, userId: alice });

  const [m1Row] = await db
    .insert(matter)
    .values({ workspaceId: wsA, name: "M1", client: "C", number: "1" })
    .returning();
  const [m2Row] = await db
    .insert(matter)
    .values({ workspaceId: wsA, name: "M2", client: "C", number: "2" })
    .returning();
  const [m3Row] = await db
    .insert(matter)
    .values({ workspaceId: wsA, name: "M3", client: "C", number: "3" })
    .returning();
  const [m4Row] = await db
    .insert(matter)
    .values({ workspaceId: wsB, name: "M4", client: "C", number: "4" })
    .returning();
  m1 = m1Row.id;
  m2 = m2Row.id;
  m3 = m3Row.id;
  m4 = m4Row.id;

  // Alice: view on M1 directly, edit on M2 through the group, manage on M4
  // in another workspace (which must still be denied).
  await db.insert(matterAcl).values([
    { matterId: m1, principalType: "user", principalId: alice, level: "view" },
    { matterId: m2, principalType: "group", principalId: litigation.id, level: "edit" },
    { matterId: m4, principalType: "user", principalId: alice, level: "manage" },
  ]);

  const [d1Row] = await db
    .insert(document)
    .values({ workspaceId: wsA, matterId: m1, name: "d1.pdf", mime: "application/pdf", size: 1, hash: "h1" })
    .returning();
  const [d2Row] = await db
    .insert(document)
    .values({ workspaceId: wsA, matterId: m3, name: "d2.pdf", mime: "application/pdf", size: 1, hash: "h2" })
    .returning();
  const [d3Row] = await db
    .insert(document)
    .values({ workspaceId: wsA, matterId: m2, name: "d3.pdf", mime: "application/pdf", size: 1, hash: "h3" })
    .returning();
  d1 = d1Row.id;
  d2 = d2Row.id;
  d3 = d3Row.id;
});

function aliceFilter(resourceType: string, resourceIds: string[], action: "read" | "write") {
  return filter({
    db,
    logger,
    user: { id: alice, workspaceId: wsA },
    resourceType,
    resourceIds,
    action,
  });
}

describe("filter — matters", () => {
  it("returns only matters the user can read", async () => {
    const ids = await aliceFilter("matter", [], "read");
    expect(new Set(ids)).toEqual(new Set([m1, m2]));
  });

  it("requires edit or manage for write", async () => {
    const ids = await aliceFilter("matter", [], "write");
    expect(ids).toEqual([m2]);
  });

  it("never returns matters from another workspace", async () => {
    const ids = await aliceFilter("matter", [], "read");
    expect(ids).not.toContain(m4);
  });

  it("filters a requested id list instead of trusting it", async () => {
    const ids = await aliceFilter("matter", [m1, m3], "read");
    expect(ids).toEqual([m1]);
  });

  it("fails closed when the user has no ACL rows", async () => {
    const ids = await filter({
      db,
      logger,
      user: { id: bob, workspaceId: wsA },
      resourceType: "matter",
      resourceIds: [],
      action: "read",
    });
    expect(ids).toEqual([]);
  });
});

describe("filter — documents", () => {
  it("returns only documents inside a permitted matter", async () => {
    const ids = await aliceFilter("document", [], "read");
    expect(new Set(ids)).toEqual(new Set([d1, d3]));
  });

  it("does not return a document in a matter with no ACL", async () => {
    const ids = await aliceFilter("document", [d2], "read");
    expect(ids).toEqual([]);
  });
});

describe("filter — shared spaces", () => {
  it("grants only approved matter shares and still honors ethical walls", async () => {
    const [space] = await db.insert(sharedSpace).values({
      workspaceId: wsA,
      matterId: m3,
      name: "Guest workspace",
      ownerUserId: alice,
    }).returning();
    await db.insert(sharedSpaceMember).values({
      spaceId: space.id,
      workspaceId: wsA,
      principalUserId: bob,
      email: "bob@firm.com",
      role: "guest",
      level: "view",
      status: "active",
      invitedBy: alice,
    });
    const [resource] = await db.insert(sharedSpaceResource).values({
      spaceId: space.id,
      workspaceId: wsA,
      resourceType: "matter",
      resourceId: m3,
      level: "view",
      status: "approved",
      sharedBy: alice,
      approvedBy: alice,
      approvedAt: new Date(),
    }).returning();

    expect(await filter({
      db,
      logger,
      user: { id: bob, workspaceId: wsA },
      resourceType: "matter",
      resourceIds: [],
      action: "read",
    })).toContain(m3);
    expect(await filter({
      db,
      logger,
      user: { id: bob, workspaceId: wsA },
      resourceType: "document",
      resourceIds: [],
      action: "read",
    })).toContain(d2);

    await db.insert(matterWall).values({
      matterId: m3,
      principalType: "user",
      principalId: bob,
      reason: "Ethical wall",
    });
    expect(await filter({
      db,
      logger,
      user: { id: bob, workspaceId: wsA },
      resourceType: "matter",
      resourceIds: [m3],
      action: "read",
    })).toEqual([]);
    expect(await filter({
      db,
      logger,
      user: { id: bob, workspaceId: wsA },
      resourceType: "document",
      resourceIds: [d2],
      action: "read",
    })).toEqual([]);

    await db.update(sharedSpaceResource).set({ status: "pending" }).where(eq(sharedSpaceResource.id, resource.id));
    expect(await filter({
      db,
      logger,
      user: { id: bob, workspaceId: wsA },
      resourceType: "matter",
      resourceIds: [m3],
      action: "read",
    })).toEqual([]);
  });

  it("limits a direct document share to that document and its granted level", async () => {
    const [space] = await db.insert(sharedSpace).values({
      workspaceId: wsA,
      name: "Document share",
      ownerUserId: alice,
    }).returning();
    await db.insert(sharedSpaceMember).values({
      spaceId: space.id,
      workspaceId: wsA,
      principalUserId: bob,
      email: "bob@firm.com",
      role: "guest",
      level: "edit",
      status: "active",
      invitedBy: alice,
    });
    await db.insert(sharedSpaceResource).values({
      spaceId: space.id,
      workspaceId: wsA,
      resourceType: "document",
      resourceId: d1,
      level: "view",
      status: "approved",
      sharedBy: alice,
      approvedBy: alice,
      approvedAt: new Date(),
    });

    expect(await filter({
      db,
      logger,
      user: { id: bob, workspaceId: wsA },
      resourceType: "document",
      resourceIds: [],
      action: "read",
    })).toContain(d1);
    expect(await filter({
      db,
      logger,
      user: { id: bob, workspaceId: wsA },
      resourceType: "document",
      resourceIds: [d2],
      action: "read",
    })).toEqual([]);
    expect(await filter({
      db,
      logger,
      user: { id: bob, workspaceId: wsA },
      resourceType: "document",
      resourceIds: [d1],
      action: "write",
    })).toEqual([]);
  });
});

describe("filter — fail closed", () => {
  it("denies unknown resource types", async () => {
    expect(await aliceFilter("thread", [], "read")).toEqual([]);
  });

  it("returns nothing when the db is unavailable", async () => {
    const ids = await filter({
      db: undefined as never,
      logger,
      user: { id: alice, workspaceId: wsA },
      resourceType: "matter",
      resourceIds: [],
      action: "read",
    });
    expect(ids).toEqual([]);
  });
});

describe("can", () => {
  it("allows a read on a view-level matter", async () => {
    expect(
      await can({
        db,
        logger,
        user: { id: alice, workspaceId: wsA },
        action: "read",
        resource: { type: "matter", id: m1, workspaceId: wsA },
      }),
    ).toBe(true);
  });

  it("denies a write on a view-level matter", async () => {
    expect(
      await can({
        db,
        logger,
        user: { id: alice, workspaceId: wsA },
        action: "write",
        resource: { type: "matter", id: m1, workspaceId: wsA },
      }),
    ).toBe(false);
  });

  it("denies a matter with no ACL", async () => {
    expect(
      await can({
        db,
        logger,
        user: { id: alice, workspaceId: wsA },
        action: "read",
        resource: { type: "matter", id: m3, workspaceId: wsA },
      }),
    ).toBe(false);
  });

  it("denies a resource in another workspace even with an ACL row", async () => {
    expect(
      await can({
        db,
        logger,
        user: { id: alice, workspaceId: wsA },
        action: "read",
        resource: { type: "matter", id: m4, workspaceId: wsB },
      }),
    ).toBe(false);
  });

  it("fails closed without a db", async () => {
    expect(
      await can({
        db: undefined as never,
        logger,
        user: { id: alice, workspaceId: wsA },
        action: "read",
        resource: { type: "matter", id: m1, workspaceId: wsA },
      }),
    ).toBe(false);
  });
});
