import { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, asc } from "drizzle-orm";
import { workspace, user } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import type { StubIdentity } from "@harvey/identity";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";

export interface AuthRoutesOptions {
  db: DbClient;
  identity: StubIdentity;
}

export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (fastify, opts) => {
  const { db, identity } = opts;

  // Resolve the workspace to pin stub sessions to.
  // WORKSPACE_ID env wins; otherwise the first workspace (dev seed).
  async function defaultWorkspace() {
    if (process.env["WORKSPACE_ID"]) {
      const [ws] = await db
        .select()
        .from(workspace)
        .where(eq(workspace.id, process.env["WORKSPACE_ID"]));
      if (ws) return ws;
    }
    const [ws] = await db.select().from(workspace).orderBy(asc(workspace.createdAt)).limit(1);
    return ws ?? null;
  }

  fastify.post("/session", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const start = Date.now();

    try {
      const body = z.object({ email: z.string().email() }).parse(request.body);

      const ws = await defaultWorkspace();
      if (!ws) {
        throw new AppError(ErrorCode.INTERNAL_ERROR, "No workspace seeded", 500, traceId);
      }

      // Stub IdP with JIT provisioning: one row per email in the dev workspace.
      let [dbUser] = await db
        .select()
        .from(user)
        .where(and(eq(user.workspaceId, ws.id), eq(user.email, body.email)));
      if (!dbUser) {
        [dbUser] = await db
          .insert(user)
          .values({
            workspaceId: ws.id,
            email: body.email,
            name: body.email.split("@")[0],
            status: "active",
            idpSubject: `stub|${body.email}`,
          })
          .returning();
        logger.info({ traceId, userId: dbUser.id, email: body.email }, "auth.jit_provisioned");
      }

      // Register the session with the identity store so middleware can resolve it.
      const sessionId = await identity.createSession(dbUser.id, ws.id, ws.region);

      reply.setCookie("session", sessionId, {
        httpOnly: true,
        secure: false, // true in prod
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      await audit({
        db,
        logger,
        event: {
          workspaceId: ws.id,
          actorId: dbUser.id,
          action: AuditAction.SESSION_CREATED,
          resourceType: "session",
          traceId,
          payload: { email: body.email },
        },
      });

      logger.info(
        { traceId, userId: dbUser.id, workspaceId: ws.id, durationMs: Date.now() - start },
        "auth.session.created",
      );

      return reply.send({ sessionId, traceId });
    } catch (err) {
      if (err instanceof AppError) throw err;
      logger.error({ err, traceId }, "auth.session.failed");
      throw new AppError(ErrorCode.INTERNAL_ERROR, "Failed to create session", 500, traceId);
    }
  });

  fastify.get("/me", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = request.session;

    if (!session) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, traceId);
    }

    const [dbUser] = await db.select().from(user).where(eq(user.id, session.userId));
    if (!dbUser) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Unknown session user", 401, traceId);
    }

    return reply.send({
      userId: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      workspaceId: session.workspaceId,
      region: session.region,
      traceId,
    });
  });
};
