import { describe, expect, it, vi } from "vitest";
import {
  DelegationDepthError,
  delegateToAgent,
  MAX_DELEGATION_DEPTH,
  orchestrateMultiAgentRun,
} from "../src/multi-agent";
import type { DbClient } from "@harvey/db";

describe("Multi-agent orchestration", () => {
  it("enforces MAX_DELEGATION_DEPTH", async () => {
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(async () => [{ id: "run-deep", workspaceId: "ws1", delegationDepth: MAX_DELEGATION_DEPTH }]),
        })),
      })),
    } as unknown as DbClient;

    await expect(
      delegateToAgent({
        db,
        workspaceId: "ws1",
        actorId: "u1",
        parentRunId: "run-deep",
        fromAgentId: "ag-1",
        toAgentId: "ag-2",
        task: "Review indemnity",
      }),
    ).rejects.toBeInstanceOf(DelegationDepthError);
  });

  it("dispatches parallel specialist agents and aggregates child costs", async () => {
    let childCounter = 0;
    let selectPhase = 0;
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => {
            selectPhase++;
            // Alternate between parentRun, targetAgent, spend-cap queries (3), finishedChild, lastStep
            const chain = {
              orderBy: vi.fn(() => ({
                limit: vi.fn(async () => [{ output: { text: "Specialist finding [1]" } }]),
              })),
              then: (resolve: (rows: unknown[]) => void) => {
                // Return non-empty rows for parentRun, targetAgent, finishedChild, and 0 for spend totals/caps
                const mod = (selectPhase - 1) % 6;
                if (mod === 0) return Promise.resolve([{ id: "parent-run", workspaceId: "ws1", delegationDepth: 0 }]).then(resolve);
                if (mod === 1) return Promise.resolve([{ id: "ag-spec", workspaceId: "ws1" }]).then(resolve);
                if (mod === 2 || mod === 3) return Promise.resolve([{ total: 0 }]).then(resolve);
                if (mod === 4) return Promise.resolve([]).then(resolve); // caps
                return Promise.resolve([{ id: "child-run", status: "completed", cost: 0.12 }]).then(resolve);
              },
            };
            return chain;
          }),
        })),
      })),
      insert: vi.fn(() => ({
        values: vi.fn(() => ({
          returning: vi.fn(async () => [{ id: `id-${++childCounter}` }]),
        })),
      })),
      update: vi.fn(() => ({
        set: vi.fn(() => ({
          where: vi.fn(async () => []),
        })),
      })),
    } as unknown as DbClient;

    const executeChildRun = vi.fn(async () => {});
    const res = await orchestrateMultiAgentRun({
      db,
      workspaceId: "ws1",
      actorId: "u1",
      parentRunId: "parent-run",
      parentAgentId: "ag-coord",
      delegateAgentIds: ["ag-1", "ag-2"],
      mode: "parallel",
      task: "Analyze deal risks",
      executeChildRun,
    });

    expect(executeChildRun).toHaveBeenCalledTimes(2);
    expect(res.handoffs).toHaveLength(2);
    expect(res.totalChildCostUsd).toBe(0.24);
  });
});
