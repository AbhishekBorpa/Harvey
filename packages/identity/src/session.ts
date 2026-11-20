import type { DbClient } from "@harvey/db";
import type { Logger } from "@harvey/shared";

export interface Session {
  userId: string;
  workspaceId: string;
  region: string;
  traceId: string;
}

export interface IdentityOptions {
  db: DbClient;
  logger: Logger;
}

export class StubIdentity {
  private sessions = new Map<string, Session>();

  constructor(private readonly opts: IdentityOptions) {}

  async createSession(userId: string, workspaceId: string, region: string): Promise<string> {
    const traceId = crypto.randomUUID();
    const sessionId = crypto.randomUUID();
    this.sessions.set(sessionId, { userId, workspaceId, region, traceId });
    this.opts.logger.debug({ sessionId, userId, workspaceId, region, traceId }, "identity.create_session");
    return sessionId;
  }

  getSession(sessionId: string): Session | null {
    return this.sessions.get(sessionId) ?? null;
  }

  deleteSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }
}

export function createIdentity(opts: IdentityOptions): StubIdentity {
  return new StubIdentity(opts);
}

