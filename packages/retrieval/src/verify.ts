export type ClaimVerificationStatus = "verified" | "needs_review" | "issue_found";

export interface VerificationSource {
  index: number;
  documentId: string;
  documentName: string;
  page: number;
  text: string;
}

export interface ClaimVerificationItem {
  sentence: string;
  citedIndexes: number[];
  status: ClaimVerificationStatus;
  issues: string[];
  confidence: number;
}

export interface AnswerVerificationReport {
  claims: ClaimVerificationItem[];
  summary: {
    totalClaims: number;
    verifiedCount: number;
    needsReviewCount: number;
    issueFoundCount: number;
  };
}

const STOPWORDS = new Set([
  "that", "this", "with", "from", "have", "were", "been", "will", "would", "could",
  "should", "about", "their", "there", "which", "where", "when", "what", "than",
  "then", "into", "over", "under", "also", "such", "only", "more", "most", "some",
  "each", "other", "both", "between", "through", "during", "before", "after",
  "shall", "must", "does", "section", "clause", "agreement", "party", "parties",
]);

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeNumberToken(token: string): string {
  return token.replace(/[$,%\s]/g, "").replace(/\.0+$/, "");
}

function extractSentences(answer: string): string[] {
  return answer
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"\[])|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 15 && !/^#{1,6}\s/.test(s));
}

function extractQuotes(sentence: string): string[] {
  const quotes: string[] = [];
  for (const m of sentence.matchAll(/"([^"]{6,})"/g)) {
    if (m[1]) quotes.push(m[1]);
  }
  return quotes;
}

function extractNumericTokens(sentence: string): string[] {
  // Strip citation markers [1], [2] before scanning for numbers
  const cleaned = sentence.replace(/\[\d+\]/g, " ");
  const matches = cleaned.match(/\$?\d[\d,]*(?:\.\d+)?%?/g) ?? [];
  return matches
    .map(normalizeNumberToken)
    .filter((t) => t.length > 0 && !(t.length === 1 && t === "0"));
}

function contentWords(text: string): string[] {
  return normalizeText(text)
    .split(" ")
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
}

export function verifyAnswerClaims(params: {
  answer: string;
  sources: VerificationSource[];
}): AnswerVerificationReport {
  const sourceByIndex = new Map<number, VerificationSource>(
    params.sources.map((s) => [s.index, s]),
  );
  const sentences = extractSentences(params.answer);
  const claims: ClaimVerificationItem[] = [];

  for (const sentence of sentences) {
    const citedIndexes = [...sentence.matchAll(/\[(\d+)\]/g)]
      .map((m) => Number(m[1]))
      .filter((idx) => sourceByIndex.has(idx));

    const targetSources =
      citedIndexes.length > 0
        ? citedIndexes.map((idx) => sourceByIndex.get(idx)!).filter(Boolean)
        : params.sources;

    if (targetSources.length === 0) {
      claims.push({
        sentence,
        citedIndexes,
        status: "issue_found",
        issues: ["No retrieved source available to support claim"],
        confidence: 0,
      });
      continue;
    }

    const combinedNorm = normalizeText(targetSources.map((s) => s.text).join(" "));
    const combinedRawNumbers = new Set(
      (targetSources.map((s) => s.text).join(" ").match(/\$?\d[\d,]*(?:\.\d+)?%?/g) ?? []).map(
        normalizeNumberToken,
      ),
    );

    const issues: string[] = [];
    let hasHardIssue = false;

    if (citedIndexes.length === 0) {
      issues.push("Sentence has no inline citation marker");
    }

    for (const quote of extractQuotes(sentence)) {
      const normQuote = normalizeText(quote);
      if (normQuote && !combinedNorm.includes(normQuote)) {
        hasHardIssue = true;
        issues.push(`Quoted text not found in cited source: "${quote.slice(0, 60)}"`);
      }
    }

    for (const num of extractNumericTokens(sentence)) {
      if (!combinedRawNumbers.has(num)) {
        hasHardIssue = true;
        issues.push(`Numeric/date value "${num}" not found in cited source`);
      }
    }

    const claimWords = contentWords(sentence.replace(/\[\d+\]/g, " "));
    const sourceWords = new Set(contentWords(targetSources.map((s) => s.text).join(" ")));
    const overlapCount = claimWords.filter((w) => sourceWords.has(w)).length;
    const confidence = claimWords.length > 0 ? Number((overlapCount / claimWords.length).toFixed(2)) : 1;

    if (claimWords.length >= 3 && confidence < 0.2) {
      issues.push("Low lexical overlap with cited source passage");
    }

    let status: ClaimVerificationStatus = "verified";
    if (hasHardIssue) {
      status = "issue_found";
    } else if (issues.length > 0) {
      status = "needs_review";
    }

    claims.push({
      sentence,
      citedIndexes,
      status,
      issues,
      confidence,
    });
  }

  return {
    claims,
    summary: {
      totalClaims: claims.length,
      verifiedCount: claims.filter((c) => c.status === "verified").length,
      needsReviewCount: claims.filter((c) => c.status === "needs_review").length,
      issueFoundCount: claims.filter((c) => c.status === "issue_found").length,
    },
  };
}
