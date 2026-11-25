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

export type CreateReviewTableInput = z.infer<typeof createReviewTableSchema>;
export type UpdateReviewTableInput = z.infer<typeof updateReviewTableSchema>;
export type ExportReviewTableInput = z.infer<typeof exportReviewTableSchema>;
