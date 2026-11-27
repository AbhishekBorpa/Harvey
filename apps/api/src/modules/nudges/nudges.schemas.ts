import { z } from "zod";

export const suggestNudgesSchema = z.object({
  query: z.string().trim().min(1).max(2000),
  matter_id: z.string().uuid().optional(),
});

export type SuggestNudgesInput = z.infer<typeof suggestNudgesSchema>;
