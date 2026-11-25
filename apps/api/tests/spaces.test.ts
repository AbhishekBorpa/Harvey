import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  document,
  matter,
  matterAcl,
  sharedSpaceApproval,
  sharedSpaceMember,
  sharedSpaceResource,
  user,
  workspace,
} from "@harvey/db";
import { eq } from "drizzle-orm";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  if (built) await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
});

async function login(email: string) {
  const response = await built.app.inject({
    method: "POST",
    url: "/auth/session",
    payload: { email },
  });
  const raw = response.headers["set-cookie"];
  return (Array.isArray(raw) ? raw[0] : raw)?.split(";")[0] ?? "";
}

async function seedSpace() {
  const [ws] = await db.insert(workspace).values({
    name: "Shared Space test",
    region: "eu-central-1",
  }).returning();
  const [owner] = await db.insert(user).values({
    workspaceId: ws.id,
    email: "owner@firm.com",
    name: "Owner",
    role: "owner",
    idpSubject: "stub|owner@firm.com",
  }).returning();
  const [manager] = await db.insert(user).values({
    workspaceId: ws.id,
    email: "manager@firm.com",
    name: "Manager",
    idpSubject: "stub|manager@firm.com",
  }).returning();
  const [matterRow] = await db.insert(matter).values({
    workspaceId: ws.id,
    name: "Matter",
    client: "Client",
    number: "SS-1",
  }).returning();
  await db.insert(matterAcl).values({
    matterId: matterRow.id,
    principalType: "user",
    principalId: owner.id,
    level: "manage",
  });

  const ownerCookie = await login(owner.email);
  const created = await built.app.inject({
    method: "POST",
    url: "/spaces",
    headers: { cookie: ownerCookie, "idempotency-key": "space-create-test" },
    payload: { name: "Client Space", matterId: matterRow.id },
  });
  expect(created.statusCode).toBe(201);
  const spaceId = created.json().space.id as string;
  await db.insert(sharedSpaceMember).values({
    spaceId,
    workspaceId: ws.id,
    principalUserId: manager.id,
    email: manager.email,
    name: manager.name,
    role: "admin",
    level: "manage",
    status: "active",
    invitedBy: owner.id,
    acceptedAt: new Date(),
  });
  return { ws, owner, manager, matter: matterRow, spaceId, ownerCookie, managerCookie: await login(manager.email) };
}

