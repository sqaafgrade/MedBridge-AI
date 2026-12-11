import { createSeed } from '@/db/seed/data';
import { getDb } from '../db/client';
import { loadNetwork, releaseExpired } from '../db/repository';
import { scopeNetwork } from '../auth/policy';
import { Actor, Network } from '../domain';
import { cachedWorkspace } from './cached-workspace';
import { workspacePayload, type WorkspacePayload } from '../compute/payload';
import { eq } from 'drizzle-orm';
import { tenants } from '@/db/schema';
export { workspacePayload, type WorkspacePayload };
type Cache = { payload: WorkspacePayload; expires: number };
const shared = globalThis as unknown as {
  medbridgeDemoCache?: Cache;
  medbridgeDemoPending?: Promise<WorkspacePayload>;
};
async function refreshDemo(): Promise<WorkspacePayload> {
  if (process.env.DATABASE_URL) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const read = (async () => {
        const id = process.env.DEMO_TENANT_ID || 'medbridge-public-demo';
        const [tenant] = await getDb().select().from(tenants).where(eq(tenants.id, id));
        if (!tenant?.publicDemo) throw Error('Public tenant unavailable');
        return loadNetwork(id);
      })();
      const network = await Promise.race([
        read,
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), 4000);
        }),
      ]);
      if (network) return workspacePayload(network, 'Supabase PostgreSQL · synthetic read-only tenant');
    } catch {
      /* Only the public synthetic fixture can fall back. Protected reads never do. */
    } finally {
      clearTimeout(timer);
    }
  }
  return (
    shared.medbridgeDemoCache?.payload ||
    workspacePayload(
      createSeed(),
      process.env.DATABASE_URL
        ? 'Bundled synthetic fixture · database unavailable · read-only'
        : 'Bundled synthetic fixture · read-only',
    )
  );
}
export async function publicDemo() {
  const cache = shared.medbridgeDemoCache;
  if (cache && cache.expires > Date.now()) return cache.payload;
  if (!shared.medbridgeDemoPending)
    shared.medbridgeDemoPending = refreshDemo()
      .then((payload) => {
        shared.medbridgeDemoCache = { payload, expires: Date.now() + 300000 };
        return payload;
      })
      .finally(() => {
        shared.medbridgeDemoPending = undefined;
      });
  return cache?.payload || shared.medbridgeDemoPending;
}
/** Loads the scoped network for an authenticated actor, using the cached demo network for public demo viewers. */
export async function loadActorNetwork(actor: Actor): Promise<Network> {
  const demoId = process.env.DEMO_TENANT_ID || 'medbridge-public-demo';
  if (actor.tenantId === demoId) {
    return scopeNetwork((await publicDemo()).network, actor);
  }
  await releaseExpired(actor.tenantId);
  return scopeNetwork(await loadNetwork(actor.tenantId), actor);
}
/** Builds the initial workspace payload for an authenticated actor without redundant demo queries. */
export async function loadActorWorkspace(actor: Actor): Promise<WorkspacePayload> {
  const demoId = process.env.DEMO_TENANT_ID || 'medbridge-public-demo';
  if (actor.tenantId === demoId) {
    const demo = await publicDemo();
    const network = scopeNetwork(demo.network, actor);
    const source = demo.source.includes('Supabase PostgreSQL')
      ? 'Supabase PostgreSQL · signed-in demo workspace'
      : demo.source;
    return network.facilities.length === demo.network.facilities.length
      ? { ...demo, source }
      : workspacePayload(network, source);
  }
  const network = await loadActorNetwork(actor);
  return cachedWorkspace(network, 'Supabase PostgreSQL · authorized workspace');
}
