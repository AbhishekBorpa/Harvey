export interface SuggestedReviewColumn {
  key: string;
  name: string;
  type: "Text" | "Date" | "Currency" | "Boolean";
  prompt: string;
  required: boolean;
}

const KEYWORD_COLUMNS: Array<{
  pattern: RegExp;
  column: SuggestedReviewColumn;
}> = [
  {
    pattern: /\b(part(?:y|ies)|counterpart(?:y|ies))\b/i,
    column: {
      key: "agreement_parties",
      name: "Agreement Parties",
      type: "Text",
      prompt: "Identify all contracting parties and their legal roles.",
      required: true,
    },
  },
  {
    pattern: /\b(governing\s+law|jurisdiction|venue)\b/i,
    column: {
      key: "governing_law",
      name: "Governing Law",
      type: "Text",
      prompt: "Extract the governing law and exclusive jurisdiction/venue.",
      required: true,
    },
  },
  {
    pattern: /\b(liability|cap|damages|indemnif\w*)\b/i,
    column: {
      key: "liability_cap",
      name: "Limitation of Liability",
      type: "Currency",
      prompt: "Extract the aggregate liability cap and any carve-outs.",
      required: true,
    },
  },
  {
    pattern: /\b(terminat\w*|notice\s+period|cure)\b/i,
    column: {
      key: "termination_notice",
      name: "Termination & Notice",
      type: "Text",
      prompt: "Extract termination for convenience/breach rights and notice periods.",
      required: true,
    },
  },
  {
    pattern: /\b(renew\w*|auto-?renew\w*|term|expir\w*)\b/i,
    column: {
      key: "renewal_terms",
      name: "Term & Auto-Renewal",
      type: "Text",
      prompt: "Extract initial term, renewal mechanics, and opt-out notice window.",
      required: true,
    },
  },
  {
    pattern: /\b(assign\w*|change\s+of\s+control|consent)\b/i,
    column: {
      key: "assignment_coc",
      name: "Assignment / Change of Control",
      type: "Text",
      prompt: "Summarize assignment restrictions and change-of-control consent triggers.",
      required: true,
    },
  },
  {
    pattern: /\b(confidential\w*|nda|non-disclosure)\b/i,
    column: {
      key: "confidentiality_term",
      name: "Confidentiality Survival",
      type: "Text",
      prompt: "Extract confidentiality obligations, exceptions, and survival duration.",
      required: true,
    },
  },
  {
    pattern: /\b(subprocessor|gdpr|privacy|breach|data)\b/i,
    column: {
      key: "data_protection",
      name: "Data Protection & Breach SLA",
      type: "Text",
      prompt: "Extract breach notification SLA, subprocessor rules, and transfer mechanisms.",
      required: true,
    },
  },
  {
    pattern: /\b(effective\s+date|execution\s+date|date)\b/i,
    column: {
      key: "effective_date",
      name: "Effective Date",
      type: "Date",
      prompt: "Extract the effective or execution date of the document.",
      required: true,
    },
  },
];

export function suggestReviewTableColumns(goal: string): {
  suggestedName: string;
  columns: SuggestedReviewColumn[];
} {
  const matched: SuggestedReviewColumn[] = [];
  for (const item of KEYWORD_COLUMNS) {
    if (item.pattern.test(goal)) {
      matched.push(item.column);
    }
  }

  if (matched.length === 0) {
    matched.push(
      KEYWORD_COLUMNS[0]!.column,
      KEYWORD_COLUMNS[1]!.column,
      KEYWORD_COLUMNS[2]!.column,
      KEYWORD_COLUMNS[3]!.column,
    );
  }

  const trimmed = goal.trim();
  const suggestedName =
    trimmed.length > 0
      ? `${trimmed.slice(0, 48).replace(/[.,;:!?]+$/, "")} Review`
      : "AI-Generated Review Table";

  return { suggestedName, columns: matched };
}
