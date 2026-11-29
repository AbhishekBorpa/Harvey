import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import * as schema from "./schema";

export function createDbClient(connectionString: string) {
  const max = Number(process.env["DB_POOL_MAX"] ?? "20");
  const idleTimeoutMillis = Number(process.env["DB_IDLE_TIMEOUT_MS"] ?? "30000");
  const connectionTimeoutMillis = Number(process.env["DB_CONNECTION_TIMEOUT_MS"] ?? "5000");
  const pool = new Pool({
    connectionString,
    max: Number.isFinite(max) && max > 0 ? max : 20,
    idleTimeoutMillis: Number.isFinite(idleTimeoutMillis) ? idleTimeoutMillis : 30000,
    connectionTimeoutMillis: Number.isFinite(connectionTimeoutMillis) ? connectionTimeoutMillis : 5000,
  });
  return drizzle(pool, { schema });
}

export type DbClient = ReturnType<typeof createDbClient>;
export type DbTransaction = Parameters<Parameters<DbClient["transaction"]>[0]>[0];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Execute `fn` inside a transaction with Postgres RLS session variables pinned
 * to `workspaceId` (matching `0001_extensions_and_rls.sql`). When `role` or
 * `DB_RLS_ROLE` (e.g. `app_user`) is set, switches to that non-owner role for
 * the duration of the transaction so RLS policies are enforced.
 */
export async function withWorkspaceRls<T>(
  db: DbClient,
  workspaceId: string,
  fn: (tx: DbTransaction) => Promise<T>,
  opts?: { role?: string },
): Promise<T> {
  if (!UUID_RE.test(workspaceId)) {
    throw new Error(`withWorkspaceRls: invalid workspaceId "${workspaceId}"`);
  }
  const rlsRole = opts?.role ?? process.env["DB_RLS_ROLE"];
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_workspace_id', ${workspaceId}, true)`);
    if (rlsRole) {
      if (!/^[a-z_][a-z0-9_]*$/i.test(rlsRole)) {
        throw new Error(`withWorkspaceRls: invalid role "${rlsRole}"`);
      }
      await tx.execute(sql.raw(`SET LOCAL ROLE ${rlsRole}`));
    }
    return fn(tx);
  });
}

export { schema };
