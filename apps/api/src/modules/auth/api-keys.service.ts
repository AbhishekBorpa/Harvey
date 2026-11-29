import crypto from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { apiKey, user, workspace } from "@harvey/db";
import type { DbClient } from "@harvey/db";

export const API_KEY_PREFIX = "hrv_live_";

export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey, "utf8").digest("hex");
}

export function generateApiKey(): { rawKey: string; keyPrefix: string; keyHash: string } {
  const token = crypto.randomBytes(24).toString("base64url");
  const rawKey = `${API_KEY_PREFIX}${token}`;
  return {
    rawKey,
    keyPrefix: rawKey.slice(0, 16),
    keyHash: hashApiKey(rawKey),
  };
}

export async function resolveApiKeySession(params: {
  db: DbClient;
  rawKey: string;
  traceId: string;
}): Promise<{
  userId: string;
  workspaceId: string;
  region: string;
  traceId: string;
  role: string;
  apiKeyId: string;
  apiKeyScopes: string[];
} | null> {
  if (!params.rawKey.startsWith(API_KEY_PREFIX)) return null;
  const hash = hashApiKey(params.rawKey);

  const [row] = await params.db
    .select()
    .from(apiKey)
    .where(and(eq(apiKey.keyHash, hash), isNull(apiKey.revokedAt)));

  if (!row) return null;
  if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) return null;

  const [creator] = await params.db
    .select()
    .from(user)
    .where(and(eq(user.id, row.createdBy), eq(user.workspaceId, row.workspaceId), isNull(user.deletedAt)));
  if (!creator || creator.status !== "active") return null;

  const [ws] = await params.db.select().from(workspace).where(eq(workspace.id, row.workspaceId)).limit(1);

  await params.db
    .update(apiKey)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKey.id, row.id))
    .catch(() => undefined);

  return {
    userId: creator.id,
    workspaceId: row.workspaceId,
    region: ws?.region ?? "us",
    traceId: params.traceId,
    role: creator.role,
    apiKeyId: row.id,
    apiKeyScopes: Array.isArray(row.scopes) ? row.scopes : [],
  };
}
