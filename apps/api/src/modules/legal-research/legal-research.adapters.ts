export type LegalSourceType = "case_law" | "statute" | "regulation" | "sec";
export type LegalProvider = "lexisnexis" | "westlaw" | "edgar" | "custom";
export type SourceFreshness = "current" | "stale";

export interface LegalResearchPassage {
  id: string;
  sourceId: string;
  provider: LegalProvider;
  sourceName: string;
  type: LegalSourceType;
  jurisdiction: string;
  title: string;
  citation: string;
  pinCite?: string;
  snippet: string;
  url?: string;
  publishedDate?: string;
  freshness: SourceFreshness;
  lastUpdated: string | null;
}

export interface AdapterQueryParams {
  query: string;
  jurisdiction: string;
  type: LegalSourceType;
  sourceId: string;
  sourceName: string;
  baseUrl?: string | null;
  lastUpdated: Date | null;
  limit: number;
}

export class AdapterNotConfiguredError extends Error {
  constructor(
    public readonly provider: LegalProvider,
    public readonly requiredEnvVar: string,
  ) {
    super(`Legal research provider "${provider}" is not configured (missing ${requiredEnvVar})`);
    this.name = "AdapterNotConfiguredError";
  }
}

export interface LegalSourceAdapter {
  readonly provider: LegalProvider;
  isConfigured(baseUrl?: string | null): boolean;
  queryCaseLaw(params: AdapterQueryParams): Promise<LegalResearchPassage[]>;
  queryStatutes(params: AdapterQueryParams): Promise<LegalResearchPassage[]>;
  queryRegulations(params: AdapterQueryParams): Promise<LegalResearchPassage[]>;
}

const STALE_THRESHOLD_MS = 90 * 24 * 60 * 60 * 1000;

export function computeFreshness(lastUpdated: Date | null, now = new Date()): SourceFreshness {
  if (!lastUpdated) return "stale";
  return now.getTime() - lastUpdated.getTime() > STALE_THRESHOLD_MS ? "stale" : "current";
}

async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs = 6000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Upstream legal API returned HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

interface CommercialHit {
  id?: string;
  title?: string;
  citation?: string;
  pin_cite?: string;
  pinCite?: string;
  snippet?: string;
  text?: string;
  url?: string;
  published_date?: string;
  publishedDate?: string;
}

function mapCommercialHits(
  data: unknown,
  provider: LegalProvider,
  params: AdapterQueryParams,
): LegalResearchPassage[] {
  const obj = (data ?? {}) as { results?: CommercialHit[]; items?: CommercialHit[] };
  const hits = Array.isArray(obj.results) ? obj.results : Array.isArray(obj.items) ? obj.items : [];
  const freshness = computeFreshness(params.lastUpdated);
  const lastUpdatedIso = params.lastUpdated ? params.lastUpdated.toISOString() : null;

  return hits.slice(0, params.limit).map((hit, idx) => ({
    id: hit.id ?? `${provider}:${params.sourceId}:${idx + 1}`,
    sourceId: params.sourceId,
    provider,
    sourceName: params.sourceName,
    type: params.type,
    jurisdiction: params.jurisdiction,
    title: hit.title ?? "Untitled authority",
    citation: hit.citation ?? "Citation unavailable",
    pinCite: hit.pin_cite ?? hit.pinCite,
    snippet: hit.snippet ?? hit.text ?? "",
    url: hit.url,
    publishedDate: hit.published_date ?? hit.publishedDate,
    freshness,
    lastUpdated: lastUpdatedIso,
  }));
}

/**
 * Provider-agnostic commercial adapter for LexisNexis.
 * Fails closed with AdapterNotConfiguredError until LEXISNEXIS_API_KEY is set.
 */
export class LexisNexisAdapter implements LegalSourceAdapter {
  readonly provider: LegalProvider = "lexisnexis";

  isConfigured(): boolean {
    return Boolean(process.env["LEXISNEXIS_API_KEY"]?.trim());
  }

