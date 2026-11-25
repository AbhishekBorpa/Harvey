export type PlaybookId = "msa" | "nda" | "dpa";
export type PlaybookFindingStatus = "compliant" | "deviation" | "missing";

export interface PlaybookRule {
  id: string;
  clause: string;
  requirement: string;
  detectPattern: RegExp;
  compliantPattern?: RegExp;
  deviationReason?: string;
  recommendedRedline: string;
}

export interface PlaybookFinding {
  id: string;
  clause: string;
  requirement: string;
  source: "playbook" | "firm_guidance";
  status: PlaybookFindingStatus;
  reason: string;
  matchedExcerpt: string | null;
  redlineSuggestion: {
    label: string;
    insertText: string;
  } | null;
}

export interface PlaybookReviewSummary {
  total: number;
  compliant: number;
  deviation: number;
  missing: number;
}

export const CONTRACT_PLAYBOOKS: Record<PlaybookId, { id: PlaybookId; name: string; rules: PlaybookRule[] }> = {
  msa: {
    id: "msa",
    name: "Master Services Agreement (MSA)",
    rules: [
      {
        id: "msa-liability",
        clause: "Limitation of Liability",
        requirement: "Aggregate liability capped at 12 months of fees (or defined dollar cap) with carve-outs for indemnity/confidentiality.",
        detectPattern: /\b(limitation of liability|aggregate liability|liability.*cap|not exceed)\b/i,
        compliantPattern: /(?:\$\s*[\d,]+|\b(?:12\s+months|twelve\s+months|million)\b)/i,
        deviationReason: "Liability clause is present but lacks a clear 12-month fee cap or explicit dollar ceiling.",
        recommendedRedline:
          "++Except for breaches of confidentiality or indemnification obligations, each party's aggregate liability under this Agreement shall not exceed the fees paid or payable in the twelve (12) months preceding the claim.++",
      },
      {
        id: "msa-indemnity",
        clause: "Mutual Indemnification",
        requirement: "Mutual third-party IP and bodily injury/property damage indemnification.",
        detectPattern: /\b(indemnif(?:y|ication)|hold harmless)\b/i,
        compliantPattern: /\b(mutual|each party|third[- ]party|intellectual property)\b/i,
        deviationReason: "Indemnification is referenced, but mutual scope or third-party IP coverage is unclear.",
        recommendedRedline:
          "++Each party shall defend, indemnify, and hold harmless the other party from third-party claims arising from IP infringement or gross negligence.++",
      },
      {
        id: "msa-termination",
        clause: "Termination & Notice Period",
        requirement: "At least 30 days written notice for termination for convenience or cure of material breach.",
        detectPattern: /\b(terminat(?:e|ion)|notice\s+period|cure\s+period)\b/i,
        compliantPattern: /\b(30\s+days|thirty\s+days|60\s+days|sixty\s+days)\b/i,
        deviationReason: "Termination clause is present, but a 30-day written notice / cure period is not specified.",
        recommendedRedline:
          "++Either party may terminate this Agreement for material breach if not cured within thirty (30) days after written notice.++",
      },
      {
        id: "msa-governing-law",
        clause: "Governing Law & Venue",
        requirement: "Explicit governing law and exclusive jurisdiction.",
        detectPattern: /\b(governing\s+law|construed\s+in\s+accordance|jurisdiction|venue)\b/i,
        compliantPattern: /\b(delaware|new\s+york|england|california|texas|exclusive\s+jurisdiction)\b/i,
        deviationReason: "Governing law clause does not specify an approved jurisdiction.",
        recommendedRedline:
          "++This Agreement shall be governed by the laws of the State of Delaware, without regard to conflict-of-law principles.++",
      },
    ],
  },
  nda: {
    id: "nda",
    name: "Mutual Non-Disclosure Agreement (NDA)",
    rules: [
      {
        id: "nda-mutual",
        clause: "Mutual Confidentiality",
        requirement: "Confidentiality obligations apply mutually to Disclosing and Receiving Parties.",
        detectPattern: /\b(confidential\s+information|non-disclosure|disclos(?:e|ing))\b/i,
        compliantPattern: /\b(mutual|either\s+party|receiving\s+party)\b/i,
        deviationReason: "Confidentiality obligations appear one-way; make mutual.",
        recommendedRedline:
          "++Each Receiving Party shall hold the Disclosing Party's Confidential Information in strict confidence using at least reasonable care.++",
      },
      {
        id: "nda-exceptions",
        clause: "Standard Exceptions",
        requirement: "Carve-outs for public domain, prior knowledge, independent development, and required legal disclosure.",
        detectPattern: /\b(publicly\s+available|public\s+domain|independently\s+developed|prior\s+knowledge)\b/i,
        recommendedRedline:
          "++Confidential Information excludes information that becomes publicly available without breach, was rightfully known prior to disclosure, or is independently developed without reference to Confidential Information.++",
      },
      {
        id: "nda-term",
        clause: "Confidentiality Term",
        requirement: "Survival period of 2 to 5 years.",
        detectPattern: /\b(\d+|two|three|five)\s+years?\b/i,
        recommendedRedline:
          "++The obligations of confidentiality shall survive for a period of three (3) years following expiration or termination of this Agreement.++",
      },
    ],
  },
  dpa: {
    id: "dpa",
    name: "Data Processing Addendum (DPA)",
    rules: [
      {
        id: "dpa-breach",
        clause: "Security Incident Notification",
        requirement: "Notify Controller without undue delay and within 72 hours of becoming aware of a personal data breach.",
        detectPattern: /\b(data\s+breach|security\s+incident|unauthorized\s+access)\b/i,
        compliantPattern: /\b(72\s+hours|48\s+hours|24\s+hours|without\s+undue\s+delay)\b/i,
        deviationReason: "Security incident clause lacks a 72-hour notification SLA.",
        recommendedRedline:
          "++Processor shall notify Controller without undue delay and in any event within seventy-two (72) hours after becoming aware of a Personal Data Breach.++",
      },
      {
        id: "dpa-subprocessors",
        clause: "Subprocessor Authorization",
        requirement: "Prior written notice and right to object before engaging new subprocessors.",
        detectPattern: /\b(sub-?processors?)\b/i,
        compliantPattern: /\b(object|prior\s+written\s+notice|30\s+days)\b/i,
        deviationReason: "Subprocessor clause lacks prior notice and objection rights.",
        recommendedRedline:
          "++Processor shall provide at least thirty (30) days prior written notice before engaging any new subprocessor, and Controller may object on reasonable data-protection grounds.++",
      },
      {
        id: "dpa-deletion",
        clause: "Return or Deletion of Data",
        requirement: "Delete or return all personal data upon termination.",
        detectPattern: /\b(delet(?:e|ion)|return.*personal\s+data|destroy)\b/i,
        recommendedRedline:
          "++Upon termination of the Agreement, Processor shall delete or return all Personal Data to Controller within thirty (30) days unless retention is required by applicable law.++",
      },
    ],
  },
};

