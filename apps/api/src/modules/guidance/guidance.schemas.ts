import { z } from "zod";

export const createGuidanceSchema = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
  enabled: z.boolean().optional(),
});

export type CreateGuidanceInput = z.infer<typeof createGuidanceSchema>;

export const updateGuidanceSchema = z.object({
  title: z.string().min(1).optional(),
  body: z.string().min(1).optional(),
  enabled: z.boolean().optional(),
}).refine((data) => data.title !== undefined || data.body !== undefined || data.enabled !== undefined, {
  message: "At least one field must be provided for update",
});

export type UpdateGuidanceInput = z.infer<typeof updateGuidanceSchema>;
