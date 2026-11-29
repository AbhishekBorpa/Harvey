import { beforeEach, describe, expect, it, vi } from "vitest";

const getMock = vi.hoisted(() => vi.fn());
const ocrImageMock = vi.hoisted(() => vi.fn());

vi.mock("@harvey/storage", () => ({ createStorage: () => ({ get: getMock }) }));
vi.mock("@harvey/models", () => ({ ocrImage: ocrImageMock }));

import { ocrScannedPdf } from "../src/handlers/ocr-scanned-pdf";

function blankPdf(): Buffer {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Root 1 0 R /Size ${objects.length + 1} >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "binary");
}

describe("ocrScannedPdf", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMock.mockResolvedValue(blankPdf());
    ocrImageMock.mockResolvedValue("Executed signature page.");
  });

  it("OCRs each rendered page and keeps page markers", async () => {
    const result = await ocrScannedPdf("doc/v1/scan.pdf");

    expect(result.pageCount).toBe(1);
    expect(result.extractedText).toContain("-- Page 1 --");
    expect(result.extractedText).toContain("Executed signature page.");
    expect(ocrImageMock).toHaveBeenCalledWith(
      expect.any(Buffer),
      "image/png",
      expect.stringContaining("scanned legal document page"),
    );
  });

  it("propagates OCR provider failures", async () => {
    ocrImageMock.mockRejectedValue(new Error("OPENAI_API_KEY is required for OCR"));
    await expect(ocrScannedPdf("doc/v1/scan.pdf")).rejects.toThrow("OPENAI_API_KEY");
  });
});