function findMatchingSentence(text: string, pattern: RegExp): string | null {
  const sentences = text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const s of sentences) {
    if (pattern.test(s)) {
      return s.length > 200 ? `${s.slice(0, 200)}…` : s;
    }
  }
  return null;
}

export function reviewDraftAgainstPlaybook(input: {
  text: string;
  playbookId: PlaybookId;
  guidanceRules?: Array<{ id: string; title: string; ruleText: string }>;
}): {
  playbook: { id: PlaybookId; name: string };
  summary: PlaybookReviewSummary;
  findings: PlaybookFinding[];
} {
  const playbook = CONTRACT_PLAYBOOKS[input.playbookId];
  const findings: PlaybookFinding[] = [];

  for (const rule of playbook.rules) {
    const excerpt = findMatchingSentence(input.text, rule.detectPattern);
    if (!excerpt) {
      findings.push({
        id: rule.id,
        clause: rule.clause,
        requirement: rule.requirement,
        source: "playbook",
        status: "missing",
        reason: `${rule.clause} was not found in the draft.`,
        matchedExcerpt: null,
        redlineSuggestion: {
          label: `Insert ${rule.clause}`,
          insertText: rule.recommendedRedline,
        },
      });
      continue;
    }

    if (rule.compliantPattern && !rule.compliantPattern.test(input.text)) {
      findings.push({
        id: rule.id,
        clause: rule.clause,
        requirement: rule.requirement,
        source: "playbook",
        status: "deviation",
        reason: rule.deviationReason ?? `${rule.clause} deviates from playbook standard.`,
        matchedExcerpt: excerpt,
        redlineSuggestion: {
          label: `Redline ${rule.clause}`,
          insertText: rule.recommendedRedline,
        },
      });
      continue;
    }

    findings.push({
      id: rule.id,
      clause: rule.clause,
      requirement: rule.requirement,
      source: "playbook",
      status: "compliant",
      reason: `${rule.clause} aligns with ${playbook.name} standard.`,
      matchedExcerpt: excerpt,
      redlineSuggestion: null,
    });
  }

  for (const gr of input.guidanceRules ?? []) {
    const keywords = gr.title
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    const matched = keywords.some((kw) => input.text.toLowerCase().includes(kw));
    findings.push({
      id: `guidance-${gr.id}`,
      clause: gr.title,
      requirement: gr.ruleText,
      source: "firm_guidance",
      status: matched ? "compliant" : "deviation",
      reason: matched
        ? `Draft addresses firm guidance "${gr.title}".`
        : `Firm guidance "${gr.title}" is not clearly reflected in the draft.`,
      matchedExcerpt: null,
      redlineSuggestion: matched
        ? null
        : {
            label: `Apply guidance: ${gr.title}`,
            insertText: `++${gr.ruleText}++`,
          },
    });
  }

  const summary: PlaybookReviewSummary = {
    total: findings.length,
    compliant: findings.filter((f) => f.status === "compliant").length,
    deviation: findings.filter((f) => f.status === "deviation").length,
    missing: findings.filter((f) => f.status === "missing").length,
  };

  return {
    playbook: { id: playbook.id, name: playbook.name },
    summary,
    findings,
  };
}
