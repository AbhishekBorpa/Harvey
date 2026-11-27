import path from "node:path";

export interface ExtractedDocument {
  extractedText: string;
  pageCount: number;
  extractionMethod:
    | "text"
    | "html"
    | "eml"
    | "pdf"
    | "docx"
    | "vision_ocr"
    | "whisper_audio"
    | "unsupported";
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|li|tr|h[1-6]|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractEml(raw: string): string {
  const splitIdx = raw.search(/\r?\n\r?\n/);
  const headerBlock = splitIdx >= 0 ? raw.slice(0, splitIdx) : raw;
  const bodyBlock = splitIdx >= 0 ? raw.slice(splitIdx).trim() : "";

  const wanted = ["from", "to", "cc", "date", "subject"];
  const headers: string[] = [];
  for (const line of headerBlock.split(/\r?\n/)) {
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    if (wanted.includes(key)) {
      headers.push(`${line.slice(0, colon).trim()}: ${line.slice(colon + 1).trim()}`);
    }
  }

  const isHtml = /<html|<body|<div|<p[\s>]/i.test(bodyBlock);
  const cleanBody = isHtml ? stripHtml(bodyBlock) : bodyBlock;
  return [headers.join("\n"), cleanBody].filter(Boolean).join("\n\n");
}

function countExplicitPages(text: string): number {
  let maxPage = 1;
  for (const m of text.matchAll(/-- Page (\d+) --/g)) {
    const n = Number(m[1]);
    if (n > maxPage) maxPage = n;
  }
  return maxPage;
}

async function ocrImageWithOpenAI(buf: Buffer, mime: string): Promise<string> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) {
    return "[ocr required: configure OPENAI_API_KEY for image OCR]";
  }
  const model = process.env["OPENAI_VISION_MODEL"] ?? "gpt-4o-mini";
  const dataUrl = `data:${mime};base64,${buf.toString("base64")}`;
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Extract all text from this legal document image verbatim, preserving headings, clause numbers, and table structure.",
            },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    return `[ocr failed (${response.status}): ${detail.slice(0, 300)}]`;
  }
  const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return json.choices?.[0]?.message?.content?.trim() || "[ocr failed: empty response]";
}

async function transcribeMediaWithOpenAI(buf: Buffer, mime: string, name: string): Promise<string> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) {
    return "[transcription required: configure OPENAI_API_KEY for audio/video transcription]";
  }
  const form = new FormData();
  form.append("model", process.env["OPENAI_TRANSCRIPTION_MODEL"] ?? "whisper-1");
  form.append("file", new Blob([new Uint8Array(buf)], { type: mime }), name || "audio.mp3");

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!response.ok) {
    const detail = await response.text();
    return `[transcription failed (${response.status}): ${detail.slice(0, 300)}]`;
  }
  const json = (await response.json()) as { text?: string };
  return json.text?.trim() || "[transcription failed: empty transcript]";
}

/**
 * Extract indexable text and page counts from uploaded legal documents and
 * multimodal assets (PDF, DOCX, EML, HTML/CSV/text, images, audio/video).
 */
export async function extractDocumentText(
  buf: Buffer,
  mime: string,
  name: string,
): Promise<ExtractedDocument> {
  const lowerMime = mime.toLowerCase();
  const ext = path.extname(name).toLowerCase();

  if (lowerMime === "text/html" || ext === ".html" || ext === ".htm") {
    const text = stripHtml(buf.toString("utf8"));
    return { extractedText: text, pageCount: countExplicitPages(text), extractionMethod: "html" };
  }

  if (lowerMime === "message/rfc822" || ext === ".eml") {
    const text = extractEml(buf.toString("utf8"));
    return { extractedText: text, pageCount: 1, extractionMethod: "eml" };
  }

  if (
    lowerMime.startsWith("text/") ||
    lowerMime === "application/json" ||
    lowerMime === "application/xml" ||
    [".txt", ".md", ".csv", ".tsv", ".json", ".xml"].includes(ext)
  ) {
    const text = buf.toString("utf8");
    return { extractedText: text, pageCount: countExplicitPages(text), extractionMethod: "text" };
  }

  if (lowerMime === "application/pdf" || ext === ".pdf") {
    try {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: buf });
      const result = await parser.getText();
      const pages = result.pages ?? [];
      const extractedText = pages
        .map((page: { num: number; text: string }) => `-- Page ${page.num} --\n${page.text}`)
        .join("\n\n");
      const pageCount = result.total || pages.length || 1;
      await parser.destroy();

      // Detect image-only / scanned PDFs with negligible selectable text.
      const nonMarkerChars = extractedText.replace(/-- Page \d+ --/g, "").replace(/\s+/g, "").length;
      if (nonMarkerChars < 20) {
        return {
          extractedText: "[ocr required: scanned PDF contains no selectable text]",
          pageCount,
          extractionMethod: "pdf",
        };
      }
      return { extractedText, pageCount, extractionMethod: "pdf" };
    } catch (e) {
      return {
        extractedText: `[pdf extraction failed: ${(e as Error).message}]`,
        pageCount: 1,
        extractionMethod: "pdf",
      };
    }
  }

  if (
    lowerMime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lowerMime === "application/msword" ||
    ext === ".docx" ||
    ext === ".doc"
  ) {
    try {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer: buf });
      const extractedText = result.value ?? "";
      const pageCount = Math.max(1, Math.ceil(extractedText.length / 4000));
      return { extractedText, pageCount, extractionMethod: "docx" };
    } catch (e) {
      return {
        extractedText: `[docx extraction failed: ${(e as Error).message}]`,
        pageCount: 1,
        extractionMethod: "docx",
      };
    }
  }

  if (lowerMime.startsWith("image/") || [".png", ".jpg", ".jpeg", ".webp"].includes(ext)) {
    const text = await ocrImageWithOpenAI(buf, lowerMime || "image/png");
    return { extractedText: text, pageCount: 1, extractionMethod: "vision_ocr" };
  }

  if (
    lowerMime.startsWith("audio/") ||
    lowerMime.startsWith("video/") ||
    [".mp3", ".wav", ".m4a", ".mp4", ".webm", ".ogg"].includes(ext)
  ) {
    const text = await transcribeMediaWithOpenAI(buf, lowerMime || "audio/mpeg", name);
    return { extractedText: text, pageCount: 1, extractionMethod: "whisper_audio" };
  }

  return {
    extractedText: `[binary document: ${name}]`,
    pageCount: 1,
    extractionMethod: "unsupported",
  };
}
