import { z } from "zod";

const scopeBase = {
  scope_type: z.enum(["workspace", "matter", "client_matter"]),
  scope_id: z.string().uuid().optional(),
  retention_days: z.number().int().min(1).max(36500),
  litigation_hold: z.boolean().default(false),
  description: z.string().trim().max(500).optional(),
};

export const upsertRetentionPolicySchema = z.object(scopeBase).refine(
  (data) => data.scope_type === "workspace" ? !data.scope_id : Boolean(data.scope_id),
  { message: "scope_id is required for matter/client_matter and must be absent for workspace" },
);

export const estimateRetentionSchema = upsertRetentionPolicySchema;

export type UpsertRetentionPolicyInput = z.infer<typeof upsertRetentionPolicySchema>;
