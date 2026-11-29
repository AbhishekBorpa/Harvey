export interface CacheStats {
  size: number;
  hits: number;
  misses: number;
}

interface CacheEntry<V> {
  value: V;
  expiresAt: number;
}

/**
 * Bounded, workspace-scoped in-memory TTL cache.
 * Intended only for workspace-level catalogs/config (never matter/document ACLs).
 */
export class TtlCache<V> {
  private readonly store = new Map<string, CacheEntry<V>>();
  private hits = 0;
  private misses = 0;

  constructor(
    private readonly ttlMs = 30_000,
    private readonly maxEntries = 500,
  ) {}

  private makeKey(workspaceId: string, key: string): string {
    return `${workspaceId}:${key}`;
  }

  get(workspaceId: string, key: string): V | undefined {
    const full = this.makeKey(workspaceId, key);
    const entry = this.store.get(full);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(full);
      this.misses++;
      return undefined;
    }
    // Refresh insertion order for LRU eviction
    this.store.delete(full);
    this.store.set(full, entry);
    this.hits++;
    return entry.value;
  }

  set(workspaceId: string, key: string, value: V, customTtlMs?: number): void {
    const full = this.makeKey(workspaceId, key);
    if (this.store.size >= this.maxEntries && !this.store.has(full)) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    const effectiveTtl = Math.min(customTtlMs ?? this.ttlMs, 60_000);
    this.store.set(full, {
      value,
      expiresAt: Date.now() + effectiveTtl,
    });
  }

  invalidateWorkspace(workspaceId: string): number {
    const prefix = `${workspaceId}:`;
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed++;
      }
    }
    return removed;
  }

  getStats(): CacheStats {
    return {
      size: this.store.size,
      hits: this.hits,
      misses: this.misses,
    };
  }
}
