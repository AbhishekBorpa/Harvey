import { z } from "zod";

export const createDraftSchema = z.object({
  matter_id: z.string().uuid(),
  title: z.string().trim().min(1).max(255),
  content_text: z.string().min(1).max(5_000_000),
});

export type CreateDraftInput = z.infer<typeof createDraftSchema>;

export const updateDraftSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  content_text: z.string().min(1).max(5_000_000).optional(),
}).refine((data) => data.title !== undefined || data.content_text !== undefined, {
  message: "At least one of title or content_text must be provided",
});

export type UpdateDraftInput = z.infer<typeof updateDraftSchema>;
