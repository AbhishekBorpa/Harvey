/**
 * Text extraction for OOXML spreadsheets and presentations.
 *
 * Sheet and slide boundaries are emitted as `-- Page N --` markers so the
 * existing chunker keeps page anchors for citations without a second format.
 */

export interface OfficeExtraction {
  extractedText: string;
  pageCount: number;
}

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));
}

function stripTags(value: string): string {
  return decodeXml(value.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

function textNodes(xml: string): string {
  return [...xml.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/gi)]
    .map((match) => stripTags(match[1]!))
    .filter(Boolean)
    .join(" ");
}

async function loadZip(buf: Buffer) {
  const { default: JSZip } = await import("jszip");
  return JSZip.loadAsync(buf);
}

async function readXml(zip: Awaited<ReturnType<typeof loadZip>>, path: string): Promise<string | null> {
  const file = zip.file(path);
  return file ? file.async("string") : null;
}

function attr(tag: string, name: string): string {
  return new RegExp(`${name}="([^"]*)"`).exec(tag)?.[1] ?? "";
}

async function readSharedStrings(zip: Awaited<ReturnType<typeof loadZip>>): Promise<string[]> {
  const xml = await readXml(zip, "xl/sharedStrings.xml");
  if (!xml) return [];
  return [...xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/gi)].map((match) =>
    [...match[1]!.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)]
      .map((t) => stripTags(t[1]!))
      .join(""),
  );
}

interface SheetRef {
  name: string;
  path: string;
}

async function readSheets(zip: Awaited<ReturnType<typeof loadZip>>): Promise<SheetRef[]> {
  const workbook = await readXml(zip, "xl/workbook.xml");
  const rels = await readXml(zip, "xl/_rels/workbook.xml.rels");
  if (!workbook) return [];

  const targets = new Map<string, string>();
  if (rels) {
    for (const match of rels.matchAll(/<Relationship\b[^>]*\/>/gi)) {
      const tag = match[0];
      targets.set(attr(tag, "Id"), attr(tag, "Target").replace(/^\//, ""));
    }
  }

  return [...workbook.matchAll(/<sheet\b[^>]*\/>/gi)].map((match) => {
    const tag = match[0];
    const rawTarget = targets.get(attr(tag, "r:id")) ?? "";
    const path = rawTarget.startsWith("xl/") ? rawTarget : `xl/${rawTarget}`;
    return { name: decodeXml(attr(tag, "name")) || "Sheet", path };
  });
}

function sheetText(xml: string, sharedStrings: string[]): string {
  const rows: string[] = [];
  for (const rowMatch of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/gi)) {
    const cells: string[] = [];
    for (const cellMatch of rowMatch[1]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi)) {
      const attrs = cellMatch[1]!;
      const inner = cellMatch[2] ?? "";
      const type = attr(attrs, "t");
      let value = "";
      if (type === "s") {
        const index = /<v\b[^>]*>([\s\S]*?)<\/v>/i.exec(inner)?.[1] ?? "";
        value = sharedStrings[Number(index)] ?? "";
      } else if (type === "inlineStr") {
        value = [...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)]
          .map((t) => stripTags(t[1]!))
          .join("");
      } else {
        value = stripTags(/<v\b[^>]*>([\s\S]*?)<\/v>/i.exec(inner)?.[1] ?? "");
      }
      const ref = attr(attrs, "r");
      if (value && ref) cells.push(`${ref}=${value}`);
    }
    if (cells.length > 0) rows.push(cells.join(" | "));
  }
  return rows.join("\n");
}

export async function extractXlsx(buf: Buffer): Promise<OfficeExtraction> {
  const zip = await loadZip(buf);
  const sharedStrings = await readSharedStrings(zip);
  const sheets = await readSheets(zip);

  const pages: string[] = [];
  for (const sheet of sheets) {
    const xml = (await readXml(zip, sheet.path)) ?? "";
    pages.push(`-- Page ${pages.length + 1} --\nSheet: ${sheet.name}\n${sheetText(xml, sharedStrings)}`);
  }
  return {
    extractedText: pages.join("\n\n"),
    pageCount: Math.max(1, pages.length),
  };
}

export async function extractPptx(buf: Buffer): Promise<OfficeExtraction> {
  const zip = await loadZip(buf);
  const slides = Object.keys(zip.files)
    .filter((path) => /^ppt\/slides\/slide\d+\.xml$/i.test(path))
    .sort((a, b) => {
      const number = (value: string) => Number(/slide(\d+)\.xml$/i.exec(value)?.[1] ?? 0);
      return number(a) - number(b);
    });

  const pages: string[] = [];
  for (const slide of slides) {
    const xml = (await readXml(zip, slide)) ?? "";
    const paragraphs = [...xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/gi)]
      .map((match) => textNodes(match[1]!))
      .filter(Boolean);
    pages.push(`-- Page ${pages.length + 1} --\n${paragraphs.join("\n")}`);
  }
  return {
    extractedText: pages.join("\n\n"),
    pageCount: Math.max(1, pages.length),
  };
}
