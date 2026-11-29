import crypto from "node:crypto";
import { logger } from "./logger";

export type SpanAttributes = Record<string, string | number | boolean | undefined>;

export interface AiSpanRecord {
  traceId: string;
  spanId: string;
  name: string;
  startTimeUnixNano: string;
  endTimeUnixNano: string;
  durationMs: number;
  status: "ok" | "error";
  error?: string;
  attributes: SpanAttributes;
}

export interface ActiveSpan {
  end(extraAttributes?: SpanAttributes): AiSpanRecord;
  fail(err: unknown, extraAttributes?: SpanAttributes): AiSpanRecord;
}

function toNano(ms: number): string {
  return String(Math.floor(ms * 1_000_000));
}

function emitOtlpIfConfigured(span: AiSpanRecord): void {
  const endpoint = process.env["OTEL_EXPORTER_OTLP_ENDPOINT"]?.trim();
  if (!endpoint) return;

  const url = `${endpoint.replace(/\/$/, "")}/v1/traces`;
  const payload = {
    resourceSpans: [
      {
        resource: {
          attributes: [{ key: "service.name", value: { stringValue: "harvey-legal-ai" } }],
        },
        scopeSpans: [
          {
            scope: { name: "harvey.ai", version: "1.0.0" },
            spans: [
              {
                traceId: span.traceId.replace(/-/g, "").padEnd(32, "0").slice(0, 32),
                spanId: span.spanId.replace(/-/g, "").padEnd(16, "0").slice(0, 16),
                name: span.name,
                startTimeUnixNano: span.startTimeUnixNano,
                endTimeUnixNano: span.endTimeUnixNano,
                status: { code: span.status === "ok" ? 1 : 2, message: span.error },
                attributes: Object.entries(span.attributes)
                  .filter(([, v]) => v !== undefined)
                  .map(([key, value]) => ({
                    key,
                    value:
                      typeof value === "number"
                        ? { doubleValue: value }
                        : typeof value === "boolean"
                          ? { boolValue: value }
                          : { stringValue: String(value) },
                  })),
              },
            ],
          },
        ],
      },
    ],
  };

  // Fire-and-forget non-blocking OTLP export
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => undefined);
}

export function startAiSpan(params: {
  name: string;
  traceId?: string;
  attributes?: SpanAttributes;
}): ActiveSpan {
  const startMs = Date.now();
  const traceId = params.traceId ?? crypto.randomBytes(16).toString("hex");
  const spanId = crypto.randomBytes(8).toString("hex");
  const baseAttrs: SpanAttributes = { ...(params.attributes ?? {}) };

  const finish = (status: "ok" | "error", error?: string, extra?: SpanAttributes): AiSpanRecord => {
    const endMs = Date.now();
    const record: AiSpanRecord = {
      traceId,
      spanId,
      name: params.name,
      startTimeUnixNano: toNano(startMs),
      endTimeUnixNano: toNano(endMs),
      durationMs: Math.max(0, endMs - startMs),
      status,
      ...(error ? { error } : {}),
      attributes: { ...baseAttrs, ...(extra ?? {}) },
    };

    logger.info({ otel_span: record }, `span:${params.name}`);
    emitOtlpIfConfigured(record);
    return record;
  };

  return {
    end: (extra) => finish("ok", undefined, extra),
    fail: (err, extra) =>
      finish("error", err instanceof Error ? err.message : String(err), extra),
  };
}
