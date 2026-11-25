import { z } from "zod";

export const retrievalSearchSchema = z.object({
  query: z.string().min(1),
  matter_id: z.string().uuid().optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

export type RetrievalSearchInput = z.infer<typeof retrievalSearchSchema>;
