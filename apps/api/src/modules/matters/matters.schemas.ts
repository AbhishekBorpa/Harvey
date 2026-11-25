import { z } from "zod";
import type { matter } from "@harvey/db";

export const matterSchema = z.object({
  name: z.string().min(1).max(200),
  client: z.string().min(1).max(200),
  number: z.string().min(1).max(50),
  status: z.enum(["active", "archived", "closed"]).default("active"),
  lead_user_id: z.string().uuid().optional(),
});

export const matterPatchSchema = matterSchema.partial();

export type MatterInput = z.infer<typeof matterSchema>;
export type MatterPatchInput = z.infer<typeof matterPatchSchema>;

export function serializeMatter(m: typeof matter.$inferSelect) {
  return {
    id: m.id,
    name: m.name,
    client: m.client,
    number: m.number,
    status: m.status,
    workspace_id: m.workspaceId,
    lead_user_id: m.leadUserId,
    created_at: m.createdAt.toISOString(),
    updated_at: m.updatedAt.toISOString(),
  };
}
