import { afterEach, describe, expect, it, vi } from "vitest";
import { extractDocumentText } from "../src/modules/documents/extract";

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env["OPENAI_API_KEY"];
});

describe("extractDocumentText", () => {
  it("extracts plain text and counts explicit page markers", async () => {
    const res = await extractDocumentText(
      Buffer.from("-- Page 1 --\nClause 1.\n\n-- Page 2 --\nClause 2."),
      "text/plain",
      "agreement.txt",
    );
    expect(res.extractionMethod).toBe("text");
    expect(res.pageCount).toBe(2);
    expect(res.extractedText).toContain("Clause 2.");
  });

  it("extracts HTML by stripping script/style and markup tags", async () => {
    const html = "<html><head><style>body{color:red}</style></head><body><h1>Notice</h1><p>30 days termination.</p></body></html>";
    const res = await extractDocumentText(Buffer.from(html), "text/html", "notice.html");
    expect(res.extractionMethod).toBe("html");
    expect(res.extractedText).toContain("Notice");
    expect(res.extractedText).toContain("30 days termination.");
    expect(res.extractedText).not.toContain("color:red");
  });

  it("extracts EML headers and body", async () => {
    const eml = "From: counsel@firm.com\nTo: client@acme.com\nSubject: Redline Review\n\nPlease review Section 4.2.";
    const res = await extractDocumentText(Buffer.from(eml), "message/rfc822", "redline.eml");
    expect(res.extractionMethod).toBe("eml");
    expect(res.extractedText).toContain("Subject: Redline Review");
    expect(res.extractedText).toContain("Please review Section 4.2.");
  });

  it("marks image and audio/video files with explicit requirements when OPENAI_API_KEY is unset", async () => {
    const img = await extractDocumentText(Buffer.from([0x89, 0x50, 0x4e, 0x47]), "image/png", "scan.png");
    expect(img.extractionMethod).toBe("vision_ocr");
    expect(img.extractedText).toMatch(/^\[ocr required:/);

    const audio = await extractDocumentText(Buffer.from([0x00, 0x01]), "audio/mpeg", "deposition.mp3");
    expect(audio.extractionMethod).toBe("whisper_audio");
    expect(audio.extractedText).toMatch(/^\[transcription required:/);
  });

  it("uses OpenAI Vision OCR for images when OPENAI_API_KEY is configured", async () => {
    process.env["OPENAI_API_KEY"] = "test-openai-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({ choices: [{ message: { content: "Executed Signature Page" } }] }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));

    const img = await extractDocumentText(Buffer.from("fake-png"), "image/png", "sig.png");
    expect(img.extractionMethod).toBe("vision_ocr");
    expect(img.extractedText).toBe("Executed Signature Page");
  });

  it("extracts XLSX sheets as page-marked cell text", async () => {
    const buf = await zipBuffer({
      "xl/workbook.xml": '<workbook><sheets><sheet name="Terms" r:id="rId1"/><sheet name="Fees" r:id="rId2"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
      "xl/sharedStrings.xml": '<sst><si><t>Governing law</t></si><si><t>Delaware</t></si></sst>',
      "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row></sheetData></worksheet>',
      "xl/worksheets/sheet2.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Hourly rate</t></is></c><c r="B1"><v>450</v></c></row></sheetData></worksheet>',
    });

    const res = await extractDocumentText(
      buf,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "rates.xlsx",
    );
    expect(res.extractionMethod).toBe("xlsx");
    expect(res.pageCount).toBe(2);
    expect(res.extractedText).toContain("-- Page 1 --");
    expect(res.extractedText).toContain("Sheet: Terms");
    expect(res.extractedText).toContain("A1=Governing law | B1=Delaware");
    expect(res.extractedText).toContain("-- Page 2 --");
    expect(res.extractedText).toContain("A1=Hourly rate | B1=450");
  });

  it("extracts PPTX slides as page-marked paragraphs", async () => {
    const buf = await zipBuffer({
      "ppt/slides/slide1.xml": '<p:sld><a:p><a:t>Executive Summary</a:t></a:p><a:p><a:t>Indemnity cap: 12 months.</a:t></a:p></p:sld>',
      "ppt/slides/slide2.xml": '<p:sld><a:p><a:t>Approvals</a:t></a:p></p:sld>',
    });

    const res = await extractDocumentText(
      buf,
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "closing.pptx",
    );
    expect(res.extractionMethod).toBe("pptx");
    expect(res.pageCount).toBe(2);
    expect(res.extractedText).toContain("-- Page 1 --");
    expect(res.extractedText).toContain("Indemnity cap: 12 months.");
    expect(res.extractedText).toContain("-- Page 2 --");
    expect(res.extractedText).toContain("Approvals");
  });

  it("reports malformed Office files as extraction errors", async () => {
    const xlsx = await extractDocumentText(Buffer.from("not a zip"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "bad.xlsx");
    expect(xlsx.extractionMethod).toBe("xlsx");
    expect(xlsx.extractedText).toMatch(/^\[xlsx extraction failed:/);

    const pptx = await extractDocumentText(Buffer.from("not a zip"), "application/vnd.openxmlformats-officedocument.presentationml.presentation", "bad.pptx");
    expect(pptx.extractionMethod).toBe("pptx");
    expect(pptx.extractedText).toMatch(/^\[pptx extraction failed:/);
  });
});

async function zipBuffer(files: Record<string, string>): Promise<Buffer> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const [name, content] of Object.entries(files)) {
    zip.file(name, content);
  }
  return zip.generateAsync({ type: "nodebuffer" });
}
