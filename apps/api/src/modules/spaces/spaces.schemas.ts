import { z } from "zod";

export const createSpaceSchema = z.object({
  name: z.string().min(1).max(200),
  kind: z.enum(["matter", "institutional", "client"]).default("matter"),
  matterId: z.string().uuid().optional(),
});

export const updateSpaceSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  status: z.enum(["active", "archived"]).optional(),
}).refine((data) => data.name !== undefined || data.status !== undefined, {
  message: "At least one of name or status must be provided for update",
});

export const inviteSpaceMemberSchema = z.object({
  email: z.string().email().transform((email) => email.trim().toLowerCase()),
  name: z.string().min(1).optional(),
  role: z.enum(["admin", "member", "guest"]).default("guest"),
  level: z.enum(["view", "edit", "manage"]).default("view"),
});

export const acceptSpaceInviteSchema = z.object({
  token: z.string().min(40).max(100),
});

export const shareSpaceResourceSchema = z.object({
  resourceType: z.enum(["matter", "document", "thread", "review_table"]),
  resourceId: z.string().uuid(),
  level: z.enum(["view", "edit"]).default("view"),
});

export const decideSpaceApprovalSchema = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().min(1).optional(),
});

export const revokeSpaceResourceSchema = z.object({
  resourceId: z.string().uuid(),
});

export type CreateSpaceInput = z.infer<typeof createSpaceSchema>;
export type UpdateSpaceInput = z.infer<typeof updateSpaceSchema>;
export type InviteSpaceMemberInput = z.infer<typeof inviteSpaceMemberSchema>;
export type AcceptSpaceInviteInput = z.infer<typeof acceptSpaceInviteSchema>;
export type ShareSpaceResourceInput = z.infer<typeof shareSpaceResourceSchema>;
export type DecideSpaceApprovalInput = z.infer<typeof decideSpaceApprovalSchema>;
export type RevokeSpaceResourceInput = z.infer<typeof revokeSpaceResourceSchema>;

export const createSpaceTemplateSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  kind: z.enum(["matter", "institutional", "client"]).default("matter"),
  config: z.record(z.any()).optional().default({}),
  sourceSpaceId: z.string().uuid().optional(),
});

export const instantiateSpaceTemplateSchema = z.object({
  name: z.string().min(1).max(200),
  matterId: z.string().uuid().optional(),
});

export type CreateSpaceTemplateInput = z.infer<typeof createSpaceTemplateSchema>;
export type InstantiateSpaceTemplateInput = z.infer<typeof instantiateSpaceTemplateSchema>;
