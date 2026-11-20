import { filter, type Action } from "./filter";
import type { DbClient } from "@harvey/db";
import type { Logger } from "@harvey/shared";

export type User = { id: string; workspaceId: string };
export type Resource = { type: string; id: string; workspaceId: string };

export type PermissionResult = boolean;

export interface CanOptions {
  db: DbClient;
  logger: Logger;
  user: User;
  action: Action;
  resource: Resource;
}

/**
 * Check a single resource. Fail closed: no db, no workspace, or a resource in
 * another workspace all return false.
 */
export async function can(opts: CanOptions): Promise<PermissionResult> {
  const { db, logger, user, action, resource } = opts;
  logger.debug({ action, resource, user: user.id }, "permissions.can");

  if (!db || !user.workspaceId) return false;
  if (resource.workspaceId !== user.workspaceId) return false;
  if (!resource.id) return false;

  try {
    const permitted = await filter({
      db,
      logger,
      user,
      resourceType: resource.type,
      resourceIds: [resource.id],
      action,
    });
    return permitted.includes(resource.id);
  } catch (err) {
    logger.error({ err, action, resource, user: user.id }, "permissions.can failed closed");
    return false;
  }
}
