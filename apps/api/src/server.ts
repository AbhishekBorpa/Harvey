import { config as loadDotenv } from "dotenv";
import { fileURLToPath } from "node:url";

// Load repo-root .env if present; real env vars take precedence.
loadDotenv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

import Fastify from "fastify";
import fp from "fastify-plugin";
import cookie from "@fastify/cookie";
import multipart from "@fastify/multipart";
import { eq } from "drizzle-orm";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { createIdentity } from "@harvey/identity";
import { createDbClient, user, workspace } from "@harvey/db";
import { loadApiConfig, MAX_UPLOAD_BYTES } from "./config";
import { errorHandlerPlugin } from "./plugins";
import { buildOpenApiSpec, type OpenApiRouteEntry } from "./openapi";
import { sessionMiddleware } from "./middleware/session";
import { ipAllowlistMiddleware } from "./middleware/ip-allowlist";
import { policyMiddleware } from "./middleware/policy";
import { traceMiddleware } from "./middleware/trace";
import { idempotencyMiddleware } from "./middleware/idempotency";
import {
  adminRoutes,
  agentsRoutes,
  authRoutes,
  apiKeysRoutes,
  documentsRoutes,
  draftsRoutes,
  exportsRoutes,
  guidanceRoutes,
  horizonRoutes,
  intakeRoutes,
  outlookRoutes,
  libraryRoutes,
  mattersRoutes,
  memoryRoutes,
  onboardingRoutes,
  ownerRoutes,
  retrievalRoutes,
  reviewTablesRoutes,
  scimRoutes,
  spacesRoutes,
  threadsRoutes,
  toolsRoutes,
  workflowsRoutes,
  workspaceOwnerRoutes,
  approvalsRoutes,
  clientMattersRoutes,
  retentionRoutes,
  translationRoutes,
  ansaradaRoutes,
  netDocumentsRoutes,
  nudgesRoutes,
  vaultOrganizationRoutes,
  legalResearchRoutes,
  dmsRoutes,
  integrationsRoutes,
  citeCheckRoutes,
  billingRoutes,
  commentsRoutes,
  notificationsRoutes,
  mcpRoutes,
} from "./modules";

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
 * `app.inject`; the entrypoint calls `listen` in index.ts.
 */
export async function buildApp(options: BuildAppOptions = {}): Promise<BuiltApp> {
  const { env } = loadApiConfig();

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

  await app.register(multipart, {
    limits: {
      fieldSize: MAX_UPLOAD_BYTES,
      // Uploads are buffered in memory by the handlers (`filePart.toBuffer()`),
      // so a hard per-file ceiling is what keeps a single request from
      // exhausting the process heap.
      fileSize: MAX_UPLOAD_BYTES,
      files: 1,
    },
  });

  const registeredRoutes: OpenApiRouteEntry[] = [];
  app.addHook("onRoute", (routeOptions) => {
    const methods = Array.isArray(routeOptions.method) ? routeOptions.method : [routeOptions.method];
    for (const m of methods) {
      registeredRoutes.push({ method: String(m), url: routeOptions.url });
    }
  });

  // Global plugins & middleware — order matters: trace → session → policy → idempotency → errors
  await app.register(fp(traceMiddleware));
  await app.register(fp(sessionMiddleware), { identity, db });
  await app.register(ipAllowlistMiddleware, { db });
  await app.register(fp(policyMiddleware));
  await app.register(idempotencyMiddleware, { db });
  await app.register(errorHandlerPlugin);

  // Health
  app.get("/health", async () => ({ status: "ok" }));

  // GET /me — specification parity with AGENTS.md v1 API surface
  app.get("/me", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = request.session;
    if (!session) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, traceId);
    }
    const [dbUser] = await db.select().from(user).where(eq(user.id, session.userId));
    if (!dbUser) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Unknown session user", 401, traceId);
    }
    const [ws] = await db.select().from(workspace).where(eq(workspace.id, session.workspaceId)).limit(1);
    return reply.send({
      userId: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role,
      workspaceId: session.workspaceId,
      workspaceName: ws?.name ?? "",
      region: session.region,
      traceId,
    });
  });

  // Domain modules
  await app.register(authRoutes, { prefix: "/auth", db, identity });
  await app.register(apiKeysRoutes, { prefix: "/auth/api-keys", db });
  await app.register(mattersRoutes, { prefix: "/matters", db });
  await app.register(ownerRoutes, { prefix: "/owner", db });
  await app.register(documentsRoutes, { prefix: "/documents", db });
  await app.register(draftsRoutes, { prefix: "/drafts", db });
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
  await app.register(spacesRoutes, { prefix: "/spaces", db, identity });
  await app.register(exportsRoutes, { prefix: "/exports", db });
  await app.register(memoryRoutes, { prefix: "/memory", db });
  await app.register(horizonRoutes, { prefix: "/horizon", db });
  await app.register(intakeRoutes, { prefix: "/intake", db });
  await app.register(outlookRoutes, { prefix: "/outlook", db });
  await app.register(onboardingRoutes, { prefix: "/onboarding", db, identity });
  await app.register(toolsRoutes, { prefix: "/tools", db });
  await app.register(approvalsRoutes, { prefix: "/approvals", db });
  await app.register(clientMattersRoutes, { prefix: "/client-matters", db });
  await app.register(retentionRoutes, { prefix: "/retention", db });
  await app.register(translationRoutes, { prefix: "/translation", db });
  await app.register(ansaradaRoutes, { prefix: "/ansarada", db });
  await app.register(netDocumentsRoutes, { prefix: "/netdocuments", db });
  await app.register(nudgesRoutes, { prefix: "/nudges", db });
  await app.register(vaultOrganizationRoutes, { prefix: "/vault-organization", db });
  await app.register(legalResearchRoutes, { prefix: "/legal-research", db });
  await app.register(dmsRoutes, { prefix: "/dms", db });
  await app.register(integrationsRoutes, { prefix: "/integrations", db });
  await app.register(citeCheckRoutes, { prefix: "/cite-check", db });
  await app.register(billingRoutes, { prefix: "/billing", db });
  await app.register(commentsRoutes, { prefix: "/comments", db });
  await app.register(notificationsRoutes, { prefix: "/notifications", db });
  await app.register(mcpRoutes, { prefix: "/mcp", db });

  app.get("/openapi.json", async () => buildOpenApiSpec(registeredRoutes));

  return { app, db, identity };
}
