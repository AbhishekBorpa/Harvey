import crypto from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { oauthConnection } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { logger } from "@harvey/shared";
import {
  decryptOAuthToken,
  encryptOAuthToken,
  OAuthConfigError,
  signOAuthState,
  verifyOAuthState,
} from "./oauth-crypto";

export type OAuthProvider = "microsoft365" | "google";
export type OAuthScope = "user" | "workspace";

export class OAuthTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OAuthTokenError";
  }
}

interface ProviderConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string;
}

export function getProviderConfig(provider: OAuthProvider): ProviderConfig {
  const appUrl = (process.env["APP_URL"] ?? "http://localhost:3000").replace(/\/$/, "");
  if (provider === "microsoft365") {
    const clientId = process.env["MICROSOFT_CLIENT_ID"]?.trim();
    const clientSecret = process.env["MICROSOFT_CLIENT_SECRET"]?.trim();
    if (!clientId || !clientSecret) {
      throw new OAuthConfigError("Microsoft 365 OAuth requires MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET");
    }
    const tenant = process.env["MICROSOFT_TENANT_ID"]?.trim() || "common";
    return {
      clientId,
      clientSecret,
      redirectUri: process.env["MICROSOFT_REDIRECT_URI"]?.trim() || `${appUrl}/api/integrations/oauth/microsoft365/callback`,
      authorizeUrl: `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/authorize`,
      tokenUrl: `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`,
      scopes: "offline_access User.Read Mail.Read Files.Read.All Sites.Read.All Chat.Read ChannelMessage.Read.All",
    };
  }

  const clientId = process.env["GOOGLE_CLIENT_ID"]?.trim();
  const clientSecret = process.env["GOOGLE_CLIENT_SECRET"]?.trim();
  if (!clientId || !clientSecret) {
    throw new OAuthConfigError("Google OAuth requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET");
  }
  return {
    clientId,
    clientSecret,
    redirectUri: process.env["GOOGLE_REDIRECT_URI"]?.trim() || `${appUrl}/api/integrations/oauth/google/callback`,
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scopes: "openid email https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/drive.readonly",
  };
}

export function buildAuthorizeUrl(params: {
  provider: OAuthProvider;
  workspaceId: string;
  userId: string;
  scope: OAuthScope;
}): string {
  const cfg = getProviderConfig(params.provider);
  const state = signOAuthState({
    workspaceId: params.workspaceId,
    userId: params.userId,
    provider: params.provider,
    scope: params.scope,
    nonce: crypto.randomBytes(12).toString("hex"),
    exp: Date.now() + 10 * 60 * 1000,
  });

  const url = new URL(cfg.authorizeUrl);
  url.searchParams.set("client_id", cfg.clientId);
  url.searchParams.set("redirect_uri", cfg.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", cfg.scopes);
  url.searchParams.set("state", state);
  if (params.provider === "google") {
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
  }
  return url.toString();
}

export async function exchangeCodeAndSave(params: {
  db: DbClient;
  provider: OAuthProvider;
  code: string;
  state: string;
  traceId: string;
}) {
  const statePayload = verifyOAuthState(params.state);
  if (statePayload.provider !== params.provider) {
    throw new Error("OAuth state provider mismatch");
  }
  const cfg = getProviderConfig(params.provider);

  const form = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    code: params.code,
    redirect_uri: cfg.redirectUri,
    grant_type: "authorization_code",
  });

  const tokenRes = await fetch(cfg.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: form.toString(),
  });
  if (!tokenRes.ok) {
    throw new OAuthTokenError(`OAuth token exchange failed with HTTP ${tokenRes.status}`);
  }
  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };
  if (!tokenJson.access_token) {
    throw new OAuthTokenError("OAuth provider did not return an access_token");
  }

  const accessEnc = encryptOAuthToken(tokenJson.access_token);
  const refreshEnc = tokenJson.refresh_token ? encryptOAuthToken(tokenJson.refresh_token) : null;
  const expiresAt = tokenJson.expires_in ? new Date(Date.now() + tokenJson.expires_in * 1000) : null;
  const targetUserId = statePayload.scope === "workspace" ? null : statePayload.userId;

  const existingConds = [
    eq(oauthConnection.workspaceId, statePayload.workspaceId),
    eq(oauthConnection.provider, params.provider),
    eq(oauthConnection.scope, statePayload.scope),
    isNull(oauthConnection.deletedAt),
  ];
  if (targetUserId) {
    existingConds.push(eq(oauthConnection.userId, targetUserId));
  }

  const [existing] = await params.db.select().from(oauthConnection).where(and(...existingConds));
  const now = new Date();
  let connectionId: string;

  if (existing) {
    await params.db
      .update(oauthConnection)
      .set({
        accessTokenEncrypted: accessEnc,
        ...(refreshEnc ? { refreshTokenEncrypted: refreshEnc } : {}),
        expiresAt,
        scopes: tokenJson.scope ?? cfg.scopes,
        updatedAt: now,
      })
      .where(eq(oauthConnection.id, existing.id));
    connectionId = existing.id;
  } else {
    const [inserted] = await params.db
      .insert(oauthConnection)
      .values({
        workspaceId: statePayload.workspaceId,
        userId: targetUserId,
        scope: statePayload.scope,
        provider: params.provider,
        scopes: tokenJson.scope ?? cfg.scopes,
        accessTokenEncrypted: accessEnc,
        refreshTokenEncrypted: refreshEnc,
        expiresAt,
      })
      .returning();
    connectionId = inserted.id;
  }

  await audit({
    db: params.db,
    logger,
    event: {
      workspaceId: statePayload.workspaceId,
      actorId: statePayload.userId,
      action: AuditAction.OAUTH_CONNECTED,
      resourceType: "oauth_connection",
      resourceId: connectionId,
      traceId: params.traceId,
      payload: { provider: params.provider, scope: statePayload.scope },
    },
  });

  return { id: connectionId, provider: params.provider, scope: statePayload.scope };
}

