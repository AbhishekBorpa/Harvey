export interface FactSourceChunk {
  documentId: string;
  documentName: string;
  page: number;
  text: string;
}

export interface ExtractedFactRecord {
  documentId: string;
  documentName: string;
  page: number;
  eventDate: string | null;
  sortDate: string | null;
  factType: "event" | "claim" | "obligation" | "contradiction";
  summary: string;
  entities: string[];
  issues: string[];
  conflictStatus: "none" | "conflict";
  conflictNote: string | null;
  sourceExcerpt: string;
}

const MONTHS: Record<string, string> = {
  january: "01", jan: "01",
  february: "02", feb: "02",
  march: "03", mar: "03",
  april: "04", apr: "04",
  may: "05",
  june: "06", jun: "06",
  july: "07", jul: "07",
  august: "08", aug: "08",
  september: "09", sep: "09", sept: "09",
  october: "10", oct: "10",
  november: "11", nov: "11",
  december: "12", dec: "12",
};

const ISSUE_KEYWORDS: Array<{ issue: string; pattern: RegExp }> = [
  { issue: "Liability", pattern: /\b(liability|liable|cap|damages|indemnif(?:y|ication))\b/i },
  { issue: "Termination", pattern: /\b(terminat(?:e|ion)|cancel(?:lation)?|notice\s+period|breach)\b/i },
  { issue: "Payment", pattern: /\b(pay(?:ment|able)?|fee|price|invoice|amount|million|usd|\$\s*\d)\b/i },
  { issue: "Delivery", pattern: /\b(deliver(?:y|ed)?|shipment|milestone|acceptance|deadline)\b/i },
  { issue: "Confidentiality", pattern: /\b(confidential(?:ity)?|nda|non-disclosure|disclos(?:e|ure))\b/i },
  { issue: "Governing Law", pattern: /\b(governing\s+law|jurisdiction|arbitration|venue|delaware|new\s+york|england)\b/i },
];

const LEGAL_ROLES = [
  "Buyer",
  "Seller",
  "Claimant",
  "Respondent",
  "Plaintiff",
  "Defendant",
  "Licensor",
  "Licensee",
  "Landlord",
  "Tenant",
  "Lender",
  "Borrower",
];

function extractDateFromSentence(sentence: string): { eventDate: string | null; sortDate: string | null } {
  // 1. ISO YYYY-MM-DD
  const iso = sentence.match(/\b(19\d{2}|20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (iso) {
    return { eventDate: iso[0], sortDate: iso[0] };
  }

  // 2. Month DD, YYYY
  const mdy = sentence.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+(\d{1,2}),\s+(19\d{2}|20\d{2})\b/i,
  );
  if (mdy) {
    const m = MONTHS[mdy[1].toLowerCase()] ?? "01";
    const d = mdy[2].padStart(2, "0");
    return { eventDate: mdy[0], sortDate: `${mdy[3]}-${m}-${d}` };
  }

  // 3. DD Month YYYY
  const dmy = sentence.match(
    /\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(19\d{2}|20\d{2})\b/i,
  );
  if (dmy) {
    const m = MONTHS[dmy[2].toLowerCase()] ?? "01";
    const d = dmy[1].padStart(2, "0");
    return { eventDate: dmy[0], sortDate: `${dmy[3]}-${m}-${d}` };
  }

  // 4. Q1..Q4 YYYY
  const qtr = sentence.match(/\bQ([1-4])\s+(19\d{2}|20\d{2})\b/i);
  if (qtr) {
    const monthMap: Record<string, string> = { "1": "01", "2": "04", "3": "07", "4": "10" };
    return { eventDate: qtr[0], sortDate: `${qtr[2]}-${monthMap[qtr[1]]}-01` };
  }

  return { eventDate: null, sortDate: null };
}

function extractEntities(sentence: string): string[] {
  const entities = new Set<string>();

  for (const role of LEGAL_ROLES) {
    if (new RegExp(`\\b${role}\\b`).test(sentence)) {
      entities.add(role);
    }
  }

  // Capitalized multi-word names or corporate entities
  const orgPattern = /\b([A-Z][a-zA-Z0-9&'-]+(?:\s+[A-Z][a-zA-Z0-9&'-]+){0,3}\s+(?:Corp\.?|Corporation|Inc\.?|LLC|LLP|Ltd\.?|Limited|Holdings|Partners|Bank|Group))\b/g;
  let m: RegExpExecArray | null;
  while ((m = orgPattern.exec(sentence)) !== null) {
    entities.add(m[1].trim());
  }

  return Array.from(entities).slice(0, 6);
}

