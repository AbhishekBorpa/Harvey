import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { sql } from "drizzle-orm";
import { createDbClient, type DbClient } from "@harvey/db";

const ADMIN_URL =
  process.env["TEST_ADMIN_DATABASE_URL"] ??
  "postgresql://harvey:harvey@localhost:5432/postgres";
const TEST_URL =
  process.env["TEST_DATABASE_URL"] ??
  "postgresql://harvey:harvey@localhost:5432/harvey_test";

const MIGRATIONS_DIR = join(import.meta.dirname, "../../db/migrations");

/** Create the test database if needed and apply the SQL migrations once.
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
      "select to_regclass('public.audit_event') as audit_table, to_regclass('public.idempotency_record') as idempotency_table, to_regclass('public.identity_session') as identity_session_table, to_regclass('public.release_gate') as release_gate_table, to_regclass('public.owner_mfa_credential') as owner_mfa_table",
    );
    const state = applied.rows[0];
    if (state?.audit_table) {
      const ordered = [
        ["idempotency_record", "0010_idempotency_records.sql"],
        ["identity_session", "0011_identity_sessions.sql"],
        ["release_gate", "0013_release_review.sql"],
        ["owner_mfa_credential", "0014_owner_mfa.sql"],
        ["shared_space", "0015_shared_spaces.sql"],
        ["review_table_change", "0016_review_collaboration_exports.sql"],
        ["review_table_extraction", "0018_review_table_extractions.sql"],
      ] as const;
      for (const [tableName, migrationName] of ordered) {
        const table = await client.query(
          "select to_regclass($1) as table_name",
          [`public.${tableName}`],
        );
        if (!table.rows[0]?.table_name) {
          const migration = readdirSync(MIGRATIONS_DIR).filter((name) => name === migrationName)[0];
          if (migration) {
            const sqlText = readFileSync(join(MIGRATIONS_DIR, migration), "utf8");
            await client.query(sqlText);
          }
        }
      }
      const snapshotColumn = await client.query(
        "select 1 from information_schema.columns where table_schema = 'public' and table_name = 'export_record' and column_name = 'snapshot'",
      );
      if (snapshotColumn.rowCount === 0) {
        const migration = readFileSync(join(MIGRATIONS_DIR, "0017_export_snapshots.sql"), "utf8");
        await client.query(migration);
      }
      const collaborationColumns = await client.query(
        "select table_name, column_name from information_schema.columns where table_schema = 'public' and ((table_name = 'review_table' and column_name = 'version') or (table_name = 'review_table_change' and column_name = 'sequence'))",
      );
      if (collaborationColumns.rowCount !== 2) {
        const migration = readFileSync(join(MIGRATIONS_DIR, "0019_review_table_collaboration.sql"), "utf8");
        await client.query(migration);
      }
      const inviteColumns = await client.query(
        "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'shared_space_member' and column_name in ('invite_token_hash', 'invite_expires_at')",
      );
      if (inviteColumns.rowCount !== 2) {
        const migration = readFileSync(join(MIGRATIONS_DIR, "0020_shared_space_invites.sql"), "utf8");
        await client.query(migration);
      }
      const draftColumn = await client.query(
        "select 1 from information_schema.columns where table_schema = 'public' and table_name = 'document' and column_name = 'document_type'",
      );
      if (draftColumn.rowCount === 0) {
        const migration = readFileSync(join(MIGRATIONS_DIR, "0021_draft_persistence.sql"), "utf8");
        await client.query(migration);
      }
      return;
    }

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
    sql.raw(`do $$
      declare t text;
      begin
        for t in select tablename from pg_tables where schemaname='public' loop
          execute format('truncate table %I restart identity cascade', t);
        end loop;
      end $$`),
  );
}

export function createTestDb(): DbClient {
  return createDbClient(TEST_URL);
}

export const testDatabaseUrl = TEST_URL;
