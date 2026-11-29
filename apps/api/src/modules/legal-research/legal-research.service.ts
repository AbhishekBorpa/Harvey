import { and, eq, inArray, isNull } from "drizzle-orm";
import { legalSource } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import {
  AdapterNotConfiguredError,
  getLegalAdapter,
  queryLegalAdapter,
  type LegalResearchPassage,
  type LegalSourceType,
} from "./legal-research.adapters";

export interface SourceWarning {
  source_id: string;
  source_name: string;
  provider: string;
  code: string;
  message: string;
}

export async function searchWorkspaceLegalSources(params: {
  db: DbClient;
  workspaceId: string;
  query: string;
  jurisdiction?: string;
  sourceTypes?: LegalSourceType[];
  providers?: string[];
  limit: number;
}): Promise<{ passages: LegalResearchPassage[]; warnings: SourceWarning[]; sourcesChecked: number }> {
  const conditions = [
    eq(legalSource.workspaceId, params.workspaceId),
    eq(legalSource.enabled, true),
    isNull(legalSource.deletedAt),
  ];
  if (params.jurisdiction) {
    conditions.push(eq(legalSource.jurisdiction, params.jurisdiction));
  }
  if (params.sourceTypes && params.sourceTypes.length > 0) {
    conditions.push(inArray(legalSource.type, params.sourceTypes));
  }
  if (params.providers && params.providers.length > 0) {
    conditions.push(inArray(legalSource.provider, params.providers));
  }

  const sources = await params.db
    .select()
    .from(legalSource)
    .where(and(...conditions));

  if (sources.length === 0) {
    return { passages: [], warnings: [], sourcesChecked: 0 };
  }

  const passages: LegalResearchPassage[] = [];
  const warnings: SourceWarning[] = [];

  for (const src of sources) {
    const adapter = getLegalAdapter(src.provider);
    try {
      const hits = await queryLegalAdapter(adapter, {
        query: params.query,
        jurisdiction: src.jurisdiction,
        type: src.type as LegalSourceType,
        sourceId: src.id,
        sourceName: src.name,
        baseUrl: src.baseUrl,
        lastUpdated: src.lastUpdated,
        limit: params.limit,
      });
      passages.push(...hits);
    } catch (err) {
      const code = err instanceof AdapterNotConfiguredError ? "adapter_not_configured" : "upstream_error";
      warnings.push({
        source_id: src.id,
        source_name: src.name,
        provider: src.provider,
        code,
        message: err instanceof Error ? err.message : "Failed to query legal source",
      });
    }
  }

  return {
    passages: passages.slice(0, params.limit),
    warnings,
    sourcesChecked: sources.length,
  };
}
