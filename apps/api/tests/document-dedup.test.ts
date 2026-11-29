import { describe, expect, it, vi } from "vitest";
import type { DbClient } from "@harvey/db";
import { findDuplicateDocument } from "../src/modules/documents/dedup";

function fakeDb(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(rows);
  const where = vi.fn().mockReturnValue({ limit });
  const from = vi.fn().mockReturnValue({ where });
  const select = vi.fn().mockReturnValue({ from });
  return { db: { select } as unknown as DbClient, where, limit };
}

function sqlParams(node: unknown): unknown[] {
  if (!node || typeof node !== "object") return [];
  const candidate = node as { queryChunks?: unknown[]; value?: unknown; constructor?: { name?: string } };
  if (Array.isArray(candidate.queryChunks)) {
    return candidate.queryChunks.flatMap(sqlParams);
  }
  if (candidate.constructor?.name === "Param") return [candidate.value];
  return [];
}

const existing = { id: "doc-1", name: "agreement.pdf", status: "ready" };

describe("findDuplicateDocument", () => {
  it("returns an existing document with the same hash in the same matter", async () => {
    const { db, where, limit } = fakeDb([existing]);
    const result = await findDuplicateDocument(db, "ws-1", "matter-1", "hash-1");

    expect(result).toEqual(existing);
    expect(limit).toHaveBeenCalledWith(1);
    expect(sqlParams(where.mock.calls[0]![0])).toEqual(["ws-1", "matter-1", "hash-1"]);
  });

  it("returns no match when the hash is new", async () => {
    const { db } = fakeDb([]);
    await expect(findDuplicateDocument(db, "ws-1", "matter-1", "new-hash"))
      .resolves.toBeUndefined();
  });
});
