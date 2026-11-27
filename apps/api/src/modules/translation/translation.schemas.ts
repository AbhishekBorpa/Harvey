import { z } from "zod";

export const translateTextSchema = z.object({
  text: z.string().trim().min(1).max(20000),
  target_language: z.string().trim().min(2).max(10),
  source_language: z.string().trim().min(2).max(10).optional(),
});

export const translateDocumentSchema = z.object({
  document_id: z.string().uuid(),
  target_language: z.string().trim().min(2).max(10),
  source_language: z.string().trim().min(2).max(10).optional(),
});

export type TranslateTextInput = z.infer<typeof translateTextSchema>;
export type TranslateDocumentInput = z.infer<typeof translateDocumentSchema>;
