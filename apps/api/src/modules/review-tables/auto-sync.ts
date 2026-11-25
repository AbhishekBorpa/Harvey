import { and, eq } from "drizzle-orm";
import { reviewTable } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import type { Logger } from "@harvey/shared";
import { audit } from "@harvey/audit";

export async function autoSyncReviewTablesForMatter(input: {
  db: DbClient;
  logger: Logger;
  workspaceId: string;
  matterId: string;
  actorId: string;
  doc: { id: string; name: string };
  traceId: string;
}): Promise<number> {
  const tables = await input.db
    .select()
    .from(reviewTable)
    .where(
      and(
        eq(reviewTable.workspaceId, input.workspaceId),
        eq(reviewTable.matterId, input.matterId),
      ),
    );

  let updatedCount = 0;
  for (const tbl of tables) {
    const existingRows = Array.isArray(tbl.rows)
      ? (tbl.rows as Array<Record<string, unknown>>)
      : [];
    const alreadyPresent = existingRows.some((r) => r["documentId"] === input.doc.id);
    if (alreadyPresent) continue;

    const columns = Array.isArray(tbl.columns)
      ? (tbl.columns as Array<{ key?: string; label?: string; name?: string }>)
      : [];
    const cells: Record<string, unknown> = {};
    for (const col of columns) {
      const colKey = col.key ?? col.label ?? col.name ?? "";
      if (colKey) {
        cells[colKey] = {
          value: null,
          verificationStatus: "unverified",
          locked: false,
        };
      }
    }

    const nextRows = [
      ...existingRows,
      {
        documentId: input.doc.id,
        documentName: input.doc.name,
        status: "pending",
        cells,
      },
    ];

    await input.db
      .update(reviewTable)
      .set({ rows: nextRows, updatedAt: new Date() })
      .where(eq(reviewTable.id, tbl.id));

    await audit({
      db: input.db,
      logger: input.logger,
      event: {
        workspaceId: input.workspaceId,
        actorId: input.actorId,
        action: "review_table.auto_synced",
        resourceType: "review_table",
        resourceId: tbl.id,
        traceId: input.traceId,
        payload: { document_id: input.doc.id, document_name: input.doc.name },
      },
    });
    updatedCount += 1;
  }

  return updatedCount;
}