export async function getValidOAuthToken(params: {
  db: DbClient;
  workspaceId: string;
  userId?: string;
  provider: OAuthProvider;
  allowWorkspaceFallback?: boolean;
  traceId?: string;
}): Promise<string | null> {
  let row = null;
  if (params.userId) {
    const [userRow] = await params.db
      .select()
      .from(oauthConnection)
      .where(
        and(
          eq(oauthConnection.workspaceId, params.workspaceId),
          eq(oauthConnection.userId, params.userId),
          eq(oauthConnection.provider, params.provider),
          eq(oauthConnection.scope, "user"),
          isNull(oauthConnection.deletedAt),
        ),
      );
    row = userRow ?? null;
  }

  if (!row && params.allowWorkspaceFallback) {
    const [wsRow] = await params.db
      .select()
      .from(oauthConnection)
      .where(
        and(
          eq(oauthConnection.workspaceId, params.workspaceId),
          eq(oauthConnection.provider, params.provider),
          eq(oauthConnection.scope, "workspace"),
          isNull(oauthConnection.deletedAt),
        ),
      );
    row = wsRow ?? null;
  }

  if (!row) return null;

  const needsRefresh = row.expiresAt ? row.expiresAt.getTime() - Date.now() < 60_000 : false;
  if (!needsRefresh) {
    return decryptOAuthToken(row.accessTokenEncrypted);
  }

  if (!row.refreshTokenEncrypted) {
    throw new OAuthTokenError(`${params.provider} access token expired and no refresh token is available`);
  }

  const cfg = getProviderConfig(params.provider);
  const refreshToken = decryptOAuthToken(row.refreshTokenEncrypted);
  const form = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const refreshRes = await fetch(cfg.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: form.toString(),
  });

  if (!refreshRes.ok) {
    await audit({
      db: params.db,
      logger,
      event: {
        workspaceId: params.workspaceId,
        actorId: params.userId,
        action: AuditAction.OAUTH_TOKEN_FAILED,
        resourceType: "oauth_connection",
        resourceId: row.id,
        traceId: params.traceId ?? crypto.randomUUID(),
        payload: { provider: params.provider, status: refreshRes.status },
      },
    });
    throw new OAuthTokenError(`${params.provider} token refresh failed with HTTP ${refreshRes.status}`);
  }

  const json = (await refreshRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!json.access_token) {
    throw new OAuthTokenError(`${params.provider} refresh response missing access_token`);
  }

  const newAccessEnc = encryptOAuthToken(json.access_token);
  const newRefreshEnc = json.refresh_token ? encryptOAuthToken(json.refresh_token) : row.refreshTokenEncrypted;
  const newExpiresAt = json.expires_in ? new Date(Date.now() + json.expires_in * 1000) : row.expiresAt;

  await params.db
    .update(oauthConnection)
    .set({
      accessTokenEncrypted: newAccessEnc,
      refreshTokenEncrypted: newRefreshEnc,
      expiresAt: newExpiresAt,
      updatedAt: new Date(),
    })
    .where(eq(oauthConnection.id, row.id));

  await audit({
    db: params.db,
    logger,
    event: {
      workspaceId: params.workspaceId,
      actorId: params.userId,
      action: AuditAction.OAUTH_REFRESHED,
      resourceType: "oauth_connection",
      resourceId: row.id,
      traceId: params.traceId ?? crypto.randomUUID(),
      payload: { provider: params.provider, scope: row.scope },
    },
  });

  return json.access_token;
}
