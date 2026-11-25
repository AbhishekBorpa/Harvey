import type { DbClient } from "@harvey/db";
import { identitySession, user } from "@harvey/db";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { Logger } from "@harvey/shared";

export interface Session {
  userId: string;
  workspaceId: string;
  region: string;
  traceId: string;
  role: string;
}

export interface IdentityOptions {
  db: DbClient;
  logger: Logger;
}

export class StubIdentity {
  constructor(private readonly opts: IdentityOptions) {}

  async createSession(userId: string, workspaceId: string, region: string): Promise<string> {
    const traceId = crypto.randomUUID();
    const [row] = await this.opts.db.insert(identitySession).values({
      id: crypto.randomUUID(),
      userId,
      workspaceId,
      region,
      traceId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    }).returning();
    this.opts.logger.debug({ sessionId: row.id, userId, workspaceId, region, traceId }, "identity.create_session");
    return row.id;
  }

  async getSession(sessionId: string): Promise<Session | null> {
    const [row] = await this.opts.db.select({
      session: identitySession,
      role: user.role,
    }).from(identitySession).innerJoin(user, eq(identitySession.userId, user.id)).where(and(
      eq(identitySession.id, sessionId),
      gt(identitySession.expiresAt, new Date()),
      eq(user.status, "active"),
      isNull(user.deletedAt),
    ));
    if (!row) return null;
    return {
      userId: row.session.userId,
      workspaceId: row.session.workspaceId,
      region: row.session.region,
      traceId: row.session.traceId,
      role: row.role,
    };
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.opts.db.delete(identitySession).where(eq(identitySession.id, sessionId));
  }
}

export function createIdentity(opts: IdentityOptions): StubIdentity {
  return new StubIdentity(opts);
}

