import { z } from "zod";

export const exportIdParamSchema = z.object({
  id: z.string().uuid(),
});

export type ExportIdParam = z.infer<typeof exportIdParamSchema>;