function extractIssues(sentence: string): string[] {
  const issues: string[] = [];
  for (const item of ISSUE_KEYWORDS) {
    if (item.pattern.test(sentence)) {
      issues.push(item.issue);
    }
  }
  return issues;
}

function extractMoneyToken(sentence: string): string | null {
  const money = sentence.match(/(?:\$\s*[\d,]+(?:\.\d+)?(?:\s*(?:million|billion|M|B))?|\b\d+(?:\.\d+)?\s*(?:million|billion)\s*(?:dollars|USD|EUR)?\b)/i);
  return money ? money[0].replace(/\s+/g, " ").trim().toLowerCase() : null;
}

function classifyFactType(sentence: string, hasDate: boolean): "event" | "claim" | "obligation" {
  if (/\b(shall|must|agreed\s+to|required\s+to|covenants?\s+to|obligat(?:ed|ion))\b/i.test(sentence)) {
    return "obligation";
  }
  if (/\b(alleg(?:es?|ed)|claim(?:s|ed)?|contend(?:s|ed)?|disput(?:es?|ed)|assert(?:s|ed)?)\b/i.test(sentence)) {
    return "claim";
  }
  return hasDate ? "event" : "claim";
}

export function extractMatterFacts(chunks: FactSourceChunk[]): ExtractedFactRecord[] {
  const extracted: ExtractedFactRecord[] = [];
  const seenSummaries = new Set<string>();

  for (const c of chunks) {
    const sentences = c.text
      .replace(/\s+/g, " ")
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 24 && s.length <= 420);

    for (const sentence of sentences) {
      const { eventDate, sortDate } = extractDateFromSentence(sentence);
      const issues = extractIssues(sentence);
      const entities = extractEntities(sentence);
      const hasActionSignal = /\b(shall|must|agreed|breached|terminated|paid|delivered|notified|alleged|claimed|disputed|signed|executed|expired)\b/i.test(sentence);
      const hasMoney = extractMoneyToken(sentence) !== null;

      if (!eventDate && !hasActionSignal && !hasMoney && issues.length === 0) {
        continue;
      }

      const dedupKey = `${c.documentId}:${c.page}:${sentence.toLowerCase().slice(0, 80)}`;
      if (seenSummaries.has(dedupKey)) continue;
      seenSummaries.add(dedupKey);

      extracted.push({
        documentId: c.documentId,
        documentName: c.documentName,
        page: c.page,
        eventDate,
        sortDate,
        factType: classifyFactType(sentence, eventDate !== null),
        summary: sentence,
        entities,
        issues,
        conflictStatus: "none",
        conflictNote: null,
        sourceExcerpt: sentence,
      });
    }
  }

  // Cross-document conflict / inconsistency detection:
  // Flag pairs sharing an issue (or entity) that state different dates or different monetary amounts.
  for (let i = 0; i < extracted.length; i += 1) {
    const a = extracted[i]!;
    const aMoney = extractMoneyToken(a.summary);
    for (let j = i + 1; j < extracted.length; j += 1) {
      const b = extracted[j]!;
      if (a.documentId === b.documentId) continue;

      const sharedIssues = a.issues.filter((iss) => b.issues.includes(iss));
      const sharedEntities = a.entities.filter((ent) => b.entities.includes(ent));
      if (sharedIssues.length === 0 && sharedEntities.length === 0) continue;

      const topic = sharedIssues[0] ?? sharedEntities[0] ?? "shared topic";
      const bMoney = extractMoneyToken(b.summary);

      const dateConflict = a.sortDate && b.sortDate && a.sortDate !== b.sortDate;
      const moneyConflict = aMoney && bMoney && aMoney !== bMoney;

      if (dateConflict || moneyConflict) {
        const kind = moneyConflict ? "amount" : "date";
        if (a.conflictStatus === "none") {
          a.conflictStatus = "conflict";
          a.conflictNote = `Conflicting ${kind} on ${topic} vs. ${b.documentName} (p. ${b.page}).`;
        }
        if (b.conflictStatus === "none") {
          b.conflictStatus = "conflict";
          b.conflictNote = `Conflicting ${kind} on ${topic} vs. ${a.documentName} (p. ${a.page}).`;
        }
      }
    }
  }

  return extracted.sort((a, b) => {
    if (a.sortDate && b.sortDate) return a.sortDate.localeCompare(b.sortDate);
    if (a.sortDate) return -1;
    if (b.sortDate) return 1;
    return a.page - b.page;
  });
}
