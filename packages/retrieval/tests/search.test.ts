import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DbClient } from "@harvey/db";
import { logger } from "@harvey/shared";
import { search } from "../src/index";

const { filterMock, embedTextMock } = vi.hoisted(() => ({
  filterMock: vi.fn(),
  embedTextMock: vi.fn(),
}));

vi.mock("@harvey/permissions", () => ({ filter: filterMock }));
vi.mock("@harvey/models", () => ({ embedText: embedTextMock }));

describe("search permission scope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("searches a directly shared document even when the caller lacks matter access", async () => {
    const documentId = "00000000-0000-4000-8000-000000000001";
    const matterId = "00000000-0000-4000-8000-000000000002";
    filterMock.mockResolvedValue([documentId]);
    embedTextMock.mockRejectedValue(new Error("embedding unavailable"));

    const queries = [
      {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue([{ id: documentId, name: "shared.pdf", matterId }]),
      },
      {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue([{
          id: "00000000-0000-4000-8000-000000000003",
          documentId,
          page: 4,
          ord: 0,
          text: "The contract renews automatically.",
          embeddingRef: null,
        }]),
      },
    ];
    const db = {
      select: vi.fn().mockImplementation(() => queries.shift()),
      execute: vi.fn().mockResolvedValue({
        rows: [{ chunk_id: "00000000-0000-4000-8000-000000000003", score: 1 }],
      }),
    } as unknown as DbClient;

    const results = await search({
      db,
      logger,
      user: { id: "00000000-0000-4000-8000-000000000004", workspaceId: "00000000-0000-4000-8000-000000000005" },
      matterId,
      query: "automatic renewal",
    });

    expect(filterMock).toHaveBeenCalledTimes(1);
    expect(filterMock).toHaveBeenCalledWith(expect.objectContaining({
      resourceType: "document",
      resourceIds: [],
      action: "read",
    }));
    expect(results).toMatchObject([{ documentId, documentName: "shared.pdf", page: 4 }]);
  });

  it("returns nothing when the permitted document set is empty", async () => {
    filterMock.mockResolvedValue([]);
    const db = {
      select: vi.fn(),
      execute: vi.fn(),
    } as unknown as DbClient;

    const results = await search({
      db,
      logger,
      user: { id: "00000000-0000-4000-8000-000000000004", workspaceId: "00000000-0000-4000-8000-000000000005" },
      query: "anything",
    });

    expect(results).toEqual([]);
    // Permission resolution must short-circuit before any query runs.
    expect(db.select).not.toHaveBeenCalled();
    expect(db.execute).not.toHaveBeenCalled();
    expect(embedTextMock).not.toHaveBeenCalled();
  });

  it("never searches outside the permitted document set", async () => {
    const permittedId = "00000000-0000-4000-8000-000000000001";
    const restrictedId = "00000000-0000-4000-8000-000000000009";
    filterMock.mockResolvedValue([permittedId]);
    embedTextMock.mockRejectedValue(new Error("embedding unavailable"));

    // The DB query layer only ever receives the permitted id — a restricted
    // document id must never appear in the IN clause.
    const executeMock = vi.fn().mockResolvedValue({ rows: [] });
    const queries = [
      {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue([{ id: permittedId, name: "allowed.pdf", matterId: "m1" }]),
      },
      {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue([]),
      },
    ];
    const db = {
      select: vi.fn().mockImplementation(() => queries.shift()),
      execute: executeMock,
    } as unknown as DbClient;

    await search({
      db,
      logger,
      user: { id: "00000000-0000-4000-8000-000000000004", workspaceId: "00000000-0000-4000-8000-000000000005" },
      query: "privileged",
    });

    const sqlTexts = executeMock.mock.calls.map((call) => JSON.stringify(call[0]));
    for (const text of sqlTexts) {
      expect(text).not.toContain(restrictedId);
    }
    expect(sqlTexts.join(" ")).toContain(permittedId);
  });
});
