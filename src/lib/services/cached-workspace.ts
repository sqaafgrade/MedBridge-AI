import { ALGORITHM_VERSION, Network } from '../domain';
import { workspacePayload, type WorkspacePayload } from '../compute/payload';
const shared = globalThis as unknown as {
  medbridgeAnalyticsCache?: Map<string, { payload: WorkspacePayload; expires: number }>;
};
export function cachedWorkspace(network: Network, source: string): WorkspacePayload {
  const cache = (shared.medbridgeAnalyticsCache ??= new Map());
  const key = JSON.stringify({
    tenant: network.tenantId,
    revision: network.revision,
    clock: network.asOf,
    facilities: network.facilities.map((f) => f.id).sort(),
    medicines: network.medicines.map((m) => m.id).sort(),
    algorithm: ALGORITHM_VERSION,
  });
  const existing = cache.get(key);
  if (existing && existing.expires > Date.now()) return { ...existing.payload, network, source };
  const payload = workspacePayload(network, source);
  if (cache.size >= 50) cache.delete(cache.keys().next().value!);
  cache.set(key, { payload, expires: Date.now() + 120000 });
  return payload;
}
