export type CiteCheckStatus = "verified" | "needs_review" | "issue_found";

export interface CiteCheckDocument {
  id: string;
  matterId: string | null;
  name: string;
  currentVersion: number;
}

export interface CiteCheckChunk {
  documentId: string;
  page: number;
  text: string;
}

export interface ExtractedCitation {
  id: string;
  rawCitation: string;
  start: number;
  end: number;
  docQuery: string | null;
  page: number | null;
  quote: string | null;
}

export interface CiteCheckFinding {
  id: string;
  rawCitation: string;
  start: number;
  end: number;
  status: CiteCheckStatus;
  reason: string;
  docQuery: string | null;
  requestedPage: number | null;
  quote: string | null;
  matchedDocument: {
    id: string;
    name: string;
    matterId: string | null;
    page: number | null;
    excerpt: string | null;
  } | null;
  suggestedFix: {
    label: string;
    replacement: string;
  } | null;
}

export interface CiteCheckSummary {
  total: number;
  verified: number;
  needs_review: number;
  issue_found: number;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripExtension(name: string): string {
  return name.replace(/\.[a-z0-9]{2,5}$/i, "").trim();
}

function wordOverlapRatio(quote: string, target: string): number {
  const quoteWords = normalizeText(quote)
    .split(" ")
    .filter((w) => w.length >= 3);
  if (quoteWords.length === 0) return 0;
  const targetSet = new Set(normalizeText(target).split(" "));
  let hits = 0;
  for (const word of quoteWords) {
    if (targetSet.has(word)) hits += 1;
  }
  return hits / quoteWords.length;
}

function extractPrecedingQuote(text: string, citationStart: number): string | null {
  const windowStart = Math.max(0, citationStart - 260);
  const before = text.slice(windowStart, citationStart);
  const quoteMatch = before.match(/["\u201C]([^"\u201D]{12,240})["\u201D]\s*$/);
  return quoteMatch ? quoteMatch[1].trim() : null;
}

export function extractCitationsAndQuotes(text: string): ExtractedCitation[] {
  const findings: ExtractedCitation[] = [];
  // Matches:
  // 1) [DocName, p. 3] / [DocName, page 3] / [DocName p. 3] / [DocName]
  // 2) (DocName, p. 3) / (DocName, page 3) / (p. 3)
  const pattern =
    /\[([^\]\n]{1,120}?)(?:,?\s*(?:p\.?|page)\s*(\d{1,5}))?\]|\(([^()\n]{1,120}?),\s*(?:p\.?|page)\s*(\d{1,5})\)|\(\s*(?:p\.?|page)\s*(\d{1,5})\s*\)/gi;

  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = pattern.exec(text)) !== null) {
    const rawCitation = match[0];
    const start = match.index;
    const end = start + rawCitation.length;

    let docQuery: string | null = null;
    let page: number | null = null;

    if (match[1] !== undefined) {
      const inner = match[1].trim();
      const pinOnly = inner.match(/^(?:p\.?|page)\s*(\d{1,5})$/i);
      if (pinOnly) {
        page = parseInt(pinOnly[1], 10);
      } else {
        docQuery = inner.replace(/,\s*$/, "").trim() || null;
        if (match[2]) page = parseInt(match[2], 10);
      }
    } else if (match[3] !== undefined && match[4] !== undefined) {
      docQuery = match[3].trim() || null;
      page = parseInt(match[4], 10);
    } else if (match[5] !== undefined) {
      page = parseInt(match[5], 10);
    }

    // Skip markdown links or trivial numeric footnotes like [1] unless it's a pin-cite or doc name
    if (docQuery && /^\d+$/.test(docQuery)) {
      continue;
    }

    idx += 1;
    findings.push({
      id: `cite-${idx}`,
      rawCitation,
      start,
      end,
      docQuery,
      page,
      quote: extractPrecedingQuote(text, start),
    });
  }

  return findings;
}

function matchDocument(docQuery: string | null, docs: CiteCheckDocument[]): CiteCheckDocument | null {
  if (docs.length === 0) return null;
  if (!docQuery) {
    return docs.length === 1 ? docs[0] : null;
  }
  const q = normalizeText(stripExtension(docQuery));
  if (!q) return null;

  // 1. Exact stem match
  for (const d of docs) {
    if (normalizeText(stripExtension(d.name)) === q) return d;
  }
  // 2. Substring match
  for (const d of docs) {
    const normName = normalizeText(stripExtension(d.name));
    if (normName.includes(q) || q.includes(normName)) return d;
  }
  return null;
}

