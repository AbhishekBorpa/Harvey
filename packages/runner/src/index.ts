import { and, eq } from "drizzle-orm";
import { run, runStep, workflow, agent } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { getProvider } from "@harvey/models";
import { executeTool } from "@harvey/tools";

export interface ExecuteRunOptions {
  db: DbClient;
}

/**
 * Execute a `run` row (workflow or agent). Updates run/run_step rows as it
 * goes. Idempotent: re-running a completed run returns immediately.
 */
export async function executeRun(db: DbClient, runId: string, opts: ExecuteRunOptions = { db }): Promise<void> {
  const { db: dbClient } = opts;
  const [r] = await dbClient.select().from(run).where(eq(run.id, runId));
  if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404);
  if (r.status !== "pending") return; // already processed

  await dbClient.update(run).set({ status: "running" }).where(eq(run.id, runId));

  try {
    if (r.kind === "workflow") {
      const [wf] = await dbClient.select().from(workflow).where(and(
        eq(workflow.id, r.refId as string),
        eq(workflow.workspaceId, r.workspaceId),
      ));
      if (!wf) throw new Error("workflow not found");
      const steps = (wf.definition as any)?.steps ?? [];
      let context = "";
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        await dbClient.insert(runStep).values({ runId, ord: i, name: step.name ?? `step-${i}`, status: "running" });
        const prompt = `${context}\n\nStep: ${step.description ?? step.name ?? step.id}`.trim();
        const provider = getProvider();
        const res = await provider.complete({
          model: "stub",
          messages: [{ role: "user", content: prompt }],
          maxTokens: 1000,
        });
        context = res.text;
      }
      await dbClient.insert(runStep).values({ runId, ord: steps.length, name: "done", status: "completed", output: { text: context } });
    } else if (r.kind === "agent") {
      const [ag] = await dbClient.select().from(agent).where(and(
        eq(agent.id, r.refId as string),
        eq(agent.workspaceId, r.workspaceId),
      ));
      if (!ag) throw new Error("agent not found");
      const provider = getProvider();
      const res = await provider.complete({
        model: "stub",
        messages: [
          { role: "system", content: ag.instructions },
          { role: "user", content: "Execute your instructions." },
        ],
      });
      await dbClient.insert(runStep).values({ runId, ord: 0, name: "agent-run", status: "completed", output: { text: res.text } });
    }
    await dbClient.update(run).set({ status: "completed" }).where(eq(run.id, runId));
  } catch (err) {
    logger.error({ runId, err }, "runner.executeRun failed");
    await dbClient.update(run).set({ status: "failed" }).where(eq(run.id, runId));
    throw err;
  }
}

export { executeTool };