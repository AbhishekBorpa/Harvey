import { and, eq, isNull, or, gt } from "drizzle-orm";
import { tenant, entitlement, tenantOverride } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger } from "@harvey/shared";

export interface EntitlementsOptions {
  db: DbClient;
}

export async function check(
  db: DbClient,
  tenantId: string,
  key: string,
): Promise<boolean> {
  // Resolve the tenant's plan.
  const [t] = await db
    .select({ planId: tenant.planId })
    .from(tenant)
    .where(eq(tenant.id, tenantId));
  if (!t) return false;

  // Active, non-expired override wins.
  const now = new Date();
  const overrides = await db
    .select()
    .from(tenantOverride)
    .where(
      and(
        eq(tenantOverride.tenantId, tenantId),
        eq(tenantOverride.key, key),
        or(isNull(tenantOverride.expiresAt), gt(tenantOverride.expiresAt, now)),
      ),
    );
  if (overrides.length > 0) {
    const v = overrides[0].value.toLowerCase();
    return v === "true" || v === "1" || Number(v) > 0;
  }

  if (!t.planId) return false;

  const rows = await db
    .select()
    .from(entitlement)
    .where(and(eq(entitlement.planId, t.planId), eq(entitlement.key, key)));

  if (rows.length === 0) return false;
  const v = rows[0].value.toLowerCase();
  return v === "true" || v === "1" || Number(v) > 0;
}

export async function limit(
  db: DbClient,
  tenantId: string,
  key: string,
): Promise<number | null> {
  const [t] = await db
    .select({ planId: tenant.planId })
    .from(tenant)
    .where(eq(tenant.id, tenantId));
  if (!t) return 0;

  const now = new Date();
  const overrides = await db
    .select()
    .from(tenantOverride)
    .where(
      and(
        eq(tenantOverride.tenantId, tenantId),
        eq(tenantOverride.key, key),
        or(isNull(tenantOverride.expiresAt), gt(tenantOverride.expiresAt, now)),
      ),
    );
  if (overrides.length > 0) {
    const n = Number(overrides[0].value);
    return Number.isFinite(n) ? n : null;
  }

  if (!t.planId) return 0;

  const rows = await db
    .select()
    .from(entitlement)
    .where(and(eq(entitlement.planId, t.planId), eq(entitlement.key, key)));
  if (rows.length === 0) return null;
  const n = Number(rows[0].value);
  return Number.isFinite(n) ? n : null;
}

export { logger };