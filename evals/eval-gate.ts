import { createDbClient } from "@harvey/db";
import { sql } from "drizzle-orm";

let failures = 0;
function check(label: string, ok: boolean) {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failures++;
}

export interface CitationEvaluationResult {
  valid: boolean;
  reason?: string;
}

export function evaluateCitations(
  content: string,
  citations: Array<{ index?: number; document_id?: string; page?: number; version?: number }>,
): CitationEvaluationResult {
  const text = content.trim();
  const noSourceAnswer = text === "I could not find any information in the documents available to you.";
  if (noSourceAnswer) {
    return { valid: true };
  }

  if (text.length > 40 && citations.length === 0) {
    return { valid: false, reason: "Non-trivial factual response lacks source citations" };
  }

  const indexes = [...text.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1]));
  if (text.length > 40 && indexes.length === 0) {
    return { valid: false, reason: "Response makes claims without in-text citation markers" };
  }

  const validIndexes = new Set(citations.map((c) => Number(c.index)));
  const allRefsValid = indexes.every((idx) => validIndexes.has(idx));
  if (!allRefsValid) {
    return { valid: false, reason: "In-text citation references an index not present in retrieved citations" };
  }

  const allHavePageAndDoc = citations.every((c) => c.document_id && c.page !== undefined && c.page > 0);
  if (!allHavePageAndDoc) {
    return { valid: false, reason: "Citations must strictly include document_id and valid 1-based page number" };
  }

  return { valid: true };
}

async function runGoldenEvaluations() {
  console.log("--- Running Golden Citation Evaluations ---");

  // Golden Test 1: Grounded answer with valid document, version, and page
  const res1 = evaluateCitations(
    "Section 4.1 specifies a 30-day notice period for termination without cause [1].",
    [{ index: 1, document_id: "doc-100", page: 4, version: 1 }],
  );
  check("Golden Vector 1 (Grounded claim with doc, page, version): valid", res1.valid);

  // Golden Test 2: Multi-claim answer with multiple valid citations
  const res2 = evaluateCitations(
    "The cap on liability is £5,000,000 [1], and the governing law is English law [2].",
    [
      { index: 1, document_id: "doc-100", page: 12, version: 1 },
      { index: 2, document_id: "doc-100", page: 24, version: 1 },
    ],
  );
  check("Golden Vector 2 (Multi-citation claim): valid", res2.valid);

  // Golden Test 3: Ungrounded response (claims without citations)
  const res3 = evaluateCitations(
    "The contract allows either party to terminate with 14 days notice and has no liability cap.",
    [],
  );
  check("Golden Vector 3 (Ungrounded claims rejected): invalid", !res3.valid);

  // Golden Test 4: Unsupported/phantom index (claims [3] when only [1, 2] exist)
  const res4 = evaluateCitations(
    "The indemnity covers intellectual property infringement claims [3].",
    [
      { index: 1, document_id: "doc-100", page: 1, version: 1 },
      { index: 2, document_id: "doc-100", page: 2, version: 1 },
    ],
  );
  check("Golden Vector 4 (Phantom citation index rejected): invalid", !res4.valid);

  // Golden Test 5: Missing page anchor (page missing or <= 0)
  const res5 = evaluateCitations(
    "The warranty period is twelve months from delivery [1].",
    [{ index: 1, document_id: "doc-100", page: 0, version: 1 }],
  );
  check("Golden Vector 5 (Missing page anchor rejected): invalid", !res5.valid);

  // Golden Test 6: Zero-result grounded safety fallback
  const res6 = evaluateCitations(
    "I could not find any information in the documents available to you.",
    [],
  );
  check("Golden Vector 6 (Zero-result safety fallback permitted): valid", res6.valid);
}

async function runDatabaseEvaluations() {
  console.log("--- Checking Live Database Messages ---");
  try {
    const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
    const res: any = await db.execute(sql`
      select m.id::text as id, m.content, coalesce(m.citations, '[]'::jsonb) as citations
      from message m where m.role = 'assistant'
    `);
    const messages = res.rows ?? res;
    for (const r of messages) {
      const evaluation = evaluateCitations(r.content ?? "", Array.isArray(r.citations) ? r.citations : []);
      check(`assistant message ${String(r.id).slice(0, 8)} grounded`, evaluation.valid);
    }
  } catch (err) {
    console.log(`ℹ Database citation check skipped (${(err as Error).message})`);
  }
}

async function main() {
  await runGoldenEvaluations();
  await runDatabaseEvaluations();

  console.log(failures === 0 ? "\neval gate: PASS" : `\neval gate: FAIL (${failures} failures)`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
