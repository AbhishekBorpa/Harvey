export type VaultFolderName =
  | "Agreements & Contracts"
  | "Corporate & Governance"
  | "Litigation & Disputes"
  | "Financial & Diligence"
  | "Correspondence & Memos"
  | "Regulatory & Compliance";

const FOLDER_RULES: Array<{ folder: VaultFolderName; pattern: RegExp }> = [
  {
    folder: "Agreements & Contracts",
    pattern: /\b(agreement|msa|nda|dpa|contract|addendum|amendment|side\s+letter|lease|license|sow)\b/i,
  },
  {
    folder: "Litigation & Disputes",
    pattern: /\b(complaint|motion|brief|deposition|subpoena|witness|claim|breach|dispute|arbitration|pleading)\b/i,
  },
  {
    folder: "Corporate & Governance",
    pattern: /\b(bylaws|charter|resolution|board|minutes|stockholder|shareholder|incorporation|cap\s+table)\b/i,
  },
  {
    folder: "Financial & Diligence",
    pattern: /\b(invoice|financial|audit|balance\s+sheet|valuation|tax|schedule|pricing|budget)\b/i,
  },
  {
    folder: "Regulatory & Compliance",
    pattern: /\b(sec|gdpr|hipaa|compliance|policy|filing|permit|regulatory|privacy)\b/i,
  },
];

export function classifyVaultDocument(name: string, sampleText = ""): VaultFolderName {
  // Filenames commonly use underscores; `_` is a word char in JS regex, which
  // defeats `\b`. Normalize `_` to a space so `\b...\b` rules match tokens.
  const combined = `${name} ${sampleText.slice(0, 800)}`.replace(/_/g, " ");
  for (const rule of FOLDER_RULES) {
    if (rule.pattern.test(combined)) {
      return rule.folder;
    }
  }
  return "Correspondence & Memos";
}

export function organizeVaultFolders(
  docs: Array<{ id: string; name: string; sampleText?: string }>,
): {
  folders: Array<{ name: VaultFolderName; count: number; documentIds: string[] }>;
  classifications: Record<string, VaultFolderName>;
} {
  const byFolder = new Map<VaultFolderName, string[]>();
  const classifications: Record<string, VaultFolderName> = {};

  for (const d of docs) {
    const folder = classifyVaultDocument(d.name, d.sampleText ?? "");
    classifications[d.id] = folder;
    const list = byFolder.get(folder) ?? [];
    list.push(d.id);
    byFolder.set(folder, list);
  }

  const folders = Array.from(byFolder.entries())
    .map(([name, documentIds]) => ({
      name,
      count: documentIds.length,
      documentIds,
    }))
    .sort((a, b) => b.count - a.count);

  return { folders, classifications };
}
