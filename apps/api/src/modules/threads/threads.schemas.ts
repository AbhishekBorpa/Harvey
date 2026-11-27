import { z } from "zod";

export const createThreadSchema = z.object({
  title: z.string().min(1).max(200),
  matter_id: z.string().uuid().optional(),
});

export const updateThreadSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  visibility: z.enum(["private", "shared"]).optional(),
}).refine((data) => data.title !== undefined || data.visibility !== undefined, {
  message: "At least one of title or visibility must be provided",
});

export const createMessageSchema = z.object({
  content: z.string().min(1),
  connectors: z.array(z.string()).optional(),
  document_ids: z.array(z.string()).optional(),
  customization: z.any().optional(),
});

export type CreateThreadInput = z.infer<typeof createThreadSchema>;
export type UpdateThreadInput = z.infer<typeof updateThreadSchema>;
export type CreateMessageInput = z.infer<typeof createMessageSchema>;
