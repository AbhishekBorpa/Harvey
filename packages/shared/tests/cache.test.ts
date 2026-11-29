import { describe, expect, it } from "vitest";
import { TtlCache } from "../src/cache";

describe("TtlCache", () => {
  it("isolates entries strictly by workspaceId and tracks hit/miss stats", () => {
    const cache = new TtlCache<string>(30_000, 10);
    cache.set("ws-1", "models", "claude");

    expect(cache.get("ws-1", "models")).toBe("claude");
    expect(cache.get("ws-2", "models")).toBeUndefined();
    expect(cache.getStats()).toEqual({ size: 1, hits: 1, misses: 1 });
  });

  it("evicts oldest entry when maxEntries is reached and invalidates per workspace", () => {
    const cache = new TtlCache<number>(30_000, 2);
    cache.set("ws-1", "a", 1);
    cache.set("ws-1", "b", 2);
    cache.set("ws-2", "c", 3);

    expect(cache.get("ws-1", "a")).toBeUndefined();
    expect(cache.get("ws-1", "b")).toBe(2);
    expect(cache.invalidateWorkspace("ws-1")).toBe(1);
    expect(cache.get("ws-1", "b")).toBeUndefined();
    expect(cache.get("ws-2", "c")).toBe(3);
  });
});
