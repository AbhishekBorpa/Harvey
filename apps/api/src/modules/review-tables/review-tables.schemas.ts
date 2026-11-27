import { z } from "zod";

export const createReviewTableSchema = z.object({
  name: z.string().min(1),
  matterId: z.string().uuid().optional(),
  columns: z.array(z.any()).optional(),
  rows: z.array(z.any()).optional(),
});

export const updateReviewTableSchema = z.object({
  name: z.string().min(1).optional(),
  columns: z.array(z.any()).optional(),
  rows: z.array(z.any()).optional(),
});

export const exportReviewTableSchema = z.object({
  format: z.enum(["csv", "json"]),
});

export const verifyReviewTableCellSchema = z.object({
  documentId: z.string().uuid(),
  column: z.string().trim().min(1),
  verificationStatus: z.enum(["unverified", "verified", "flagged"]).optional(),
  locked: z.boolean().optional(),
  value: z.string().nullable().optional(),
});

export const bulkReviewTableCellSchema = z.object({
  cells: z.array(z.object({
    documentId: z.string().uuid(),
    column: z.string().trim().min(1),
  })).min(1).max(500),
  verificationStatus: z.enum(["unverified", "verified", "flagged"]).optional(),
  locked: z.boolean().optional(),
}).refine((data) => data.verificationStatus !== undefined || data.locked !== undefined, {
  message: "At least one of verificationStatus or locked must be provided",
});

export type CreateReviewTableInput = z.infer<typeof createReviewTableSchema>;
export type UpdateReviewTableInput = z.infer<typeof updateReviewTableSchema>;
export type ExportReviewTableInput = z.infer<typeof exportReviewTableSchema>;
export type VerifyReviewTableCellInput = z.infer<typeof verifyReviewTableCellSchema>;
export type BulkReviewTableCellInput = z.infer<typeof bulkReviewTableCellSchema>;
