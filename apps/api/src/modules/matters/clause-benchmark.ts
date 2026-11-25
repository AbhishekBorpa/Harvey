export type ClauseCategory =
  | "Limitation of Liability"
  | "Indemnification"
  | "Termination & Notice"
  | "Governing Law"
  | "Confidentiality"
  | "Assignment";

export interface ClauseBenchmarkChunk {
  documentId: string;
  documentName: string;
  page: number;
  text: string;
}

export interface DocumentClauseMatch {
  documentId: string;
  documentName: string;
  category: ClauseCategory;
  found: boolean;
  page: number | null;
  excerpt: string | null;
  normalizedValue: string | null;
  isOutlier: boolean;
  outlierReason: string | null;
}

export interface ClauseCategorySummary {
  category: ClauseCategory;
  coverageCount: number;
  totalDocuments: number;
  outlierCount: number;
  dominantValue: string | null;
}

const CLAUSE_SPECS: Array<{
  category: ClauseCategory;
  pattern: RegExp;
  extractValue: (sentence: string) => string | null;
}> = [
  {
    category: "Limitation of Liability",
    pattern: /\b(limitation of liability|aggregate liability|liability.*cap|not exceed)\b/i,
    extractValue: (s) => {
      if (/\b(uncapped|unlimited liability)\b/i.test(s)) return "Uncapped";
      const m = s.match(/(?:\$\s*[\d,]+(?:\.\d+)?(?:\s*(?:million|billion|M|B))?|\b\d+\s+months\b|\b12\s+months\b)/i);
      return m ? m[0].replace(/\s+/g, " ").trim() : "Capped (custom)";
    },
  },
  {
    category: "Indemnification",
    pattern: /\b(indemnif(?:y|ication)|hold harmless)\b/i,
    extractValue: (s) => (/\bmutual|each party\b/i.test(s) ? "Mutual" : "One-way / Specific"),
  },
  {
    category: "Termination & Notice",
    pattern: /\b(terminat(?:e|ion)|notice\s+period|cure\s+period)\b/i,
    extractValue: (s) => {
      const m = s.match(/\b(\d+)\s*(?:calendar\s+|business\s+)?days?\b/i);
      return m ? `${m[1]} days` : "Notice unspecified";
    },
  },
  {
    category: "Governing Law",
    pattern: /\b(governing\s+law|construed\s+in\s+accordance|jurisdiction)\b/i,
    extractValue: (s) => {
      const m = s.match(/\b(Delaware|New York|California|Texas|England and Wales|England|Singapore)\b/i);
      return m ? m[1] : "Other jurisdiction";
    },
  },
  {
    category: "Confidentiality",
    pattern: /\b(confidential\s+information|non-disclosure|confidentiality)\b/i,
    extractValue: (s) => {
      const m = s.match(/\b(\d+|two|three|five)\s+years?\b/i);
      return m ? `${m[1]} years` : "Standard";
    },
  },
  {
    category: "Assignment",
    pattern: /\b(assign(?:ment|able)?|change\s+of\s+control)\b/i,
    extractValue: (s) => (/\bprior\s+written\s+consent\b/i.test(s) ? "Consent required" : "Permitted / Conditional"),
  },
];

export function benchmarkMatterClauses(
  docs: Array<{ id: string; name: string }>,
  chunks: ClauseBenchmarkChunk[],
): {
  categories: ClauseCategorySummary[];
  matches: DocumentClauseMatch[];
} {
  const chunksByDoc = new Map<string, ClauseBenchmarkChunk[]>();
  for (const c of chunks) {
    const list = chunksByDoc.get(c.documentId) ?? [];
    list.push(c);
    chunksByDoc.set(c.documentId, list);
  }

  const matches: DocumentClauseMatch[] = [];
  const categories: ClauseCategorySummary[] = [];

  for (const spec of CLAUSE_SPECS) {
    const catMatches: DocumentClauseMatch[] = [];
    const valueCounts = new Map<string, number>();

    for (const d of docs) {
      const docChunks = chunksByDoc.get(d.id) ?? [];
      let matched: { page: number; excerpt: string; value: string | null } | null = null;

      for (const c of docChunks) {
        const sentences = c.text
          .replace(/\s+/g, " ")
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.trim())
          .filter(Boolean);

        for (const s of sentences) {
          if (spec.pattern.test(s)) {
            matched = {
              page: c.page,
              excerpt: s.length > 220 ? `${s.slice(0, 220)}…` : s,
              value: spec.extractValue(s),
            };
            break;
          }
        }
        if (matched) break;
      }

      if (matched?.value) {
        valueCounts.set(matched.value, (valueCounts.get(matched.value) ?? 0) + 1);
      }

      catMatches.push({
        documentId: d.id,
        documentName: d.name,
        category: spec.category,
        found: matched !== null,
        page: matched?.page ?? null,
        excerpt: matched?.excerpt ?? null,
        normalizedValue: matched?.value ?? null,
        isOutlier: false,
        outlierReason: null,
      });
    }

    // Determine dominant value when >= 2 docs have values
    let dominantValue: string | null = null;
    let maxCount = 0;
    for (const [val, cnt] of valueCounts.entries()) {
      if (cnt > maxCount) {
        maxCount = cnt;
        dominantValue = val;
      }
    }

    let outlierCount = 0;
    for (const m of catMatches) {
      if (m.normalizedValue === "Uncapped") {
        m.isOutlier = true;
        m.outlierReason = "Uncapped liability risk";
        outlierCount += 1;
      } else if (
        dominantValue &&
        maxCount >= 2 &&
        m.found &&
        m.normalizedValue &&
        m.normalizedValue !== dominantValue
      ) {
        m.isOutlier = true;
        m.outlierReason = `Differs from portfolio norm (${dominantValue})`;
        outlierCount += 1;
      }
      matches.push(m);
    }

    categories.push({
      category: spec.category,
      coverageCount: catMatches.filter((m) => m.found).length,
      totalDocuments: docs.length,
      outlierCount,
      dominantValue: maxCount >= 2 ? dominantValue : null,
    });
  }

  return { categories, matches };
}
