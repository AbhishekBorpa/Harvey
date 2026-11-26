import { z } from "zod";

export const createAgentSchema = z.object({
  name: z.string().min(1).max(200),
  instructions: z.string().optional(),
  config: z.record(z.any()).optional(),
});

export const updateAgentSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  instructions: z.string().optional(),
  config: z.record(z.any()).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

export const agentAttachmentSchema = z.object({
  name: z.string().min(1).max(255),
  kind: z.enum(["image", "audio", "video", "document"]),
  mime: z.string().max(120).optional(),
  summary: z.string().max(4000).optional(),
  transcript: z.string().max(20000).optional(),
});

export const agentOutputFormatSchema = z.enum([
  "markdown",
  "report",
  "slides",
  "interactive_page",
]);

export const createAgentRunSchema = z.object({
  matter_id: z.string().uuid().optional(),
  document_ids: z.array(z.string().uuid()).optional(),
  input: z.string().min(1).optional(),
  parameters: z.record(z.any()).optional(),
  attachments: z.array(agentAttachmentSchema).max(10).optional(),
  output_format: agentOutputFormatSchema.optional(),
});

export const rejectAgentRunSchema = z.object({
  reason: z.string().min(1).max(1000).optional(),
});

export const cancelAgentRunSchema = z.object({
  reason: z.string().min(1).max(1000).optional(),
});

export const listRunsQuerySchema = z.object({
  status: z.enum(["pending", "awaiting_approval", "running", "completed", "failed", "cancelled"]).optional(),
  agent_id: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const listAgentRunsQuerySchema = z.object({
  status: z.enum(["pending", "awaiting_approval", "running", "completed", "failed", "cancelled"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const createAgentTriggerSchema = z.object({
  kind: z.enum(["schedule", "event"]),
  schedule: z.string().min(1).max(200).optional(),
  eventFilter: z.record(z.any()).optional(),
  enabled: z.boolean().default(true),
});

export const cloneAgentSchema = z.object({
  name: z.string().min(1).max(200).optional(),
});

export const testAgentSchema = z.object({
  name: z.string().optional(),
  instructions: z.string().min(1, "Instructions are required for testing"),
  matter_id: z.string().uuid().optional(),
  document_ids: z.array(z.string().uuid()).optional(),
  input: z.string().min(1, "Test input is required"),
  parameters: z.record(z.any()).optional(),
});

export type CloneAgentInput = z.infer<typeof cloneAgentSchema>;
export type TestAgentInput = z.infer<typeof testAgentSchema>;

export const updateAgentTriggerSchema = z.object({
  kind: z.enum(["schedule", "event"]).optional(),
  schedule: z.string().min(1).max(200).nullable().optional(),
  eventFilter: z.record(z.any()).nullable().optional(),
  enabled: z.boolean().optional(),
});

export type CreateAgentInput = z.infer<typeof createAgentSchema>;
export type UpdateAgentInput = z.infer<typeof updateAgentSchema>;
export type CreateAgentRunInput = z.infer<typeof createAgentRunSchema>;
export type RejectAgentRunInput = z.infer<typeof rejectAgentRunSchema>;
export type CancelAgentRunInput = z.infer<typeof cancelAgentRunSchema>;
export type ListRunsQueryInput = z.infer<typeof listRunsQuerySchema>;
export type ListAgentRunsQueryInput = z.infer<typeof listAgentRunsQuerySchema>;
export type CreateAgentTriggerInput = z.infer<typeof createAgentTriggerSchema>;
export type UpdateAgentTriggerInput = z.infer<typeof updateAgentTriggerSchema>;
