import { z } from "zod";

export const createLibraryEntrySchema = z.object({
  kind: z.string().min(1),
  title: z.string().min(1),
  body: z.string().min(1),
});

export type CreateLibraryEntryInput = z.infer<typeof createLibraryEntrySchema>;

export const updateLibraryEntrySchema = z.object({
  kind: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  body: z.string().min(1).optional(),
}).refine((data) => data.kind !== undefined || data.title !== undefined || data.body !== undefined, {
  message: "At least one field must be provided for update",
});

export type UpdateLibraryEntryInput = z.infer<typeof updateLibraryEntrySchema>;
