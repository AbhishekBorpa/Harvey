import { and, eq, inArray, isNull, notInArray, or, sql, type SQL } from "drizzle-orm";
import {
  clientMatter,
  clientMatterWall,
  document,
  group,
  groupMember,
  matter,
  matterAcl,
  matterWall,
  sharedSpace,
  sharedSpaceMember,
  sharedSpaceResource,
} from "@harvey/db";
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
): Promise<{ ids: string[]; walledIds: string[] }> {
  const groupRows = await db
    .select({ id: groupMember.groupId })
    .from(groupMember)
    .innerJoin(group, eq(groupMember.groupId, group.id))
    .where(and(
      eq(groupMember.userId, user.id),
      eq(group.workspaceId, user.workspaceId),
    ));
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

  const sharedMemberLevels = action === "read" ? ["view", "edit", "manage"] : action === "write" ? ["edit", "manage"] : [];
  const sharedResourceLevels = action === "read" ? ["view", "edit"] : action === "write" ? ["edit"] : [];
  const sharedRows = sharedMemberLevels.length && sharedResourceLevels.length
    ? await db.select({ id: matter.id })
        .from(sharedSpaceResource)
        .innerJoin(sharedSpace, eq(sharedSpaceResource.spaceId, sharedSpace.id))
        .innerJoin(sharedSpaceMember, and(
          eq(sharedSpaceMember.spaceId, sharedSpace.id),
          eq(sharedSpaceMember.workspaceId, user.workspaceId),
        ))
        .innerJoin(matter, eq(sharedSpaceResource.resourceId, matter.id))
        .where(and(
          eq(sharedSpaceResource.workspaceId, user.workspaceId),
          eq(sharedSpaceResource.resourceType, "matter"),
          eq(sharedSpaceResource.status, "approved"),
          inArray(sharedSpaceResource.level, sharedResourceLevels),
          eq(sharedSpace.workspaceId, user.workspaceId),
          eq(sharedSpace.status, "active"),
          eq(sharedSpaceMember.principalUserId, user.id),
          eq(sharedSpaceMember.status, "active"),
          inArray(sharedSpaceMember.level, sharedMemberLevels),
          eq(matter.workspaceId, user.workspaceId),
          isNull(matter.deletedAt),
        ))
    : [];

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

  const walledIds = wallRows.map((row) => row.id);
  const walled = new Set(walledIds);
  const permitted = new Set([...aclRows.map((row) => row.id), ...sharedRows.map((row) => row.id)]);
  return {
    ids: [...permitted].filter((id) => !walled.has(id)),
    walledIds,
  };
}

/**
 * Client-matter ids the caller is ethically walled from. Documents tagged with
 * any of these are hidden regardless of access to the containing Vault/matter.
 * Fail closed: an unavailable db returns an empty set (no documents are extra
 * exposed — the document queries below still scope by permitted matters).
 */
async function walledClientMatterIds(
  db: DbClient,
  user: { id: string; workspaceId: string },
): Promise<Set<string>> {
  try {
    const groupRows = await db
      .select({ id: groupMember.groupId })
      .from(groupMember)
      .innerJoin(group, eq(groupMember.groupId, group.id))
      .where(and(
        eq(groupMember.userId, user.id),
        eq(group.workspaceId, user.workspaceId),
      ));
    const groupIds = groupRows.map((row) => row.id);
    const rows = await db
      .select({ id: clientMatterWall.clientMatterId })
      .from(clientMatterWall)
      .innerJoin(clientMatter, eq(clientMatterWall.clientMatterId, clientMatter.id))
      .where(and(
        eq(clientMatter.workspaceId, user.workspaceId),
        or(
          and(eq(clientMatterWall.principalType, "user"), eq(clientMatterWall.principalId, user.id)),
          and(eq(clientMatterWall.principalType, "group"), inArray(clientMatterWall.principalId, groupIds)),
        )!,
      ));
    return new Set(rows.map((row) => row.id));
  } catch {
    return new Set();
  }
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
    const matterScope = await permittedMatterIds(db, user, action);

    if (resourceType === "matter") {
      const set = new Set(matterScope.ids);
      return resourceIds.length > 0
        ? resourceIds.filter((id) => set.has(id))
        : [...set];
    }

    if (resourceType === "document") {
      const set = new Set<string>();
      const walledClientMatters = await walledClientMatterIds(db, user);
      const clientMatterVisible: SQL = walledClientMatters.size > 0
        ? or(isNull(document.clientMatterId), notInArray(document.clientMatterId, [...walledClientMatters]))!
        : sql`true`;
      if (matterScope.ids.length > 0) {
        const conditions: SQL[] = [
          eq(document.workspaceId, user.workspaceId),
          isNull(document.deletedAt),
          inArray(document.matterId, matterScope.ids),
          clientMatterVisible,
        ];
        if (resourceIds.length > 0) conditions.push(inArray(document.id, resourceIds));
        const rows = await db.select({ id: document.id }).from(document).where(and(...conditions));
        for (const row of rows) set.add(row.id);
      }

      const sharedMemberLevels = action === "read" ? ["view", "edit", "manage"] : action === "write" ? ["edit", "manage"] : [];
      const sharedResourceLevels = action === "read" ? ["view", "edit"] : action === "write" ? ["edit"] : [];
      if (sharedMemberLevels.length && sharedResourceLevels.length) {
        const conditions: SQL[] = [
          eq(sharedSpaceResource.workspaceId, user.workspaceId),
          eq(sharedSpaceResource.resourceType, "document"),
          eq(sharedSpaceResource.status, "approved"),
          inArray(sharedSpaceResource.level, sharedResourceLevels),
          eq(sharedSpace.workspaceId, user.workspaceId),
          eq(sharedSpace.status, "active"),
          eq(sharedSpaceMember.workspaceId, user.workspaceId),
          eq(sharedSpaceMember.principalUserId, user.id),
          eq(sharedSpaceMember.status, "active"),
          inArray(sharedSpaceMember.level, sharedMemberLevels),
          eq(document.workspaceId, user.workspaceId),
          isNull(document.deletedAt),
          clientMatterVisible,
        ];
        if (resourceIds.length > 0) conditions.push(inArray(document.id, resourceIds));
        const rows = await db.select({ id: document.id, matterId: document.matterId })
          .from(sharedSpaceResource)
          .innerJoin(sharedSpace, eq(sharedSpaceResource.spaceId, sharedSpace.id))
          .innerJoin(sharedSpaceMember, and(
            eq(sharedSpaceMember.spaceId, sharedSpace.id),
            eq(sharedSpaceMember.workspaceId, user.workspaceId),
          ))
          .innerJoin(document, eq(sharedSpaceResource.resourceId, document.id))
          .where(and(...conditions));
        const walled = new Set(matterScope.walledIds);
        for (const row of rows) {
          if (!walled.has(row.matterId)) set.add(row.id);
        }
      }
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
