import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { sql } from "drizzle-orm";
import { createDbClient, type DbClient } from "@harvey/db";

const ADMIN_URL =
  process.env["TEST_ADMIN_DATABASE_URL"] ??
  "postgresql://harvey:harvey@localhost:5433/postgres";
const TEST_URL =
  process.env["TEST_DATABASE_URL"] ??
  "postgresql://harvey:harvey@localhost:5433/harvey_test";

const MIGRATIONS_DIR = join(import.meta.dirname, "../../db/migrations");

/**
 * Create the test database if needed and apply the SQL migrations once.
 * Safe to call from every test file — the work is idempotent.
 */
export async function ensureTestDatabase(): Promise<void> {
  const admin = new Client({ connectionString: ADMIN_URL });
  await admin.connect();
  try {
    const exists = await admin.query(
      "select 1 from pg_database where datname = 'harvey_test'",
    );
    if (exists.rowCount === 0) {
      await admin.query("create database harvey_test");
    }
  } finally {
    await admin.end();
  }

  const client = new Client({ connectionString: TEST_URL });
  await client.connect();
  try {
    const applied = await client.query(
      "select to_regclass('public.audit_event') as table",
    );
    if (applied.rows[0]?.table) return;

    for (const file of readdirSync(MIGRATIONS_DIR)
      .filter((name) => name.endsWith(".sql"))
      .sort()) {
      const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
      await client.query(sql);
    }
  } finally {
    await client.end();
  }
}

/** Remove all rows between tests. */
export async function truncateAll(db: DbClient): Promise<void> {
  await db.execute(
    sql.raw(`truncate table
      workspace, "user", "group", group_member, matter, matter_acl,
      document, document_version, chunk, thread, message,
      workflow, run, run_step, approval, agent, agent_trigger, audit_event
     restart identity cascade`),
  );
}

export function createTestDb(): DbClient {
  return createDbClient(TEST_URL);
}

export const testDatabaseUrl = TEST_URL;
