import { z } from "zod";

export const uploadDocumentSchema = z.object({
  matter_id: z.string().uuid(),
  name: z.string().min(1).max(255),
  mime: z.string().min(1),
  content_base64: z.string().min(1),
});

export const updateDocumentContentSchema = z.object({
  content_text: z.string().min(1).max(5_000_000),
  name: z.string().min(1).max(255).optional(),
});

export const exportDocumentSchema = z.object({
  format: z.enum(["csv", "json", "txt"]),
});

export type UploadDocumentInput = z.infer<typeof uploadDocumentSchema>;
export type UpdateDocumentContentInput = z.infer<typeof updateDocumentContentSchema>;
export type ExportDocumentInput = z.infer<typeof exportDocumentSchema>;
