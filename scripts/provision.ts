import nextEnv from '@next/env';
import { z } from 'zod';
import { getDb, getPool } from '../src/lib/db/client';
import { users, memberships, facilityAccess } from '../src/db/schema';
nextEnv.loadEnvConfig(process.cwd());
async function main() {
  const [uid, email, tenantId, role, ...facilityIds] = process.argv.slice(2);
  const input = z
    .object({
      uid: z.string().min(1),
      email: z.email(),
      tenantId: z.string().min(1),
      role: z.enum(['coordinator', 'manager', 'viewer']),
    })
    .parse({ uid, email, tenantId, role });
  if (input.tenantId === 'medbridge-public-demo')
    throw Error('Public demo is read-only; provision a private sim-* tenant.');
  await getDb().transaction(async (tx) => {
    await tx
      .insert(users)
      .values({ uid: input.uid, email: input.email, displayName: input.email.split('@')[0] })
      .onConflictDoNothing();
    await tx
      .insert(memberships)
      .values({ tenantId: input.tenantId, userId: input.uid, role: input.role });
    if (facilityIds.length)
      await tx
        .insert(facilityAccess)
        .values(
          facilityIds.map((facilityId) => ({
            tenantId: input.tenantId,
            userId: input.uid,
            facilityId,
          })),
        );
  });
  console.log('Explicit membership provisioned.');
}
main()
  .catch(() => {
    console.error(
      'Provisioning failed. Usage: npm run user:provision -- FIREBASE_UID EMAIL TENANT coordinator|manager|viewer [FACILITY_IDS...]',
    );
    process.exitCode = 1;
  })
  .finally(() => getPool().end());
