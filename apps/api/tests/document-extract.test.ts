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
});
