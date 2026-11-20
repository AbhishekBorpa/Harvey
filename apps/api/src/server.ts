import { config as loadDotenv } from "dotenv";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Load repo-root .env if present; real env vars take precedence.
loadDotenv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

import Fastify from "fastify";
import fp from "fastify-plugin";
import cookie from "@fastify/cookie";
import { loadEnv, logger, isAppError } from "@harvey/shared";
import { ZodError } from "zod";
import { createIdentity } from "@harvey/identity";
import { createDbClient } from "@harvey/db";
import { authRoutes } from "./routes/auth.routes";
import { mattersRoutes } from "./routes/matters.routes";
import { ownerRoutes } from "./routes/owner.routes";
import { documentsRoutes } from "./routes/documents.routes";
import { threadsRoutes } from "./routes/threads.routes";
import { retrievalRoutes } from "./routes/retrieval.routes";
import { adminRoutes } from "./routes/admin.routes";
import { workflowsRoutes } from "./routes/workflows.routes";
import { agentsRoutes } from "./routes/agents.routes";
import { reviewTablesRoutes } from "./routes/review-tables.routes";
import { guidanceRoutes } from "./routes/guidance.routes";
import { libraryRoutes } from "./routes/library.routes";
import { workspaceOwnerRoutes } from "./routes/workspace-owner.routes";
import { sessionMiddleware } from "./middleware/session";
import { policyMiddleware } from "./middleware/policy";
import { traceMiddleware } from "./middleware/trace";
import { idempotencyMiddleware } from "./middleware/idempotency";
import { scimRoutes } from "./routes/scim.routes";

export interface BuiltApp {
  app: ReturnType<typeof Fastify>;
  db: ReturnType<typeof createDbClient>;
  identity: ReturnType<typeof createIdentity>;
}

export interface BuildAppOptions {
  /** Override the connection string (tests point at the test database). */
  databaseUrl?: string;
}

/**
 * Build the Fastify instance without listening. Tests use this with
 * `app.inject`; the entrypoint calls `listen` below.
 */
export async function buildApp(options: BuildAppOptions = {}): Promise<BuiltApp> {
  const env = loadEnv();

  const db = createDbClient(options.databaseUrl ?? env.DATABASE_URL);
  const identity = createIdentity({ db, logger });

  const app = Fastify({
    logger,
    requestIdHeader: "x-trace-id",
  });

  await app.register(cookie, {
    secret: env.NEXTAUTH_SECRET,
    parseOptions: {},
  });

  // Middleware — order matters: trace → session → policy → routes.
  // Wrapped in fastify-plugin so the hooks escape encapsulation and run for
  // the sibling route plugins below.
  await app.register(fp(traceMiddleware));
  await app.register(fp(sessionMiddleware), { identity });
  await app.register(fp(policyMiddleware));
  await app.register(idempotencyMiddleware, { db });

  app.setErrorHandler((error, request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    if (isAppError(error)) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, trace_id: error.traceId ?? traceId },
      });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: { code: "validation_error", message: error.issues.map((i) => i.message).join("; "), trace_id: traceId },
      });
    }
    request.log.error({ err: error, traceId }, "unhandled_error");
    return reply.status(500).send({
      error: { code: "internal_error", message: "Internal error", trace_id: traceId },
    });
  });

  // Health
  app.get("/health", async () => ({ status: "ok" }));

  // Routes
  await app.register(authRoutes, { prefix: "/auth", db, identity });
  await app.register(mattersRoutes, { prefix: "/matters", db });
  await app.register(ownerRoutes, { prefix: "/owner", db });
  await app.register(documentsRoutes, { prefix: "/documents", db });
  await app.register(threadsRoutes, { prefix: "/threads", db });
  await app.register(retrievalRoutes, { prefix: "/retrieval", db });
  await app.register(adminRoutes, { prefix: "/admin", db });
  await app.register(workflowsRoutes, { prefix: "/workflows", db });
  await app.register(agentsRoutes, { prefix: "/agents", db });
  await app.register(reviewTablesRoutes, { prefix: "/review-tables", db });
  await app.register(guidanceRoutes, { prefix: "/guidance", db });
  await app.register(libraryRoutes, { prefix: "/library", db });
  await app.register(workspaceOwnerRoutes, { prefix: "/workspace-owner", db });
  await app.register(scimRoutes, { prefix: "/scim/v2", db });

  return { app, db, identity };
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isEntrypoint) {
  const { app } = await buildApp();
  const port = Number(process.env["PORT"]) || 3001;

  app.listen({ port, host: "0.0.0.0" }, (err: Error | null) => {
    if (err) {
      app.log.error(err);
      process.exit(1);
    }
    app.log.info({ port }, "harvey api listening");
  });
}
