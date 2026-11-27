import { loadEnv, type Env } from "@harvey/shared";

export interface ApiConfig {
  env: Env;
  port: number;
  host: string;
}

/**
 * Per-file upload ceiling. Upload handlers buffer the whole file in memory, so
 * this is also the bound that keeps one request from exhausting the heap.
 */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export function loadApiConfig(): ApiConfig {
  const env = loadEnv();
  const port = Number(process.env["PORT"]) || 3001;
  const host = process.env["HOST"] || "0.0.0.0";

  return {
    env,
    port,
    host,
  };
}
