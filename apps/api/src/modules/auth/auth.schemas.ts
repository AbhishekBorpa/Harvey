import { z } from "zod";

export const sessionCreateSchema = z.object({
  email: z.string().email(),
});

export const updateMeSchema = z.object({
  name: z.string().min(1).max(200),
});

export type SessionCreateInput = z.infer<typeof sessionCreateSchema>;
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
