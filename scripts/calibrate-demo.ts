import nextEnv from '@next/env';
import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { getDb, getPool } from '../src/lib/db/client';
import { tenants, routes, audit } from '../src/db/schema';
nextEnv.loadEnvConfig(process.cwd());
try {
  if (process.env.ALLOW_SIMULATED_SEED !== 'true') throw Error('Isolated seed flag required');
  await getDb().transaction(async (tx) => {
    const id = 'medbridge-public-demo';
    const [tenant] = await tx.select().from(tenants).where(eq(tenants.id, id)).for('update');
    if (!tenant?.publicDemo || !tenant.simulated)
      throw Error('Only the isolated public fixture can be calibrated');
    const [route] = await tx
      .select()
      .from(routes)
      .where(and(eq(routes.tenantId, id), eq(routes.id, 'route-B-A')));
    if (route.capacity === 5000) {
      console.log('Demo calibration already applied.');
      return;
    }
    await tx
      .update(routes)
      .set({ capacity: 5000 })
      .where(and(eq(routes.tenantId, id), eq(routes.id, route.id)));
    await tx
      .update(tenants)
      .set({ revision: tenant.revision + 1 })
      .where(eq(tenants.id, id));
    await tx
      .insert(audit)
      .values({
        id: randomUUID(),
        tenantId: id,
        actor: 'system:fixture-calibration',
        action: 'simulation.route_calibrated',
        entityId: route.id,
        metadata: {
          facilityId: 'fac-b',
          before: { capacity: route.capacity },
          after: { capacity: 5000 },
          reason:
            'Fictional regional-hub route supports the specified A/X demonstration while other routes remain constrained.',
        },
        createdAt: new Date().toISOString(),
      });
    console.log('Isolated B → A regional-hub route calibrated.');
  });
} catch {
  console.error('Demo calibration failed; verify isolated fixture configuration.');
  process.exitCode = 1;
} finally {
  await getPool().end();
}
