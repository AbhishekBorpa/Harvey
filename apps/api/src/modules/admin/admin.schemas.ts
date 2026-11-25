import { z } from "zod";

export const inviteUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).optional(),
  role: z.enum(["owner", "admin", "member"]).default("member"),
});

export const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  role: z.enum(["owner", "admin", "member"]).optional(),
  status: z.enum(["active", "invited", "suspended", "deactivated"]).optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one field must be provided for update",
});

export const updateConnectorSchema = z.object({
  enabled: z.boolean().optional(),
  health: z.string().optional(),
});

export const createGroupSchema = z.object({
  name: z.string().min(1).max(200),
  source: z.enum(["local", "scim"]).default("local"),
  leaderUserId: z.string().uuid().optional(),
});

export const updateGroupSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  leaderUserId: z.string().uuid().nullable().optional(),
}).refine((data) => data.name !== undefined || data.leaderUserId !== undefined, {
  message: "At least one field must be provided for update",
});

export const addGroupMemberSchema = z.object({
  userId: z.string().uuid(),
});

export const auditQuerySchema = z.object({
  actor: z.string().optional(),
  action: z.string().optional(),
  resource: z.string().optional(),
  trace_id: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  limit: z.string().optional(),
});

export type InviteUserInput = z.infer<typeof inviteUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateConnectorInput = z.infer<typeof updateConnectorSchema>;
export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type AddGroupMemberInput = z.infer<typeof addGroupMemberSchema>;
export type AuditQueryInput = z.infer<typeof auditQuerySchema>;
