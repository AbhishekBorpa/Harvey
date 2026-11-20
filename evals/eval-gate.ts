import { createDbClient } from "@harvey/db";
import { sql } from "drizzle-orm";

const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");

let failures = 0;
function check(label: string, ok: boolean) {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failures++;
}

async function main() {
  // Citation check: every assistant message with non-trivial content carries ≥1 citation.
  const res: any = await db.execute(sql`
    select m.id::text as id, m.content, coalesce(m.citations, '[]'::jsonb) as citations
    from message m where m.role = 'assistant'
  `);
  const messages = res.rows ?? res;
  for (const r of messages) {
    const text = String(r.content ?? "").trim();
    const citations = Array.isArray(r.citations) ? r.citations : [];
    const noSourceAnswer = text === "I could not find any information in the documents available to you.";
    const noCite = text.length > 40 && !noSourceAnswer && citations.length === 0;
    check(`assistant message ${r.id.slice(0, 8)} has citation`, !noCite);

    if (!noSourceAnswer) {
      const indexes = [...text.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1]));
      const validIndexes = new Set(citations.map((citation: { index?: number }) => Number(citation.index)));
      const allRefsValid = indexes.length > 0 && indexes.every((index) => validIndexes.has(index));
      check(`assistant message ${r.id.slice(0, 8)} citations are supported`, allRefsValid);
    }
  }

  console.log(failures === 0 ? "eval gate: PASS" : `eval gate: FAIL (${failures})`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
