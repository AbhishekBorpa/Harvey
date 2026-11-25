import { z } from "zod";

export const toolQuerySchema = z.object({
  mutating: z.enum(["true", "false"]).optional(),
});

export type ToolQuery = z.infer<typeof toolQuerySchema>;
