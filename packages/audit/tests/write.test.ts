import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { auditEvent, user, workspace } from "@harvey/db";
import { logger } from "@harvey/shared";
import { createTestDb, ensureTestDatabase, truncateAll } from "@harvey/testing";
import { write } from "../src/write";

const db = createTestDb();

let workspaceId: string;
let actorId: string;

beforeAll(async () => {
  await ensureTestDatabase();
});

beforeEach(async () => {
  await truncateAll(db);

  const [ws] = await db
    .insert(workspace)
    .values({ name: "Audit Test", region: "eu-central-1" })
    .returning();
  const [actor] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "actor@firm.com",
      name: "Actor",
      idpSubject: "stub|actor@firm.com",
    })
    .returning();
  workspaceId = ws.id;
  actorId = actor.id;
});

describe("audit.write", () => {
  it("inserts one append-only row carrying the trace id", async () => {
    await write({
      db,
      logger,
      event: {
        workspaceId,
        actorId,
        action: "matter.created",
        resourceType: "matter",
        traceId: "trace-123",
        payload: { name: "Delta Supply" },
      },
    });

    const rows = await db.select().from(auditEvent);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      workspaceId,
      actorId,
      action: "matter.created",
      resourceType: "matter",
      traceId: "trace-123",
      payload: { name: "Delta Supply" },
    });
  });

  it("throws instead of dropping the event when the db is unavailable", async () => {
    await expect(
      write({
        db: undefined as never,
        logger,
        event: {
          workspaceId,
          action: "matter.created",
          resourceType: "matter",
          traceId: "trace-456",
        },
      }),
    ).rejects.toThrow();
  });
});
