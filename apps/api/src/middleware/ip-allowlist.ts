import fp from "fastify-plugin";
import { eq } from "drizzle-orm";
import { workspaceConfig } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { audit } from "@harvey/audit";

export interface IpAllowlistMiddlewareOptions {
  db: DbClient;
}

function normalizeIp(raw: string): string {
  const first = raw.split(",")[0]?.trim() ?? "";
  return first.startsWith("::ffff:") ? first.slice(7) : first;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    num = (num << 8) | n;
  }
  return num >>> 0;
}

export function isIpAllowed(clientIpRaw: string, allowlistRaw: string): boolean {
  const entries = allowlistRaw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (entries.length === 0) return true;

  const clientIp = normalizeIp(clientIpRaw);
  const clientInt = ipv4ToInt(clientIp);

  for (const entry of entries) {
    if (entry === clientIp) return true;

    const slashIdx = entry.indexOf("/");
    if (slashIdx > 0 && clientInt !== null) {
      const baseIp = entry.slice(0, slashIdx).trim();
      const prefixLen = Number(entry.slice(slashIdx + 1).trim());
      const baseInt = ipv4ToInt(baseIp);
      if (baseInt !== null && Number.isInteger(prefixLen) && prefixLen >= 0 && prefixLen <= 32) {
        const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
        if ((clientInt & mask) === (baseInt & mask)) {
          return true;
        }
      }
    }
  }

  return false;
}

export const ipAllowlistMiddleware = fp(async (fastify, opts: IpAllowlistMiddlewareOptions) => {
  const { db } = opts;

  fastify.addHook("preHandler", async (request) => {
    const session = request.session;
    if (!session) return;

    const [cfg] = await db
      .select({ security: workspaceConfig.security })
      .from(workspaceConfig)
      .where(eq(workspaceConfig.workspaceId, session.workspaceId))
      .limit(1);

    const security = (cfg?.security ?? {}) as Record<string, string | undefined>;
    const allowlist = security["ip_allowlist"]?.trim();
    if (!allowlist) return;

    const forwarded = request.headers["x-forwarded-for"];
    const clientIp = normalizeIp(
      typeof forwarded === "string"
        ? forwarded
        : Array.isArray(forwarded)
          ? (forwarded[0] ?? request.ip)
          : request.ip,
    );

    if (!isIpAllowed(clientIp, allowlist)) {
      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "auth.ip_blocked",
          resourceType: "workspace",
          resourceId: session.workspaceId,
          traceId: request.id,
          payload: { client_ip: clientIp, path: request.url },
        },
      });
      throw new AppError(
        ErrorCode.FORBIDDEN,
        "Request IP address is not in the workspace allow-list",
        403,
        request.id,
      );
    }
  });
});
