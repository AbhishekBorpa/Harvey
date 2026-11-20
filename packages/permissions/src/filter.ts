import { and, eq, inArray, isNull, or, type SQL } from "drizzle-orm";
import { document, groupMember, matter, matterAcl, matterWall } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import type { Logger } from "@harvey/shared";

export type Action = "read" | "write" | "manage" | "delete";

/** Minimum ACL level required for each action. */
const REQUIRED_LEVELS: Record<Action, string[]> = {
  read: ["view", "edit", "manage"],
  write: ["edit", "manage"],
  manage: ["manage"],
  delete: ["manage"],
};

export interface FilterOptions {
  db: DbClient;
  logger: Logger;
  user: { id: string; workspaceId: string };
  /** "matter" | "document" | ... — unknown types fail closed. */
  resourceType: string;
  /** Empty means "every resource of this type in the workspace". */
  resourceIds: string[];
  action: Action;
}

function isAction(value: string): value is Action {
  return value in REQUIRED_LEVELS;
}

/**
 * Matter ids the user may act on, resolved from matter_acl (direct user rows
 * and rows for groups the user belongs to) inside their workspace.
 */
async function permittedMatterIds(
  db: DbClient,
  user: { id: string; workspaceId: string },
  action: Action,
): Promise<string[]> {
  const groupRows = await db
    .select({ id: groupMember.groupId })
    .from(groupMember)
    .where(eq(groupMember.userId, user.id));
  const groupIds = groupRows.map((row) => row.id);

  const aclRows = await db
    .select({ id: matterAcl.matterId })
    .from(matterAcl)
    .innerJoin(matter, eq(matterAcl.matterId, matter.id))
    .where(
      and(
        eq(matter.workspaceId, user.workspaceId),
        isNull(matter.deletedAt),
        or(
          and(eq(matterAcl.principalType, "user"), eq(matterAcl.principalId, user.id)),
          and(eq(matterAcl.principalType, "group"), inArray(matterAcl.principalId, groupIds)),
        )!,
        inArray(matterAcl.level, REQUIRED_LEVELS[action]),
      ),
    );

  // Ethical walls: block access to walled matters entirely.
  const wallRows = await db
    .select({ id: matterWall.matterId })
    .from(matterWall)
    .innerJoin(matter, eq(matterWall.matterId, matter.id))
    .where(
      and(
        eq(matter.workspaceId, user.workspaceId),
        or(
          and(eq(matterWall.principalType, "user"), eq(matterWall.principalId, user.id)),
          and(eq(matterWall.principalType, "group"), inArray(matterWall.principalId, groupIds)),
        )!,
      ),
    );

  const walled = new Set(wallRows.map((row) => row.id));
  return aclRows.map((row) => row.id).filter((id) => !walled.has(id));
}

/**
 * Compute the permitted subset of `resourceIds` for the caller.
 * Permissions resolve before retrieval — callers search only inside the
 * returned set. Fail closed: unknown resource types and unavailable db return [].
 */
export async function filter(opts: FilterOptions): Promise<string[]> {
  const { db, logger, user, resourceType, resourceIds, action } = opts;
  logger.debug({ resourceType, resourceIds, user: user.id, action }, "permissions.filter");

  if (!db || !user.workspaceId) return [];
  if (!isAction(action)) return [];

  try {
    const permittedMatters = await permittedMatterIds(db, user, action);

    if (resourceType === "matter") {
      const set = new Set(permittedMatters);
      return resourceIds.length > 0
        ? resourceIds.filter((id) => set.has(id))
        : [...set];
    }

    if (resourceType === "document") {
      const conditions: SQL[] = [
        eq(document.workspaceId, user.workspaceId),
        isNull(document.deletedAt),
        inArray(document.matterId, permittedMatters),
      ];
      if (resourceIds.length > 0) {
        conditions.push(inArray(document.id, resourceIds));
      }

      const rows = await db
        .select({ id: document.id })
        .from(document)
        .where(and(...conditions));

      const set = new Set(rows.map((row) => row.id));
      return resourceIds.length > 0
        ? resourceIds.filter((id) => set.has(id))
        : [...set];
    }

    logger.warn({ resourceType, user: user.id }, "permissions.filter unknown resource type — denied");
    return [];
  } catch (err) {
    logger.error({ err, resourceType, user: user.id, action }, "permissions.filter failed closed");
    return [];
  }
}
