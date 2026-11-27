import { z } from "zod";

export const createClientMatterSchema = z.object({
  client: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(200),
  number: z.string().trim().max(100).optional(),
  source: z.enum(["local", "imange", "netdocuments", "intapp"]).default("local"),
});

export const importClientMattersSchema = z.object({
  matters: z.array(createClientMatterSchema).min(1).max(500),
});

export const addClientMatterWallSchema = z.object({
  principal_type: z.enum(["user", "group"]),
  principal_id: z.string().uuid(),
  reason: z.string().trim().min(1).max(500),
});

export const tagDocumentsSchema = z.object({
  document_ids: z.array(z.string().uuid()).min(1).max(500),
});

export type CreateClientMatterInput = z.infer<typeof createClientMatterSchema>;
export type ImportClientMattersInput = z.infer<typeof importClientMattersSchema>;
export type AddClientMatterWallInput = z.infer<typeof addClientMatterWallSchema>;
export type TagDocumentsInput = z.infer<typeof tagDocumentsSchema>;
