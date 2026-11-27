import { z } from "zod";

export const listNetDocumentsSchema = z.object({
  folderId: z.string().trim().min(1).max(200).default("all"),
});

export const importNetDocumentsSchema = z.object({
  connectorId: z.string().uuid(),
  matterId: z.string().uuid(),
  folderId: z.string().trim().min(1).max(200).default("all"),
  items: z.array(z.object({
    id: z.string().min(1),
    clientMatterId: z.string().uuid().optional(),
  })).min(1).max(200),
});

export type ImportNetDocumentsInput = z.infer<typeof importNetDocumentsSchema>;
