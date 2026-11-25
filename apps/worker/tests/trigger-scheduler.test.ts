import { describe, expect, it, vi } from "vitest";
import {
  scheduleTriggerJob,
  removeTriggerJob,
  dispatchTrigger,
  dispatchEventTriggers,
} from "../src/handlers/trigger-scheduler";

describe("trigger scheduler unit tests", () => {
  it("registers a repeatable cron job on a BullMQ queue", async () => {
    const queueMock = {
      getRepeatableJobs: vi.fn().mockResolvedValue([]),
      removeRepeatableByKey: vi.fn().mockResolvedValue(true),
      add: vi.fn().mockResolvedValue({ id: "job-1" }),
    };

    await scheduleTriggerJob(queueMock as any, {
      id: "trig-123",
      schedule: "0 9 * * 1",
    });

    expect(queueMock.add).toHaveBeenCalledWith(
      "dispatch-trigger",
      { triggerId: "trig-123" },
      {
        jobId: "trig-123",
        repeat: { pattern: "0 9 * * 1" },
      },
    );
  });

  it("removes repeatable jobs matching the trigger id", async () => {
    const queueMock = {
      getRepeatableJobs: vi.fn().mockResolvedValue([
        { id: "trig-123", key: "dispatch-trigger:::0 9 * * 1:trig-123" },
        { id: "other", key: "dispatch-trigger:::0 9 * * 1:other" },
      ]),
      removeRepeatableByKey: vi.fn().mockResolvedValue(true),
    };

    await removeTriggerJob(queueMock as any, "trig-123");

    expect(queueMock.removeRepeatableByKey).toHaveBeenCalledWith("dispatch-trigger:::0 9 * * 1:trig-123");
    expect(queueMock.removeRepeatableByKey).not.toHaveBeenCalledWith("dispatch-trigger:::0 9 * * 1:other");
  });

  it("dispatches a trigger creating an awaiting-approval run and pending approval gate", async () => {
    const fakeTrigger = {
      id: "trig-1",
      agentId: "agent-1",
      kind: "schedule",
      schedule: "0 9 * * *",
      enabled: true,
    };
    const fakeAgent = {
      id: "agent-1",
      workspaceId: "ws-1",
      name: "Summary Agent",
      ownerId: "user-1",
      status: "published",
    };

    const insertedRun = { id: "run-100", status: "awaiting_approval" };
    const insertedApproval = { id: "appr-200", status: "pending" };

    const dbMock: any = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockImplementation(() => {
            // first query is trigger, second query is agent
            if (dbMock.select.mock.calls.length === 1) return Promise.resolve([fakeTrigger]);
            return Promise.resolve([fakeAgent]);
          }),
        }),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockImplementation(() => {
            if (dbMock.insert.mock.calls.length === 1) return Promise.resolve([insertedRun]);
            return Promise.resolve([insertedApproval]);
          }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
        }),
      }),
    };

    const res = await dispatchTrigger(dbMock, { triggerId: "trig-1" });
    expect(res).toEqual({ runId: "run-100", approvalId: "appr-200" });
    // run + approval + audit_event
    expect(dbMock.insert).toHaveBeenCalledTimes(3);
  });

  it("skips dispatch if trigger is disabled", async () => {
    const disabledTrigger = {
      id: "trig-off",
      agentId: "agent-1",
      enabled: false,
    };

    const dbMock: any = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([disabledTrigger]),
        }),
      }),
    };

    const res = await dispatchTrigger(dbMock, { triggerId: "trig-off" });
    expect(res).toBeNull();
  });
});
