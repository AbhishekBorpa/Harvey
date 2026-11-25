import { loadEnv, type Env } from "@harvey/shared";

export interface ApiConfig {
  env: Env;
  port: number;
  host: string;
}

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
