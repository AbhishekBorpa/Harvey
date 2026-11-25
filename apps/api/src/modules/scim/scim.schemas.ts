import { z } from "zod";

export const scimUserCreateSchema = z.object({
  userName: z.string().email(),
  displayName: z.string().optional(),
  active: z.boolean().optional(),
  externalId: z.string().min(1).optional(),
});

export const scimUserPatchSchema = z.object({
  active: z.boolean().optional(),
  userName: z.string().email().optional(),
  displayName: z.string().optional(),
});

export const scimGroupCreateSchema = z.object({
  displayName: z.string().min(1),
  externalId: z.string().optional(),
  members: z.array(z.object({ value: z.string().uuid() })).optional(),
});

export const scimGroupPatchSchema = z.object({
  schemas: z.array(z.string()).optional(),
  displayName: z.string().optional(),
  Operations: z.array(
    z.object({
      op: z.enum(["add", "remove", "replace", "Add", "Remove", "Replace"]),
      path: z.string().optional(),
      value: z.any().optional(),
    }),
  ).optional(),
});

export type ScimUserCreateInput = z.infer<typeof scimUserCreateSchema>;
export type ScimUserPatchInput = z.infer<typeof scimUserPatchSchema>;
export type ScimGroupCreateInput = z.infer<typeof scimGroupCreateSchema>;
export type ScimGroupPatchInput = z.infer<typeof scimGroupPatchSchema>;
