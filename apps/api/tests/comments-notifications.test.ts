import { describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import { extractMentionTokens, commentsRoutes } from "../src/modules/comments/comments.routes";
import { notificationsRoutes } from "../src/modules/notifications/notifications.routes";
import * as permissions from "@harvey/permissions";
import type { DbClient } from "@harvey/db";

describe("extractMentionTokens", () => {
  it("extracts email and handle mentions", () => {
    expect(extractMentionTokens("Please review @alice@firm.com and @bob.jones on p. 4")).toEqual([
      "alice@firm.com",
      "bob.jones",
    ]);
  });
});

describe("commentsRoutes & notificationsRoutes", () => {
  it("notifies only @mentioned users who have permission on the matter", async () => {
    const insertedNotifications: Array<Record<string, unknown>> = [];
    let selectCall = 0;
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(async () => {
            selectCall++;
            if (selectCall === 1) {
              return [
                {
                  id: "00000000-0000-0000-0000-000000000010",
                  workspaceId: "ws1",
                  matterId: "00000000-0000-0000-0000-000000000020",
                  name: "SPA.pdf",
                  currentVersion: 1,
                },
              ];
            }
            return [
              { id: "u-alice", email: "alice@firm.com", name: "Alice" },
              { id: "u-walled", email: "walled@firm.com", name: "Walled User" },
            ];
          }),
        })),
      })),
      insert: vi.fn(() => ({
        values: vi.fn((vals: Record<string, unknown>) => {
          if (vals["kind"] === "mention") insertedNotifications.push(vals);
          return {
            returning: vi.fn(async () => [{ id: "c1", ...vals }]),
          };
        }),
      })),
    } as unknown as DbClient;

    vi.spyOn(permissions, "can").mockImplementation(async (opts) => {
      return opts.user.id === "u-author" || opts.user.id === "u-alice";
    });

    const app = Fastify();
    app.addHook("preHandler", async (req) => {
      req.session = { userId: "u-author", workspaceId: "ws1", role: "member", region: "us" } as typeof req.session;
    });
    await app.register(commentsRoutes, { prefix: "/comments", db });

    const res = await app.inject({
      method: "POST",
      url: "/comments",
      payload: {
        document_id: "00000000-0000-0000-0000-000000000010",
        page: 3,
        body: "Checking indemnity cap with @alice@firm.com and @walled@firm.com",
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().comment.mentions).toEqual(["u-alice"]);
    expect(insertedNotifications).toHaveLength(1);
    expect(insertedNotifications[0]?.["userId"]).toBe("u-alice");
  });

  it("marks a notification as read for the owning user", async () => {
    const db = {
      update: vi.fn(() => ({
        set: vi.fn(() => ({
          where: vi.fn(() => ({
            returning: vi.fn(async () => [{ id: "n1", readAt: new Date() }]),
          })),
        })),
      })),
    } as unknown as DbClient;

    const app = Fastify();
    app.addHook("preHandler", async (req) => {
      req.session = { userId: "u-alice", workspaceId: "ws1", role: "member", region: "us" } as typeof req.session;
    });
    await app.register(notificationsRoutes, { prefix: "/notifications", db });

    const res = await app.inject({ method: "POST", url: "/notifications/n1/read" });
    expect(res.statusCode).toBe(200);
    expect(res.json().notification.id).toBe("n1");
  });
});
