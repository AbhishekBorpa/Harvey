import { z } from "zod";

export const createWorkflowSchema = z.object({
  name: z.string().min(1, "Name is required"),
  definition: z.record(z.any()).optional().default({}),
});

export const updateWorkflowSchema = z.object({
  name: z.string().min(1).optional(),
  definition: z.record(z.any()).optional(),
}).refine((data) => data.name !== undefined || data.definition !== undefined, {
  message: "At least one of name or definition must be provided for update",
});

export const createWorkflowRunSchema = z.object({
  matter_id: z.string().uuid().optional(),
  document_ids: z.array(z.string().uuid()).optional(),
  input: z.string().optional(),
  parameters: z.record(z.any()).optional(),
});

export const rejectWorkflowRunSchema = z.object({
  reason: z.string().max(1000).optional(),
});

export const cancelWorkflowRunSchema = z.object({
  reason: z.string().max(1000).optional(),
});

export const listWorkflowRunsQuerySchema = z.object({
  status: z.enum(["pending", "running", "completed", "failed", "cancelled", "awaiting_approval"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>;
export type UpdateWorkflowInput = z.infer<typeof updateWorkflowSchema>;
export type CreateWorkflowRunInput = z.infer<typeof createWorkflowRunSchema>;
export type RejectWorkflowRunInput = z.infer<typeof rejectWorkflowRunSchema>;
export type CancelWorkflowRunInput = z.infer<typeof cancelWorkflowRunSchema>;
export type ListWorkflowRunsQuery = z.infer<typeof listWorkflowRunsQuerySchema>;