function makeExcerpt(text: string, quote?: string | null): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed.length <= 180) return trimmed;
  if (quote) {
    const idx = trimmed.toLowerCase().indexOf(quote.toLowerCase().slice(0, 20));
    if (idx >= 0) {
      const start = Math.max(0, idx - 40);
      const slice = trimmed.slice(start, start + 180);
      return `${start > 0 ? "…" : ""}${slice}${start + 180 < trimmed.length ? "…" : ""}`;
    }
  }
  return `${trimmed.slice(0, 180)}…`;
}

export function verifyDraftCitations(input: {
  text: string;
  docs: CiteCheckDocument[];
  chunks: CiteCheckChunk[];
}): { summary: CiteCheckSummary; findings: CiteCheckFinding[] } {
  const extracted = extractCitationsAndQuotes(input.text);
  const chunksByDoc = new Map<string, CiteCheckChunk[]>();
  for (const c of input.chunks) {
    const list = chunksByDoc.get(c.documentId) ?? [];
    list.push(c);
    chunksByDoc.set(c.documentId, list);
  }

  const findings: CiteCheckFinding[] = extracted.map((item) => {
    const doc = matchDocument(item.docQuery, input.docs);
    if (!doc) {
      return {
        id: item.id,
        rawCitation: item.rawCitation,
        start: item.start,
        end: item.end,
        status: "issue_found",
        reason: item.docQuery
          ? `Document "${item.docQuery}" was not found in your permitted matter scope.`
          : "No document name was specified and multiple documents exist in scope.",
        docQuery: item.docQuery,
        requestedPage: item.page,
        quote: item.quote,
        matchedDocument: null,
        suggestedFix: null,
      };
    }

    const docChunks = chunksByDoc.get(doc.id) ?? [];
    const availablePages = Array.from(new Set(docChunks.map((c) => c.page))).sort((a, b) => a - b);

    // Helper to search for quote across all pages of doc
    const findQuoteInDoc = (quote: string) => {
      const normQuote = normalizeText(quote);
      let bestFuzzy: { page: number; score: number; text: string } | null = null;
      for (const c of docChunks) {
        if (normalizeText(c.text).includes(normQuote)) {
          return { exact: true, page: c.page, text: c.text };
        }
        const score = wordOverlapRatio(quote, c.text);
        if (score >= 0.55 && (!bestFuzzy || score > bestFuzzy.score)) {
          bestFuzzy = { page: c.page, score, text: c.text };
        }
      }
      if (bestFuzzy) {
        return { exact: false, page: bestFuzzy.page, text: bestFuzzy.text };
      }
      return null;
    };

    if (item.page !== null) {
      const pageChunks = docChunks.filter((c) => c.page === item.page);
      if (pageChunks.length === 0) {
        const quoteHit = item.quote ? findQuoteInDoc(item.quote) : null;
        return {
          id: item.id,
          rawCitation: item.rawCitation,
          start: item.start,
          end: item.end,
          status: "issue_found",
          reason:
            availablePages.length > 0
              ? `Page ${item.page} not found in ${doc.name} (indexed pages: ${availablePages.join(", ")}).`
              : `No indexed pages found for ${doc.name}.`,
          docQuery: item.docQuery,
          requestedPage: item.page,
          quote: item.quote,
          matchedDocument: {
            id: doc.id,
            name: doc.name,
            matterId: doc.matterId,
            page: quoteHit?.page ?? null,
            excerpt: quoteHit ? makeExcerpt(quoteHit.text, item.quote) : null,
          },
          suggestedFix: quoteHit
            ? {
                label: `Update pin-cite to p. ${quoteHit.page}`,
                replacement: `[${doc.name}, p. ${quoteHit.page}]`,
              }
            : availablePages.length > 0
              ? {
                  label: `Use p. ${availablePages[0]}`,
                  replacement: `[${doc.name}, p. ${availablePages[0]}]`,
                }
              : null,
        };
      }

      const pageText = pageChunks.map((c) => c.text).join(" ");
      if (item.quote) {
        const normQuote = normalizeText(item.quote);
        if (normalizeText(pageText).includes(normQuote)) {
          return {
            id: item.id,
            rawCitation: item.rawCitation,
            start: item.start,
            end: item.end,
            status: "verified",
            reason: `Quote and pin-cite verified against ${doc.name} (p. ${item.page}).`,
            docQuery: item.docQuery,
            requestedPage: item.page,
            quote: item.quote,
            matchedDocument: {
              id: doc.id,
              name: doc.name,
              matterId: doc.matterId,
              page: item.page,
              excerpt: makeExcerpt(pageText, item.quote),
            },
            suggestedFix: null,
          };
        }

        const pageOverlap = wordOverlapRatio(item.quote, pageText);
        if (pageOverlap >= 0.55) {
          return {
            id: item.id,
            rawCitation: item.rawCitation,
            start: item.start,
            end: item.end,
            status: "needs_review",
            reason: `Quote wording differs slightly from ${doc.name} p. ${item.page} (${Math.round(pageOverlap * 100)}% word match).`,
            docQuery: item.docQuery,
            requestedPage: item.page,
            quote: item.quote,
            matchedDocument: {
              id: doc.id,
              name: doc.name,
              matterId: doc.matterId,
              page: item.page,
              excerpt: makeExcerpt(pageText, item.quote),
            },
            suggestedFix: null,
          };
        }

        const elsewhere = findQuoteInDoc(item.quote);
        if (elsewhere) {
          return {
            id: item.id,
            rawCitation: item.rawCitation,
            start: item.start,
            end: item.end,
            status: "issue_found",
            reason: `Quoted passage was not found on p. ${item.page}, but appears on p. ${elsewhere.page} of ${doc.name}.`,
            docQuery: item.docQuery,
            requestedPage: item.page,
            quote: item.quote,
            matchedDocument: {
              id: doc.id,
              name: doc.name,
              matterId: doc.matterId,
              page: elsewhere.page,
              excerpt: makeExcerpt(elsewhere.text, item.quote),
            },
            suggestedFix: {
              label: `Update pin-cite to p. ${elsewhere.page}`,
              replacement: `[${doc.name}, p. ${elsewhere.page}]`,
            },
          };
        }

        return {
          id: item.id,
          rawCitation: item.rawCitation,
          start: item.start,
          end: item.end,
          status: "issue_found",
          reason: `Quoted passage was not found in ${doc.name} (p. ${item.page}).`,
          docQuery: item.docQuery,
          requestedPage: item.page,
          quote: item.quote,
          matchedDocument: {
            id: doc.id,
            name: doc.name,
            matterId: doc.matterId,
            page: item.page,
            excerpt: makeExcerpt(pageText),
          },
          suggestedFix: null,
        };
      }

      return {
        id: item.id,
        rawCitation: item.rawCitation,
        start: item.start,
        end: item.end,
        status: "verified",
        reason: `Document and pin-cite (p. ${item.page}) verified in ${doc.name}.`,
        docQuery: item.docQuery,
        requestedPage: item.page,
        quote: null,
        matchedDocument: {
          id: doc.id,
          name: doc.name,
          matterId: doc.matterId,
          page: item.page,
          excerpt: makeExcerpt(pageText),
        },
        suggestedFix: null,
      };
    }

    // No page number specified
    if (item.quote) {
      const quoteHit = findQuoteInDoc(item.quote);
      if (quoteHit && quoteHit.exact) {
        return {
          id: item.id,
          rawCitation: item.rawCitation,
          start: item.start,
          end: item.end,
          status: "needs_review",
          reason: `Quote matched in ${doc.name} on p. ${quoteHit.page}, but pin-cite is missing.`,
          docQuery: item.docQuery,
          requestedPage: null,
          quote: item.quote,
          matchedDocument: {
            id: doc.id,
            name: doc.name,
            matterId: doc.matterId,
            page: quoteHit.page,
            excerpt: makeExcerpt(quoteHit.text, item.quote),
          },
          suggestedFix: {
            label: `Add pin-cite p. ${quoteHit.page}`,
            replacement: `[${doc.name}, p. ${quoteHit.page}]`,
          },
        };
      }
    }

    return {
      id: item.id,
      rawCitation: item.rawCitation,
      start: item.start,
      end: item.end,
      status: "needs_review",
      reason: `Document "${doc.name}" exists in scope, but pin-cite (page number) is missing.`,
      docQuery: item.docQuery,
      requestedPage: null,
      quote: item.quote,
      matchedDocument: {
        id: doc.id,
        name: doc.name,
        matterId: doc.matterId,
        page: availablePages[0] ?? null,
        excerpt: docChunks[0] ? makeExcerpt(docChunks[0].text) : null,
      },
      suggestedFix:
        availablePages.length > 0
          ? {
              label: `Add pin-cite p. ${availablePages[0]}`,
              replacement: `[${doc.name}, p. ${availablePages[0]}]`,
            }
          : null,
    };
  });

  const summary: CiteCheckSummary = {
    total: findings.length,
    verified: findings.filter((f) => f.status === "verified").length,
    needs_review: findings.filter((f) => f.status === "needs_review").length,
    issue_found: findings.filter((f) => f.status === "issue_found").length,
  };

  return { summary, findings };
}
