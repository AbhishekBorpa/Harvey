/** OCR a single image through the configured OpenAI Vision model. */

const DEFAULT_INSTRUCTION =
  "Extract all text from this legal document image verbatim, preserving headings, clause numbers, and table structure.";

export async function ocrImage(
  buf: Buffer,
  mime: string,
  instruction: string = DEFAULT_INSTRUCTION,
): Promise<string> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is required for OCR");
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
            { type: "text", text: instruction },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`OCR provider returned ${response.status}: ${detail.slice(0, 300)}`);
  }

  const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("OCR provider returned an empty response");
  return text;
}
