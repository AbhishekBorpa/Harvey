import { z } from "zod";

export const legalSourceTypeEnum = z.enum(["case_law", "statute", "regulation", "sec"]);
export const legalProviderEnum = z.enum(["lexisnexis", "westlaw", "edgar", "custom"]);

export const createLegalSourceSchema = z.object({
  provider: legalProviderEnum,
  name: z.string().min(1).max(200),
  type: legalSourceTypeEnum,
  jurisdiction: z.string().min(1).max(100),
  coverage_description: z.string().max(1000).optional(),
  base_url: z.string().url().optional(),
  enabled: z.boolean().optional(),
});

export const updateLegalSourceSchema = z.object({
  enabled: z.boolean().optional(),
  coverage_description: z.string().max(1000).optional(),
  base_url: z.string().url().nullable().optional(),
  last_updated: z.string().datetime().optional(),
});

export const searchLegalResearchSchema = z.object({
  query: z.string().min(2).max(2000),
  jurisdiction: z.string().min(1).max(100).optional(),
  source_types: z.array(legalSourceTypeEnum).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

export const citeCheckSchema = z.object({
  claims: z.array(
    z.object({
      citation: z.string().min(1).max(500),
      quote: z.string().max(2000).optional(),
    }),
  ).min(1).max(50),
  passages: z.array(
    z.object({
      id: z.string(),
      sourceId: z.string(),
      provider: legalProviderEnum,
      sourceName: z.string(),
      type: legalSourceTypeEnum,
      jurisdiction: z.string(),
      title: z.string(),
      citation: z.string(),
      pinCite: z.string().optional(),
      snippet: z.string(),
      freshness: z.enum(["current", "stale"]),
      lastUpdated: z.string().nullable(),
    }),
  ).optional(),
  jurisdiction: z.string().min(1).max(100).optional(),
});

export const memorandumSchema = z.object({
  query: z.string().min(2).max(2000),
  jurisdiction: z.string().min(1).max(100).optional(),
  source_types: z.array(legalSourceTypeEnum).optional(),
  title: z.string().min(1).max(300).optional(),
});
