import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { approval, run, runStep, workflow, agent } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { completeWithFallback } from "@harvey/models";
import { executeTool, getTool, listTools } from "@harvey/tools";
import { search } from "@harvey/retrieval";
import { audit, AuditAction } from "@harvey/audit";
import { checkWorkspaceSpendCap } from "./spend-cap";
import { runControlFlowStep, type WorkflowStepDef } from "./workflow-control";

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
  if (r.status !== "pending") return; // already processed (completed, failed, cancelled, running)

  if (process.env["NODE_ENV"] === "production" &&
      !process.env["ANTHROPIC_API_KEY"] &&
      !process.env["OPENAI_API_KEY"]) {
    await dbClient.update(run).set({
      status: "failed",
      error: "Model provider is not configured",
      finishedAt: new Date(),
    }).where(eq(run.id, r.id));
    throw new Error("Model provider is not configured");
  }

  const [gate] = await dbClient.select().from(approval).where(and(
    eq(approval.runId, r.id),
    eq(approval.status, "approved"),
  ));
  if (!gate) {
    await dbClient.update(run).set({
      status: "awaiting_approval",
      error: "Run requires human approval before execution",
    }).where(eq(run.id, r.id));
    throw new AppError(ErrorCode.CONFLICT, "Run requires approval", 409);
  }

  const traceId = crypto.randomUUID();
  const actorId = gate.decidedBy ?? "";
  await checkWorkspaceSpendCap({ db: dbClient, workspaceId: r.workspaceId, actorId, traceId });
  await dbClient.update(run).set({ status: "running" }).where(eq(run.id, runId));
  let totalCostUsd = 0;
  await audit({
    db: dbClient,
    logger,
    event: {
      workspaceId: r.workspaceId,
      actorId,
      action: r.kind === "workflow" ? AuditAction.WORKFLOW_RUN_STARTED : AuditAction.AGENT_RUN_STARTED,
      resourceType: "run",
      resourceId: runId,
      traceId,
      payload: { kind: r.kind, ref_id: r.refId },
    },
  });

  try {
    if (r.kind === "workflow") {
      const [wf] = await dbClient.select().from(workflow).where(and(
        eq(workflow.id, r.refId as string),
        eq(workflow.workspaceId, r.workspaceId),
      ));
      if (!wf) throw new Error("workflow not found");

      const payload = (gate.payload as Record<string, unknown>) ?? {};
      const matterId = typeof payload["matter_id"] === "string" ? payload["matter_id"] : undefined;
      const documentIds = Array.isArray(payload["document_ids"]) ? (payload["document_ids"] as string[]) : undefined;
      const customInput = typeof payload["input"] === "string" ? payload["input"] : undefined;
      const parameters = typeof payload["parameters"] === "object" && payload["parameters"] !== null
        ? (payload["parameters"] as Record<string, unknown>)
        : undefined;

      const steps = ((wf.definition as any)?.steps ?? []) as Array<Record<string, any>>;
      let context = customInput ? `Initial input:\n${customInput}` : "";

      if (steps.length === 0) {
        await dbClient.insert(runStep).values({
          runId,
          ord: 0,
          name: "summary",
          status: "completed",
          input: { message: "Workflow definition contains no steps." },
          output: { text: "Workflow completed with no operational steps defined.", citations: [] },
          finishedAt: new Date(),
        });
      }

      for (let i = 0; i < steps.length; i++) {
        // Check for cancellation before executing step
        const [currentRun] = await dbClient.select({ status: run.status }).from(run).where(eq(run.id, runId));
        if (currentRun?.status === "cancelled") {
          return;
        }

        const step = steps[i] as WorkflowStepDef;
        const stepName = typeof step["name"] === "string" ? step["name"] : `step-${i}`;
        const stepDesc = typeof step["description"] === "string" ? step["description"] : undefined;
        const stepId = typeof step["id"] === "string" ? step["id"] : undefined;
        const toolName = typeof step["tool"] === "string" ? step["tool"] : undefined;
        const stepKind = step.kind;

        // If step already completed prior to a pause/resume, keep its output and continue
        const [existingStep] = await dbClient
          .select()
          .from(runStep)
          .where(and(eq(runStep.runId, r.id), eq(runStep.ord, i)));

        if (existingStep && existingStep.status === "completed") {
          const out = existingStep.output as Record<string, unknown> | null;
          if (out && typeof out["text"] === "string") {
            context = out["text"];
          }
          continue;
        }

        if (stepKind === "condition" || stepKind === "parallel" || stepKind === "loop") {
          const ctrlRes = await runControlFlowStep({
            step,
            context,
            parameters,
            documentIds,
            runLeaf: async (leaf, leafCtx, leafParams) => {
              if (leaf.tool) {
                const leafTool = getTool(leaf.tool);
                if (!leafTool) throw new Error(`Unknown tool "${leaf.tool}" in control-flow step`);
                const out = await leafTool.execute({
                  db: dbClient,
                  user: { id: actorId, workspaceId: r.workspaceId },
                  args: { ...(leaf.args ?? {}), matterId, ...(leafParams ?? {}) },
                  traceId,
                  runId,
                });
                return out.output;
              }
              await checkWorkspaceSpendCap({
                db: dbClient,
                workspaceId: r.workspaceId,
                actorId,
                traceId,
                additionalSpendUsd: totalCostUsd,
              });
              const leafRes = await completeWithFallback({
                task: "agent_step",
                messages: [
                  {
                    role: "user",
                    content: `${leaf.description ?? leaf.name ?? "Analyze"}\n\nParameters: ${JSON.stringify(leafParams ?? {})}\n\nContext:\n${leafCtx}`,
                  },
                ],
                maxTokens: 1000,
              });
              totalCostUsd += leafRes.costUsd;
              return leafRes.text;
            },
          });
          context = ctrlRes.context;
          await dbClient.insert(runStep).values({
            runId,
            ord: i,
            name: stepName,
            status: "completed",
            input: { kind: stepKind },
            output: {
              text: context,
              branchTaken: ctrlRes.branchTaken ?? null,
              iterations: ctrlRes.iterations ?? null,
            },
            finishedAt: new Date(),
          });
          continue;
        }

        if (toolName) {
          const toolDef = getTool(toolName);
          if (!toolDef) {
            throw new Error(`Unknown tool "${toolName}" specified in step "${stepName}"`);
          }

          const rawArgs = typeof step["args"] === "object" && step["args"] !== null
            ? (step["args"] as Record<string, unknown>)
            : {};
          const toolArgs: Record<string, unknown> = {
            ...rawArgs,
            matterId: matterId ?? (step["matterId"] as string) ?? rawArgs["matterId"],
            title: step["title"] ?? rawArgs["title"] ?? `${stepName}.md`,
            content: step["content"] ?? rawArgs["content"] ?? context,
            tableId: step["tableId"] ?? rawArgs["tableId"],
            rowId: step["rowId"] ?? rawArgs["rowId"],
            columnId: step["columnId"] ?? rawArgs["columnId"],
            value: step["value"] ?? rawArgs["value"] ?? context,
          };

          // If tool is mutating, check for explicit human approval gate
          if (toolDef.isMutating) {
            const [stepGate] = await dbClient
              .select()
              .from(approval)
              .where(and(
                eq(approval.runId, runId),
                eq(approval.action, `tool:${toolName}`),
              ));

            if (!stepGate || stepGate.status === "pending") {
              if (!stepGate) {
                await dbClient.insert(approval).values({
                  runId,
                  action: `tool:${toolName}`,
                  payload: {
                    tool: toolName,
                    stepOrd: i,
                    stepName,
                    args: toolArgs,
                    description: `Approval required to execute mutating tool "${toolName}" in step "${stepName}".`,
                  },
                  status: "pending",
                });
              }

              await dbClient.update(run).set({
                status: "awaiting_approval",
                error: `Run paused: tool "${toolName}" requires human approval before proceeding.`,
              }).where(eq(run.id, runId));

              if (existingStep) {
                await dbClient.update(runStep).set({
                  status: "awaiting_approval",
                  input: { tool: toolName, args: toolArgs },
                }).where(and(eq(runStep.runId, runId), eq(runStep.ord, i)));
              } else {
                await dbClient.insert(runStep).values({
                  runId,
                  ord: i,
                  name: stepName,
                  status: "awaiting_approval",
                  input: { tool: toolName, args: toolArgs },
                });
              }

              await audit({
                db: dbClient,
                logger,
                event: {
                  workspaceId: r.workspaceId,
                  actorId,
                  action: AuditAction.TOOL_CALL,
                  resourceType: "run_step",
                  resourceId: runId,
                  traceId,
                  payload: { tool: toolName, status: "awaiting_approval", step: i },
                },
              });

              return; // Pause execution until user approves gate
            }

            if (stepGate.status === "rejected") {
              throw new Error(`Execution halted: tool "${toolName}" was rejected by user`);
            }
          }

          // Execute tool with invoking/approving user identity
          if (!existingStep) {
            await dbClient.insert(runStep).values({
              runId,
              ord: i,
              name: stepName,
              status: "running",
              input: { tool: toolName, args: toolArgs },
            });
          } else {
            await dbClient.update(runStep).set({
              status: "running",
            }).where(and(eq(runStep.runId, runId), eq(runStep.ord, i)));
          }

          const toolResult = await toolDef.execute({
            db: dbClient,
            user: { id: gate.decidedBy ?? "", workspaceId: r.workspaceId },
            args: toolArgs,
            traceId,
            runId,
          });

          if (!toolResult.ok) {
            throw new Error(`Tool "${toolName}" failed: ${toolResult.output}`);
          }

          context = `${context}\n\n[Tool ${toolName} output]:\n${toolResult.output}`;
          await dbClient.update(runStep).set({
            status: "completed",
            output: {
              text: toolResult.output,
              data: toolResult.data ?? null,
              citations: toolResult.citations ?? [],
            },
            finishedAt: new Date(),
          }).where(and(
            eq(runStep.runId, r.id),
            eq(runStep.ord, i),
          ));
          continue;
        }

        if (!existingStep) {
          await dbClient.insert(runStep).values({
            runId,
            ord: i,
            name: stepName,
            status: "running",
            input: {
              ...step,
              matterId: matterId ?? null,
              documentIds: documentIds ?? null,
              parameters: parameters ?? null,
            },
          });
        } else {
          await dbClient.update(runStep).set({
            status: "running",
          }).where(and(eq(runStep.runId, runId), eq(runStep.ord, i)));
        }

        const stepQuery = [stepDesc, stepName, stepId, customInput].filter(Boolean).join(" ");
        let retrieved = await search({
          db: dbClient,
          logger,
          user: { id: gate.decidedBy ?? "", workspaceId: r.workspaceId },
          matterId,
          query: stepQuery || "summary",
          limit: 8,
        });

        if (documentIds && documentIds.length > 0) {
          const docSet = new Set(documentIds);
          retrieved = retrieved.filter((chunk) => docSet.has(chunk.documentId));
        }

        if (retrieved.length === 0) {
          await dbClient.update(runStep).set({
            status: "completed",
            output: {
              text: "No relevant documents found within your permitted scope to address this step.",
              citations: [],
            },
            finishedAt: new Date(),
          }).where(and(
            eq(runStep.runId, r.id),
            eq(runStep.ord, i),
          ));
          context = `${context}\n\nStep ${stepName}: No relevant documents found.`;
          continue;
        }

        const sourceContext = retrieved.map((row, index) =>
          `[${index + 1}] ${row.documentName}, page ${row.page}: ${row.text}`,
        ).join("\n");

        const prompt = [
          context ? `Previous context:\n${context}` : "",
          parameters ? `Parameters: ${JSON.stringify(parameters)}` : "",
          `Step: ${stepDesc ?? stepName}`,
          `Sources:\n${sourceContext}`,
          "Answer only from the sources. Cite supported claims with [n]. If sources do not support the claim, do not assert it.",
        ].filter(Boolean).join("\n\n");

        await checkWorkspaceSpendCap({
          db: dbClient,
          workspaceId: r.workspaceId,
          actorId,
          traceId,
          additionalSpendUsd: totalCostUsd,
        });
        const res = await completeWithFallback({
          task: "agent_step",
          messages: [{ role: "user", content: prompt }],
          maxTokens: 1000,
        });
        totalCostUsd += res.costUsd;

        const citations = [...res.text.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1]));
        const valid = new Set(retrieved.map((_, index) => index + 1));
        if (citations.length === 0 || citations.some((index) => !valid.has(index))) {
          throw new Error(`Workflow step "${stepName}" output did not carry supported citations`);
        }

        context = res.text;
        await dbClient.update(runStep).set({
          status: "completed",
          output: {
            text: res.text,
            citations: retrieved.map((row, index) => ({
              index: index + 1,
              documentId: row.documentId,
              documentName: row.documentName,
              page: row.page,
              version: row.version,
              snippet: row.text.slice(0, 120),
            })),
          },
          finishedAt: new Date(),
        }).where(and(
          eq(runStep.runId, r.id),
          eq(runStep.ord, i),
        ));
      }

      if (steps.length > 0) {
        await dbClient.insert(runStep).values({
          runId,
          ord: steps.length,
          name: "done",
          status: "completed",
          output: { text: context },
          finishedAt: new Date(),
        });
      }
    } else if (r.kind === "agent") {
      const [ag] = await dbClient.select().from(agent).where(and(
        eq(agent.id, r.refId as string),
        eq(agent.workspaceId, r.workspaceId),
      ));
      if (!ag) throw new Error("agent not found");

      const payload = (gate.payload as Record<string, unknown>) ?? {};
      const matterId = typeof payload["matter_id"] === "string" ? payload["matter_id"] : undefined;
      const documentIds = Array.isArray(payload["document_ids"]) ? (payload["document_ids"] as string[]) : undefined;
      const customInput = typeof payload["input"] === "string" ? payload["input"] : undefined;
      const parameters = typeof payload["parameters"] === "object" && payload["parameters"] !== null
        ? (payload["parameters"] as Record<string, unknown>)
        : undefined;

      const searchQuery = [customInput, ag.instructions].filter(Boolean).join(" ") || "summary";
      const retrievalLimit = typeof (ag.config as Record<string, unknown>)?.["retrievalLimit"] === "number"
        ? ((ag.config as Record<string, unknown>)["retrievalLimit"] as number)
        : 8;

      let retrieved = await search({
        db: dbClient,
        logger,
        user: { id: gate.decidedBy ?? "", workspaceId: r.workspaceId },
        matterId,
        query: searchQuery,
        limit: retrievalLimit,
      });

      if (documentIds && documentIds.length > 0) {
        const docSet = new Set(documentIds);
        retrieved = retrieved.filter((chunk) => docSet.has(chunk.documentId));
      }

      await dbClient.insert(runStep).values({
        runId,
        ord: 0,
        name: "retrieval",
        status: "completed",
        input: {
          query: searchQuery,
          matterId: matterId ?? null,
          documentIds: documentIds ?? null,
        },
        output: {
          chunksCount: retrieved.length,
          documents: [...new Set(retrieved.map((c) => c.documentName))],
        },
        finishedAt: new Date(),
      });

        let agentOutputText = "";
        if (retrieved.length === 0) {
          agentOutputText = "No relevant documents found within your permitted scope to address this request.";
          await dbClient.insert(runStep).values({
            runId,
            ord: 1,
            name: "agent-run",
            status: "completed",
            output: {
              text: agentOutputText,
              citations: [],
            },
            finishedAt: new Date(),
          });
        } else {
          const sourceContext = retrieved.map((row, index) =>
            `[${index + 1}] ${row.documentName}, page ${row.page}: ${row.text}`,
          ).join("\n");

          const systemPrompt = [
            ag.instructions,
            parameters ? `Parameters: ${JSON.stringify(parameters)}` : "",
            "Answer only from the sources below. Cite factual claims with [n]. If sources do not support the claim, do not assert it.",
          ].filter(Boolean).join("\n\n");

          const userPrompt = [
            customInput ? `Request: ${customInput}` : "",
            `Sources:\n${sourceContext}`,
            "Execute your instructions.",
          ].filter(Boolean).join("\n\n");

          await checkWorkspaceSpendCap({
            db: dbClient,
            workspaceId: r.workspaceId,
            actorId,
            traceId,
            additionalSpendUsd: totalCostUsd,
          });
          const preferredModel = (ag.config as { model?: string } | null)?.model;
          const res = await completeWithFallback({
            task: "agent_step",
            preferredModel,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          });
          totalCostUsd += res.costUsd;

          const citations = [...res.text.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1]));
          const valid = new Set(retrieved.map((_, index) => index + 1));
          if (citations.length === 0 || citations.some((index) => !valid.has(index))) {
            throw new Error("Agent output did not carry supported citations");
          }

          agentOutputText = res.text;
          await dbClient.insert(runStep).values({
            runId,
            ord: 1,
            name: "agent-run",
            status: "completed",
            output: {
              text: res.text,
              citations: retrieved.map((row, index) => ({
                index: index + 1,
                documentId: row.documentId,
                documentName: row.documentName,
                page: row.page,
                version: row.version,
                snippet: row.text.slice(0, 120),
              })),
            },
            finishedAt: new Date(),
          });
        }

        const actionTool = typeof payload["tool"] === "string"
          ? (payload["tool"] as string)
          : typeof (ag.config as Record<string, unknown>)?.["tool"] === "string"
            ? ((ag.config as Record<string, unknown>)["tool"] as string)
            : undefined;

        if (actionTool) {
          const [existingToolStep] = await dbClient
            .select()
            .from(runStep)
            .where(and(eq(runStep.runId, runId), eq(runStep.ord, 2)));

          if (!existingToolStep || existingToolStep.status !== "completed") {
            const toolDef = getTool(actionTool);
            if (!toolDef) {
              throw new Error(`Unknown tool "${actionTool}" configured for agent "${ag.name}"`);
            }

            const rawToolArgs = typeof payload["tool_args"] === "object" && payload["tool_args"] !== null
              ? (payload["tool_args"] as Record<string, unknown>)
              : {};

            const toolArgs: Record<string, unknown> = {
              ...rawToolArgs,
              matterId: matterId ?? rawToolArgs["matterId"],
              title: payload["title"] ?? rawToolArgs["title"] ?? `${ag.name}_Draft.md`,
              content: rawToolArgs["content"] ?? agentOutputText ?? "Draft content",
              tableId: payload["tableId"] ?? rawToolArgs["tableId"],
              rowId: payload["rowId"] ?? rawToolArgs["rowId"],
              columnId: payload["columnId"] ?? rawToolArgs["columnId"],
              value: agentOutputText,
            };

            if (toolDef.isMutating) {
              const [toolGate] = await dbClient
                .select()
                .from(approval)
                .where(and(
                  eq(approval.runId, runId),
                  eq(approval.action, `tool:${actionTool}`),
                ));

              if (!toolGate || toolGate.status === "pending") {
                if (!toolGate) {
                  await dbClient.insert(approval).values({
                    runId,
                    action: `tool:${actionTool}`,
                    payload: {
                      tool: actionTool,
                      stepOrd: 2,
                      stepName: `action-${actionTool}`,
                      args: toolArgs,
                      description: `Approval required to execute mutating tool "${actionTool}".`,
                    },
                    status: "pending",
                  });
                }

                await dbClient.update(run).set({
                  status: "awaiting_approval",
                  error: `Run paused: tool "${actionTool}" requires human approval before proceeding.`,
                }).where(eq(run.id, runId));

                if (existingToolStep) {
                  await dbClient.update(runStep).set({
                    status: "awaiting_approval",
                    input: { tool: actionTool, args: toolArgs },
                  }).where(and(eq(runStep.runId, runId), eq(runStep.ord, 2)));
                } else {
                  await dbClient.insert(runStep).values({
                    runId,
                    ord: 2,
                    name: `action-${actionTool}`,
                    status: "awaiting_approval",
                    input: { tool: actionTool, args: toolArgs },
                  });
                }

                await audit({
                  db: dbClient,
                  logger,
                  event: {
                    workspaceId: r.workspaceId,
                    actorId,
                    action: AuditAction.TOOL_CALL,
                    resourceType: "run_step",
                    resourceId: runId,
                    traceId,
                    payload: { tool: actionTool, status: "awaiting_approval", step: 2 },
                  },
                });

                return; // Pause agent run
              }

              if (toolGate.status === "rejected") {
                throw new Error(`Execution halted: tool "${actionTool}" was rejected by user`);
              }
            }

            // Execute action tool
            const toolResult = await toolDef.execute({
              db: dbClient,
              user: { id: gate.decidedBy ?? "", workspaceId: r.workspaceId },
              args: toolArgs,
              traceId,
              runId,
            });

            if (!toolResult.ok) {
              throw new Error(`Tool "${actionTool}" failed: ${toolResult.output}`);
            }

            if (existingToolStep) {
              await dbClient.update(runStep).set({
                status: "completed",
                output: {
                  text: toolResult.output,
                  data: toolResult.data ?? null,
                  citations: toolResult.citations ?? [],
                },
                finishedAt: new Date(),
              }).where(and(eq(runStep.runId, runId), eq(runStep.ord, 2)));
            } else {
              await dbClient.insert(runStep).values({
                runId,
                ord: 2,
                name: `action-${actionTool}`,
                status: "completed",
                input: { tool: actionTool, args: toolArgs },
                output: {
                  text: toolResult.output,
                  data: toolResult.data ?? null,
                  citations: toolResult.citations ?? [],
                },
                finishedAt: new Date(),
              });
            }
          }
        }
      }
    const finalCost = Number(totalCostUsd.toFixed(6));
    await dbClient.update(run).set({ status: "completed", cost: finalCost, finishedAt: new Date() }).where(eq(run.id, runId));
    await audit({
      db: dbClient,
      logger,
      event: {
        workspaceId: r.workspaceId,
        actorId,
        action: AuditAction.JOB_COMPLETED,
        resourceType: "run",
        resourceId: runId,
        traceId,
        payload: { kind: r.kind, ref_id: r.refId, cost_usd: finalCost },
      },
    });
  } catch (err) {
    logger.error({ runId, err }, "runner.executeRun failed");
    const partialCost = Number(totalCostUsd.toFixed(6));
    await dbClient.update(run).set({ status: "failed", cost: partialCost, finishedAt: new Date(), error: (err as Error).message }).where(eq(run.id, runId));
    await audit({
      db: dbClient,
      logger,
      event: {
        workspaceId: r.workspaceId,
        actorId,
        action: AuditAction.JOB_FAILED,
        resourceType: "run",
        resourceId: runId,
        traceId,
        payload: { kind: r.kind, ref_id: r.refId, cost_usd: partialCost, error: (err as Error).message },
      },
    }).catch((auditError) => logger.error({ auditError, runId }, "run failure audit failed"));
    throw err;
  }
}

export { executeTool, getTool, listTools };
export { checkWorkspaceSpendCap, getWorkspaceSpendSummary, SpendCapExceededError } from "./spend-cap";
export {
  delegateToAgent,
  orchestrateMultiAgentRun,
  MAX_DELEGATION_DEPTH,
  DelegationDepthError,
  type DelegationResult,
} from "./multi-agent";
export {
  evaluateCondition,
  runControlFlowStep,
  MAX_LOOP_ITERATIONS,
  type ConditionPredicate,
  type WorkflowStepDef,
} from "./workflow-control";