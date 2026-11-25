import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";
import { buildApp } from "./server";
import { loadApiConfig } from "./config";

// Load repo-root .env if present; real env vars take precedence.
loadDotenv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

const config = loadApiConfig();
const { app } = await buildApp();

app.listen({ port: config.port, host: config.host }, (err: Error | null) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
  app.log.info({ port: config.port, host: config.host }, "harvey api listening");
});
