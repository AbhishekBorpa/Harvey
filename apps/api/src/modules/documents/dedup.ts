import { and, eq, isNull } from "drizzle-orm";
import { document, type DbClient } from "@harvey/db";

/**
 * Look up an identical upload inside the same matter only. Cross-matter dedup
 * is deliberately excluded: it would expose another matter's document through
 * an upload response and could bypass that matter's ACL.
 */
export async function findDuplicateDocument(
  db: DbClient,
  workspaceId: string,
  matterId: string,
  hash: string,
) {
  const [existing] = await db.select()
    .from(document)
    .where(and(
      eq(document.workspaceId, workspaceId),
      eq(document.matterId, matterId),
      eq(document.hash, hash),
      isNull(document.deletedAt),
    ))
    .limit(1);
  return existing;
}
