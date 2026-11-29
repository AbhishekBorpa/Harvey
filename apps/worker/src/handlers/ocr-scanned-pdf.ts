import { ocrImage } from "@harvey/models";
import { createStorage } from "@harvey/storage";

export interface ScannedPdfOcrResult {
  extractedText: string;
  pageCount: number;
}

/**
 * OCR a scanned PDF from object storage, page by page. Page markers are emitted
 * so the normal chunker keeps the same page anchors as a text-native PDF.
 */
export async function ocrScannedPdf(storageKey: string): Promise<ScannedPdfOcrResult> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { createCanvas } = await import("@napi-rs/canvas");

  const pdf = await createStorage().get(storageKey);
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(pdf),
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;

  try {
    const pages: string[] = [];
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({
        canvas: canvas as unknown as HTMLCanvasElement,
        viewport,
      }).promise;

      const png = canvas.toBuffer("image/png");
      const text = await ocrImage(
        png,
        "image/png",
        "Extract all text from this scanned legal document page verbatim, preserving headings, clause numbers, and table structure.",
      );
      pages.push(`-- Page ${number} --\n${text}`);
    }
    return {
      extractedText: pages.join("\n\n"),
      pageCount: pages.length,
    };
  } finally {
    await doc.destroy();
  }
}