  private async search(params: AdapterQueryParams): Promise<LegalResearchPassage[]> {
    const apiKey = process.env["LEXISNEXIS_API_KEY"]?.trim();
    if (!apiKey) {
      throw new AdapterNotConfiguredError("lexisnexis", "LEXISNEXIS_API_KEY");
    }
    const baseUrl = (params.baseUrl ?? process.env["LEXISNEXIS_API_BASE_URL"] ?? "https://api.lexisnexis.com").replace(/\/$/, "");
    const payload = await fetchJsonWithTimeout(`${baseUrl}/v1/search`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query: params.query,
        jurisdiction: params.jurisdiction,
        content_type: params.type,
        limit: params.limit,
      }),
    });
    return mapCommercialHits(payload, "lexisnexis", params);
  }

  queryCaseLaw(params: AdapterQueryParams) {
    return this.search({ ...params, type: "case_law" });
  }
  queryStatutes(params: AdapterQueryParams) {
    return this.search({ ...params, type: "statute" });
  }
  queryRegulations(params: AdapterQueryParams) {
    return this.search({ ...params, type: "regulation" });
  }
}

/**
 * Provider-agnostic commercial adapter for Thomson Reuters Westlaw.
 * Fails closed with AdapterNotConfiguredError until WESTLAW_API_KEY is set.
 */
export class WestlawAdapter implements LegalSourceAdapter {
  readonly provider: LegalProvider = "westlaw";

  isConfigured(): boolean {
    return Boolean(process.env["WESTLAW_API_KEY"]?.trim());
  }

  private async search(params: AdapterQueryParams): Promise<LegalResearchPassage[]> {
    const apiKey = process.env["WESTLAW_API_KEY"]?.trim();
    if (!apiKey) {
      throw new AdapterNotConfiguredError("westlaw", "WESTLAW_API_KEY");
    }
    const baseUrl = (params.baseUrl ?? process.env["WESTLAW_API_BASE_URL"] ?? "https://api.westlaw.com").replace(/\/$/, "");
    const payload = await fetchJsonWithTimeout(`${baseUrl}/v1/search`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query: params.query,
        jurisdiction: params.jurisdiction,
        source_type: params.type,
        limit: params.limit,
      }),
    });
    return mapCommercialHits(payload, "westlaw", params);
  }

  queryCaseLaw(params: AdapterQueryParams) {
    return this.search({ ...params, type: "case_law" });
  }
  queryStatutes(params: AdapterQueryParams) {
    return this.search({ ...params, type: "statute" });
  }
  queryRegulations(params: AdapterQueryParams) {
    return this.search({ ...params, type: "regulation" });
  }
}

/**
 * Custom firm-configured legal API adapter. Fails closed unless baseUrl is configured.
 */
export class CustomLegalAdapter implements LegalSourceAdapter {
  readonly provider: LegalProvider = "custom";

  isConfigured(baseUrl?: string | null): boolean {
    return Boolean(baseUrl?.trim());
  }

  private async search(params: AdapterQueryParams): Promise<LegalResearchPassage[]> {
    const baseUrl = params.baseUrl?.trim();
    if (!baseUrl) {
      throw new AdapterNotConfiguredError("custom", "legal_source.base_url");
    }
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    const apiKey = process.env["CUSTOM_LEGAL_API_KEY"]?.trim();
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

    const payload = await fetchJsonWithTimeout(`${baseUrl.replace(/\/$/, "")}/search`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        query: params.query,
        jurisdiction: params.jurisdiction,
        type: params.type,
        limit: params.limit,
      }),
    });
    return mapCommercialHits(payload, "custom", params);
  }

  queryCaseLaw(params: AdapterQueryParams) {
    return this.search({ ...params, type: "case_law" });
  }
  queryStatutes(params: AdapterQueryParams) {
    return this.search({ ...params, type: "statute" });
  }
  queryRegulations(params: AdapterQueryParams) {
    return this.search({ ...params, type: "regulation" });
  }
}

