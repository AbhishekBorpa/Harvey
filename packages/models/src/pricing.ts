export interface ModelPrice {
  inputPer1M: number;
  outputPer1M: number;
}

export const MODEL_PRICING_PER_1M: Record<string, ModelPrice> = {
  "claude-sonnet-4-20250514": { inputPer1M: 3.0, outputPer1M: 15.0 },
  "claude-haiku-4-5-20251001": { inputPer1M: 0.8, outputPer1M: 4.0 },
  "gpt-4o": { inputPer1M: 2.5, outputPer1M: 10.0 },
  "gpt-4o-mini": { inputPer1M: 0.15, outputPer1M: 0.6 },
  "sarvam-m": { inputPer1M: 0.5, outputPer1M: 1.5 },
};

const DEFAULT_MODEL_PRICE: ModelPrice = { inputPer1M: 3.0, outputPer1M: 15.0 };

export function getModelPrice(model: string): ModelPrice {
  const key = model.trim().toLowerCase();
  if (MODEL_PRICING_PER_1M[key]) return MODEL_PRICING_PER_1M[key];
  for (const [prefix, price] of Object.entries(MODEL_PRICING_PER_1M)) {
    if (key.includes(prefix)) return price;
  }
  return DEFAULT_MODEL_PRICE;
}

export function computeCompletionCostUsd(params: {
  model: string;
  tokensIn: number;
  tokensOut: number;
}): number {
  const price = getModelPrice(params.model);
  const inCost = (Math.max(0, params.tokensIn) / 1_000_000) * price.inputPer1M;
  const outCost = (Math.max(0, params.tokensOut) / 1_000_000) * price.outputPer1M;
  return Number((inCost + outCost).toFixed(6));
}
