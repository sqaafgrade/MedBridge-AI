import nextEnv from '@next/env';
import { eq, sql } from 'drizzle-orm';
import { getDb, getPool } from '../src/lib/db/client';
import { insertSeed } from '../src/lib/db/repository';
import { createSeed } from '../src/db/seed/data';
import { tenants } from '../src/db/schema';
nextEnv.loadEnvConfig(process.cwd());
async function main() {
  if (process.env.ALLOW_SIMULATED_SEED !== 'true')
    throw new Error('Set ALLOW_SIMULATED_SEED=true only for isolated simulation data.');
  const db = getDb(),
    id = process.env.DEMO_TENANT_ID || 'medbridge-public-demo';
  if (id !== 'medbridge-public-demo' && !id.startsWith('sim-'))
    throw new Error('Seed tenant must be medbridge-public-demo or sim-*');
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${id}))`);
    const existing = await tx.select().from(tenants).where(eq(tenants.id, id));
    if (existing.length) {
      console.log('Seed already exists; existing inventory preserved.');
      return;
    }
    await insertSeed(createSeed(id), tx);
    console.log('Seeded 6 fictional facilities, 24 SKUs and 8,640 daily records.');
  });
}
main()
  .catch((error) => {
    console.error(
      'Seed failed:',
      error.cause?.code || error.code || '',
      error.cause?.message || 'Check isolated seed configuration and database connectivity.',
    );
    process.exitCode = 1;
  })
  .finally(() => getPool().end());
