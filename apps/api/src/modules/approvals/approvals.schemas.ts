import { z } from "zod";

export const rejectApprovalSchema = z.object({
  reason: z.string().max(1000).optional(),
});

export const listApprovalsQuerySchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional().default("pending"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type RejectApprovalInput = z.infer<typeof rejectApprovalSchema>;
export type ListApprovalsQuery = z.infer<typeof listApprovalsQuerySchema>;
