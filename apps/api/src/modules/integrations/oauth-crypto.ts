import crypto from "node:crypto";

export class OAuthConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OAuthConfigError";
  }
}

function getKey(): Buffer {
  const raw = process.env["OAUTH_TOKEN_ENCRYPTION_KEY"]?.trim();
  if (!raw) {
    throw new OAuthConfigError("OAUTH_TOKEN_ENCRYPTION_KEY is not configured");
  }
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

export function encryptOAuthToken(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptOAuthToken(ciphertext: string): string {
  const key = getKey();
  const parts = ciphertext.split(".");
  if (parts.length !== 3) {
    throw new OAuthConfigError("Malformed encrypted OAuth token");
  }
  const [ivB64, tagB64, dataB64] = parts as [string, string, string];
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export interface OAuthStatePayload {
  workspaceId: string;
  userId: string;
  provider: "microsoft365" | "google";
  scope: "user" | "workspace";
  nonce: string;
  exp: number;
}

export function signOAuthState(payload: OAuthStatePayload): string {
  const key = getKey();
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", key).update(body, "utf8").digest("base64url");
  return `${body}.${sig}`;
}

export function verifyOAuthState(state: string): OAuthStatePayload {
  const key = getKey();
  const parts = state.split(".");
  if (parts.length !== 2) {
    throw new Error("Invalid OAuth state format");
  }
  const [body, sig] = parts as [string, string];
  const expected = crypto.createHmac("sha256", key).update(body, "utf8").digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error("Invalid OAuth state signature");
  }
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as OAuthStatePayload;
  if (Date.now() > payload.exp) {
    throw new Error("OAuth state expired");
  }
  return payload;
}
