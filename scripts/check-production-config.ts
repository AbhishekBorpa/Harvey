import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Load the repo-root .env for local verification (dependency-free). Real
// environment variables take precedence, so injected production secrets are
// never overridden. Production deployments inject env directly and ship no .env.
const envPath = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z_0-9]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (!key || process.env[key] !== undefined) continue;
    process.env[key] = rawValue!.replace(/^["']|["']$/g, "").trim();
  }
}

const required = [
  "DATABASE_URL",
  "REDIS_URL",
  "NEXTAUTH_SECRET",
] as const;

const missing = required.filter((key) => !process.env[key]?.trim());
if (missing.length > 0) {
  console.error(`Missing production environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

const secret = process.env["NEXTAUTH_SECRET"] ?? "";
if (secret.length < 32) {
  console.error("NEXTAUTH_SECRET must be at least 32 characters.");
  process.exit(1);
}
if (/replace-with|change-in-production|example|dev-secret/i.test(secret)) {
  console.error("NEXTAUTH_SECRET is still a placeholder; set a random production secret.");
  process.exit(1);
}

const oidcConfigured = Boolean(
  process.env["OIDC_ISSUER"] &&
  process.env["OIDC_CLIENT_ID"] &&
  process.env["OIDC_CLIENT_SECRET"] &&
  process.env["OIDC_REDIRECT_URI"],
);
const scimConfigured = Boolean(process.env["SCIM_BEARER_TOKEN"]);
const ownerMfaConfigured = Boolean(
  process.env["OWNER_MFA_REQUIRED"] === "true" &&
  process.env["OWNER_RP_ID"] &&
  process.env["OWNER_ORIGIN"],
);

if (!oidcConfigured) {
  console.error("OIDC is required in production: configure issuer, client id, client secret, and redirect URI.");
  process.exit(1);
}
if (oidcConfigured) {
  try {
    new URL(process.env["OIDC_ISSUER"]!);
    new URL(process.env["OIDC_REDIRECT_URI"]!);
  } catch {
    console.error("OIDC_ISSUER and OIDC_REDIRECT_URI must be absolute URLs.");
    process.exit(1);
  }
}
if (!scimConfigured) {
  console.error("SCIM_BEARER_TOKEN is required in production.");
  process.exit(1);
}
if (scimConfigured && (process.env["SCIM_BEARER_TOKEN"] ?? "").length < 16) {
  console.error("SCIM_BEARER_TOKEN must be a high-entropy token (at least 16 characters).");
  process.exit(1);
}
if (!ownerMfaConfigured) {
  console.error("Production owner WebAuthn is required: set OWNER_MFA_REQUIRED=true, OWNER_RP_ID, and OWNER_ORIGIN.");
  process.exit(1);
}
if (ownerMfaConfigured) {
  try {
    new URL(process.env["OWNER_ORIGIN"]!);
  } catch {
    console.error("OWNER_ORIGIN must be an absolute URL.");
    process.exit(1);
  }
  if (!process.env["OWNER_MFA_ALLOWED_EMAILS"]?.trim()) {
    console.error("OWNER_MFA_ALLOWED_EMAILS is required in production to restrict owner enrollment.");
    process.exit(1);
  }
}

// Require durable S3 storage in production — local filesystem storage is
// single-instance only and not safe across multiple API instances or restarts.
const usesS3 = Boolean(process.env["S3_BUCKET"]);
if (!usesS3) {
  console.error(
    "S3_BUCKET is required in production; documents/exports use local filesystem storage (single-instance only).",
  );
  process.exit(1);
}

// Uploads must be scanned in production; an unavailable scanner fails closed.
if (process.env["VIRUS_SCAN_ENABLED"] !== "true") {
  console.error("VIRUS_SCAN_ENABLED=true is required in production to scan uploads.");
  process.exit(1);
}

console.log("Production configuration check: PASS");
