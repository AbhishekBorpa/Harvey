import { describe, expect, it, vi } from "vitest";
import { withWorkspaceRls, type DbClient } from "../src/client";

describe("withWorkspaceRls", () => {
  it("rejects non-UUID workspace IDs before starting a transaction", async () => {
    const db = { transaction: vi.fn() } as unknown as DbClient;
    await expect(withWorkspaceRls(db, "not-a-uuid", async () => "ok")).rejects.toThrow(
      /invalid workspaceId/,
    );
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it("sets app.current_workspace_id and optional role inside a transaction", async () => {
    const execute = vi.fn().mockResolvedValue(undefined);
    const db = {
      transaction: vi.fn().mockImplementation(async (cb: (tx: { execute: typeof execute }) => Promise<unknown>) =>
        cb({ execute }),
      ),
    } as unknown as DbClient;

    const result = await withWorkspaceRls(
      db,
      "11111111-1111-4111-8111-111111111111",
      async () => "scoped-result",
      { role: "app_user" },
    );

    expect(result).toBe("scoped-result");
    expect(execute).toHaveBeenCalledTimes(2);
  });
});
