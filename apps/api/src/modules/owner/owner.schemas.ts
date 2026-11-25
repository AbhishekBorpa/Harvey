import { z } from "zod";

export const tenantSchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(60),
  region: z.string().min(1).max(40).default("us-east-1"),
  plan_id: z.string().uuid().optional(),
  status: z.enum(["trial", "active", "suspended", "archived"]).default("trial"),
});

export const createTenantSchema = z.object({
  ...tenantSchema.shape,
  reason: z.string().min(1),
});

export const reasonSchema = z.object({
  reason: z.string().min(1),
});

export const usageEventSchema = z.object({
  tenant_id: z.string().uuid(),
  kind: z.string().min(1),
  quantity: z.number().int().nonnegative(),
  cost_usd: z.string().optional(),
  model: z.string().optional(),
  trace_id: z.string().optional(),
});

export type TenantInput = z.infer<typeof tenantSchema>;
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UsageEventInput = z.infer<typeof usageEventSchema>;
