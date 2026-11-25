import { z } from "zod";

export const updateWorkspaceSettingsSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  region: z.string().min(1).max(50).optional(),
  billing: z.record(z.string()).optional(),
  security: z.record(z.string()).optional(),
  dataRetention: z.record(z.string()).optional(),
});

export const decideApprovalSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export type UpdateWorkspaceSettingsInput = z.infer<typeof updateWorkspaceSettingsSchema>;
export type DecideApprovalInput = z.infer<typeof decideApprovalSchema>;