const ADAPTERS: Record<LegalProvider, LegalSourceAdapter> = {
  lexisnexis: new LexisNexisAdapter(),
  westlaw: new WestlawAdapter(),
  custom: new CustomLegalAdapter(),
  // EDGAR adapter shares the commercial interface but fails closed unless SEC_EDGAR_ENABLED=true
  edgar: {
    provider: "edgar",
    isConfigured: () => process.env["SEC_EDGAR_ENABLED"] === "true",
    queryCaseLaw: async () => {
      throw new AdapterNotConfiguredError("edgar", "SEC_EDGAR_ENABLED");
    },
    queryStatutes: async () => {
      throw new AdapterNotConfiguredError("edgar", "SEC_EDGAR_ENABLED");
    },
    queryRegulations: async (params) => {
      if (process.env["SEC_EDGAR_ENABLED"] !== "true") {
        throw new AdapterNotConfiguredError("edgar", "SEC_EDGAR_ENABLED");
      }
      const encoded = encodeURIComponent(params.query.slice(0, 120));
      const url = `https://efts.sec.gov/LATEST/search-index?q=${encoded}&forms=10-K,10-Q,8-K`;
      const data = (await fetchJsonWithTimeout(url, {
        headers: {
          "User-Agent": process.env["SEC_EDGAR_USER_AGENT"] ?? "HarveyLegalAI/1.0 (compliance@harvey.ai)",
          Accept: "application/json",
        },
      })) as { hits?: { hits?: Array<{ _id?: string; _source?: { form?: string; file_date?: string; display_names?: string[] } }> } };
      const hits = data.hits?.hits ?? [];
      const freshness = computeFreshness(params.lastUpdated);
      const lastUpdatedIso = params.lastUpdated ? params.lastUpdated.toISOString() : null;
      return hits.slice(0, params.limit).map((h, i) => {
        const company = h._source?.display_names?.[0] ?? "SEC Registrant";
        const form = h._source?.form ?? "Filing";
        const date = h._source?.file_date ?? "undated";
        return {
          id: `edgar:${h._id ?? i}`,
          sourceId: params.sourceId,
          provider: "edgar",
          sourceName: params.sourceName,
          type: "sec",
          jurisdiction: params.jurisdiction,
          title: `${company} (${form})`,
          citation: `SEC ${form}, ${company} (${date})`,
          snippet: `SEC ${form} filing by ${company} dated ${date}.`,
          freshness,
          lastUpdated: lastUpdatedIso,
        };
      });
    },
  },
};

export function getLegalAdapter(provider: string): LegalSourceAdapter {
  const normalized = provider.toLowerCase() as LegalProvider;
  return ADAPTERS[normalized] ?? ADAPTERS.custom;
}

export async function queryLegalAdapter(adapter: LegalSourceAdapter, params: AdapterQueryParams): Promise<LegalResearchPassage[]> {
  if (params.type === "case_law") return adapter.queryCaseLaw(params);
  if (params.type === "statute") return adapter.queryStatutes(params);
  return adapter.queryRegulations(params);
}

export type CiteCheckStatus = "verified" | "needs_review" | "issue_found";

export interface CiteCheckInput {
  citation: string;
  quote?: string;
}

export interface CiteCheckResult {
  citation: string;
  quote?: string;
  status: CiteCheckStatus;
  reason: string;
  matchedPassageId?: string;
  matchedCitation?: string;
}

function normalizeToken(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function verifyLegalCitations(
  claims: CiteCheckInput[],
  passages: LegalResearchPassage[],
): CiteCheckResult[] {
  return claims.map((claim) => {
    const normCite = normalizeToken(claim.citation);
    if (!normCite) {
      return {
        citation: claim.citation,
        quote: claim.quote,
        status: "issue_found",
        reason: "Empty or unparseable citation",
      };
    }

    const match = passages.find((p) => {
      const pCite = normalizeToken(p.citation);
      const pPin = p.pinCite ? normalizeToken(p.pinCite) : "";
      const pTitle = normalizeToken(p.title);
      return pCite.includes(normCite) || normCite.includes(pCite) || (pPin && normCite.includes(pPin)) || (pTitle && normCite.includes(pTitle));
    });

    if (!match) {
      return {
        citation: claim.citation,
        quote: claim.quote,
        status: "issue_found",
        reason: "Citation not found in retrieved legal authorities",
      };
    }

    if (claim.quote) {
      const normQuote = normalizeToken(claim.quote);
      const normSnippet = normalizeToken(match.snippet);
      if (!normSnippet.includes(normQuote)) {
        return {
          citation: claim.citation,
          quote: claim.quote,
          status: "needs_review",
          reason: "Authority found, but quoted text does not match retrieved passage verbatim",
          matchedPassageId: match.id,
          matchedCitation: match.citation,
        };
      }
    }

    return {
      citation: claim.citation,
      quote: claim.quote,
      status: "verified",
      reason: match.freshness === "stale"
        ? "Verified against retrieved authority (note: source is marked stale)"
        : "Verified against retrieved authority",
      matchedPassageId: match.id,
      matchedCitation: match.citation,
    };
  });
}