describe("Shared Space invitations", () => {
  it("requires independent approval, consumes a one-time link, and restricts guest routes", async () => {
    const { spaceId, ownerCookie, managerCookie } = await seedSpace();
    const invitation = await built.app.inject({
      method: "POST",
      url: `/spaces/${spaceId}/members`,
      headers: { cookie: ownerCookie, "idempotency-key": "space-invite-test" },
      payload: { email: "external@example.com", role: "guest", level: "view" },
    });
    expect(invitation.statusCode).toBe(201);
    const { member, approval, inviteToken } = invitation.json();
    expect(inviteToken).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    const [persistedMember] = await db.select().from(sharedSpaceMember).where(eq(sharedSpaceMember.id, member.id));
    expect(persistedMember.inviteTokenHash).not.toBe(inviteToken);
    expect(persistedMember.inviteTokenHash).toHaveLength(64);
    const ownerDetails = await built.app.inject({
      method: "GET",
      url: `/spaces/${spaceId}`,
      headers: { cookie: ownerCookie },
    });
    expect(ownerDetails.json().members.find((row: { id: string }) => row.id === member.id).inviteTokenHash).toBeUndefined();

    const replay = await built.app.inject({
      method: "POST",
      url: `/spaces/${spaceId}/members`,
      headers: { cookie: ownerCookie, "idempotency-key": "space-invite-test" },
      payload: { email: "external@example.com", role: "guest", level: "view" },
    });
    expect(replay.statusCode).toBe(409);
    expect(replay.json().inviteToken).toBeUndefined();

    const selfApproval = await built.app.inject({
      method: "POST",
      url: `/spaces/${spaceId}/approvals`,
      headers: { cookie: ownerCookie, "idempotency-key": "space-invite-self-approval" },
      payload: { approvalId: approval.id, decision: "approved" },
    });
    expect(selfApproval.statusCode).toBe(403);

    const approved = await built.app.inject({
      method: "POST",
      url: `/spaces/${spaceId}/approvals`,
      headers: { cookie: managerCookie, "idempotency-key": "space-invite-approval" },
      payload: { approvalId: approval.id, decision: "approved" },
    });
    expect(approved.statusCode).toBe(200);
    const unauthenticatedAcceptance = await built.app.inject({
      method: "POST",
      url: "/spaces/accept",
      payload: { token: inviteToken },
    });
    expect(unauthenticatedAcceptance.statusCode).toBe(200);
    const guestSessionId = unauthenticatedAcceptance.json().sessionId as string;
    expect(guestSessionId).toBeTruthy();

    const [guest] = await db.select().from(user).where(eq(user.email, "external@example.com"));
    expect(guest.role).toBe("guest");
    const [activeMembership] = await db.select().from(sharedSpaceMember).where(eq(sharedSpaceMember.id, member.id));
    expect(activeMembership.status).toBe("active");
    expect(activeMembership.inviteTokenHash).toBeNull();

    const details = await built.app.inject({
      method: "GET",
      url: `/spaces/${spaceId}`,
      headers: { cookie: `session=${guestSessionId}` },
    });
    expect(details.statusCode).toBe(200);
    expect(details.json().canManage).toBe(false);

    const createSpace = await built.app.inject({
      method: "POST",
      url: "/spaces",
      headers: { cookie: `session=${guestSessionId}`, "idempotency-key": "guest-space-create" },
      payload: { name: "Not allowed" },
    });
    expect(createSpace.statusCode).toBe(403);

    const replayAcceptance = await built.app.inject({
      method: "POST",
      url: "/spaces/accept",
      payload: { token: inviteToken },
    });
    expect(replayAcceptance.statusCode).toBe(404);
  });

  it("requires an existing firm user to authenticate as that same account", async () => {
    const { spaceId, ownerCookie, managerCookie } = await seedSpace();
    const [existing] = await db.insert(user).values({
      workspaceId: (await db.select().from(workspace))[0].id,
      email: "lawyer@firm.com",
      name: "Lawyer",
      idpSubject: "stub|lawyer@firm.com",
    }).returning();
    const invitation = await built.app.inject({
      method: "POST",
      url: `/spaces/${spaceId}/members`,
      headers: { cookie: ownerCookie, "idempotency-key": "existing-user-invite" },
      payload: { email: existing.email },
    });
    const { approval, inviteToken } = invitation.json();
    const approved = await built.app.inject({
      method: "POST",
      url: `/spaces/${spaceId}/approvals`,
      headers: { cookie: managerCookie, "idempotency-key": "existing-user-approval" },
      payload: { approvalId: approval.id, decision: "approved" },
    });
    expect(approved.statusCode).toBe(200);

    const anonymous = await built.app.inject({
      method: "POST",
      url: "/spaces/accept",
      payload: { token: inviteToken },
    });
    expect(anonymous.statusCode).toBe(401);

    const accepted = await built.app.inject({
      method: "POST",
      url: "/spaces/accept",
      headers: { cookie: await login(existing.email) },
      payload: { token: inviteToken },
    });
    expect(accepted.statusCode).toBe(200);
    const [member] = await db.select().from(sharedSpaceMember).where(eq(sharedSpaceMember.email, existing.email));
    expect(member.principalUserId).toBe(existing.id);
  });

  it("atomically activates a shared resource only after a different manager approves", async () => {
    const { ws, ownerCookie, managerCookie, matter: matterRow, spaceId } = await seedSpace();
    const [doc] = await db.insert(document).values({
      workspaceId: ws.id,
      matterId: matterRow.id,
      name: "privileged.pdf",
      mime: "application/pdf",
      size: 10,
      hash: "space-document-hash",
    }).returning();
    const shared = await built.app.inject({
      method: "POST",
      url: `/spaces/${spaceId}/resources`,
      headers: { cookie: ownerCookie, "idempotency-key": "space-resource-test" },
      payload: { resourceType: "document", resourceId: doc.id, level: "view" },
    });
    expect(shared.statusCode).toBe(201);
    const { resource, approval } = shared.json();
    expect(resource.status).toBe("pending");
    expect((await db.select().from(sharedSpaceApproval).where(eq(sharedSpaceApproval.id, approval.id)))[0].status).toBe("pending");

    const approved = await built.app.inject({
      method: "POST",
      url: `/spaces/${spaceId}/approvals`,
      headers: { cookie: managerCookie, "idempotency-key": "space-resource-approval" },
      payload: { approvalId: approval.id, decision: "approved" },
    });
    expect(approved.statusCode).toBe(200);
    const [persistedResource] = await db.select().from(sharedSpaceResource).where(eq(sharedSpaceResource.id, resource.id));
    const [persistedApproval] = await db.select().from(sharedSpaceApproval).where(eq(sharedSpaceApproval.id, approval.id));
    expect(persistedResource.status).toBe("approved");
    expect(persistedApproval.status).toBe("approved");
  });
});
