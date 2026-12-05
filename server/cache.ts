// ============================================================
// server/cache.ts
// In-memory SHA-256 hash-keyed LRU cache (max 100 entries)
// ============================================================

import { createHash } from 'crypto';

export interface CacheEntry<T = unknown> {
  data: T;
  cachedAt: number;
}

const MAX_CACHE_ENTRIES = 100;
const cacheStore = new Map<string, CacheEntry>();

export function hashPayload(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
}

export function getCachedValue<T>(key: string): T | null {
  const entry = cacheStore.get(key);
  if (!entry) return null;
  cacheStore.delete(key);
  cacheStore.set(key, entry);
  return entry.data as T;
}

export function setCachedValue<T>(key: string, data: T): void {
  if (cacheStore.has(key)) {
    cacheStore.delete(key);
  } else if (cacheStore.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cacheStore.keys().next().value;
    if (oldestKey !== undefined) cacheStore.delete(oldestKey);
  }
  cacheStore.set(key, { data, cachedAt: Date.now() });
}

export function clearInsightCache(): void {
  cacheStore.clear();
}
