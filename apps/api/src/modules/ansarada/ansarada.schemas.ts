import { z } from "zod";

export const listAnsaradaFilesSchema = z.object({
  roomId: z.string().trim().min(1).max(200).default("default"),
});

export const importAnsaradaSchema = z.object({
  connectorId: z.string().uuid(),
  matterId: z.string().uuid(),
  roomId: z.string().trim().min(1).max(200).default("default"),
  file_ids: z.array(z.string().min(1)).min(1).max(200),
});

export type ImportAnsaradaInput = z.infer<typeof importAnsaradaSchema>;
