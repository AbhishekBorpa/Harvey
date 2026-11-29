import { describe, expect, it, vi } from "vitest";
import { checkWorkspaceSpendCap, SpendCapExceededError } from "../src/spend-cap";
import type { DbClient } from "@harvey/db";

function buildMockDb(params: {
  dailyTotal: number;
  monthlyTotal: number;
  caps: Array<{ id: string; period: string; limitUsd: string; action: string; enabled: boolean }>;
}) {
  let selectCall = 0;
  return {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(async () => {
          selectCall++;
          if (selectCall === 1) return [{ total: params.dailyTotal }];
          if (selectCall === 2) return [{ total: params.monthlyTotal }];
          return params.caps;
        }),
      })),
    })),
    insert: vi.fn(() => ({
      values: vi.fn(async () => []),
    })),
  } as unknown as DbClient;
}

describe("checkWorkspaceSpendCap", () => {
  it("allows execution and returns warning when warn cap is exceeded", async () => {
    const db = buildMockDb({
      dailyTotal: 12.5,
      monthlyTotal: 40.0,
      caps: [{ id: "cap-1", period: "daily", limitUsd: "10.00", action: "warn", enabled: true }],
    });

    const res = await checkWorkspaceSpendCap({ db, workspaceId: "ws1", actorId: "u1" });
    expect(res.allowed).toBe(true);
    expect(res.warnings).toHaveLength(1);
  });

  it("throws SpendCapExceededError when stop cap is exceeded (including additionalSpendUsd)", async () => {
    const db = buildMockDb({
      dailyTotal: 9.8,
      monthlyTotal: 40.0,
      caps: [{ id: "cap-2", period: "daily", limitUsd: "10.00", action: "stop", enabled: true }],
    });

    await expect(
      checkWorkspaceSpendCap({
        db,
        workspaceId: "ws1",
        actorId: "u1",
        additionalSpendUsd: 0.25,
      }),
    ).rejects.toBeInstanceOf(SpendCapExceededError);
  });
});
