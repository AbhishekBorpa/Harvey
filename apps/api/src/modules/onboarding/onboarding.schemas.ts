import { z } from "zod";

export const onboardingSchema = z.object({
  firmName: z.string().min(2).max(200),
  region: z.string().min(1).max(50),
  adminEmail: z.string().email(),
  seats: z.coerce.number().int().min(1).max(10000).optional(),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
