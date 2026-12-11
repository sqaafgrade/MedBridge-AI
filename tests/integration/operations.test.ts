import nextEnv from '@next/env';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as schema from '@/db/schema';
import { resolveActor } from '@/lib/auth/session';
import { poolConfig } from '@/lib/db/client';
import { loadNetwork } from '@/lib/db/repository';
import {
  createOrganization,
  createTeamInvite,
  joinOrganizationByInvite,
  listTeamAndInvites,
  logDailyConsumption,
  runMaintenanceCron,
  updateMemberAccess,
  upsertFacility,
  upsertMedicine,
  upsertRoute,
  upsertSupplierOffer,
} from '@/lib/services/operations';

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('multi-tenant onboarding, RBAC, CRUD & cron operations on Supabase', () => {
  let pool: Pool;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    pool = new Pool({ ...poolConfig(url!), max: 2, connectionTimeoutMillis: 25000 });
    db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: 'src/db/migrations' });
  }, 180000);

  afterAll(async () => {
    await pool?.end();
  });

  it('supports org creation, invite redemption, facility-scoped CRUD, last-coordinator protection, and cron', async () => {
    const coordUid = 'u-coord-' + randomUUID().slice(0, 8);
    const mgrUid = 'u-mgr-' + randomUUID().slice(0, 8);
    await db.insert(schema.users).values([
      { uid: coordUid, email: `${coordUid}@clinic.org`, displayName: 'Dr Coordinator' },
      { uid: mgrUid, email: `${mgrUid}@clinic.org`, displayName: 'Ward Manager' },
    ]);

    const { tenantId } = await createOrganization(
      { uid: coordUid, email: `${coordUid}@clinic.org`, displayName: 'Dr Coordinator' },
      {
        orgName: 'Indore Regional Network',
        mode: 'operational',
        facilityName: 'Central Hub',
        facilityCode: 'HUB',
        storageCapacity: 15000,
        coldStorage: true,
        includeStarterCatalog: true,
      },
      db,
    );

    const coordActor = {
      uid: coordUid,
      tenantId,
      role: 'coordinator' as const,
      facilityIds: [],
      displayName: 'Dr Coordinator',
      email: `${coordUid}@clinic.org`,
    };

    const { facility: branch } = await upsertFacility(
      coordActor,
      {
        name: 'Rural PHC North',
        code: 'PHC1',
        lat: 22.8,
        lng: 75.9,
        storageCapacity: 4000,
        coldStorage: false,
        kind: 'Primary clinic',
      },
      db,
    );

    const { medicine } = await upsertMedicine(
      coordActor,
      {
        sku: 'SKU-' + randomUUID().slice(0, 6).toUpperCase(),
        name: 'Amoxicillin 500mg',
        strength: '500 mg',
        form: 'Capsule',
        unit: 'capsules',
        storageClass: 'ambient',
      },
      db,
    );

    await upsertRoute(
      coordActor,
      {
        fromFacility: 'fac-hub',
        toFacility: branch.id,
        durationHours: 1.5,
        distanceKm: 32,
        cost: 90000,
        capacity: 5000,
        storageClass: 'ambient',
        available: true,
      },
      db,
    );

    await upsertSupplierOffer(
      coordActor,
      {
        supplierName: 'State Pharma Depot',
        medicineId: medicine.id,
        leadDays: 3,
        packSize: 100,
        minOrder: 100,
        unitCost: 2400,
        availableUnits: 10000,
      },
      db,
    );

    const { invite } = await createTeamInvite(
      coordActor,
      {
        email: `${mgrUid}@clinic.org`,
        role: 'manager',
        facilityIds: [branch.id],
        expiresInDays: 7,
      },
      db,
    );

    await expect(
      joinOrganizationByInvite(
        { uid: coordUid, email: 'wrong@clinic.org', displayName: 'Wrong User' },
        invite.code,
        db,
      ),
    ).rejects.toMatchObject({ status: 403 });

    const joined = await joinOrganizationByInvite(
      { uid: mgrUid, email: `${mgrUid}@clinic.org`, displayName: 'Ward Manager' },
      invite.code,
      db,
    );
    expect(joined.tenantId).toBe(tenantId);
    expect(joined.role).toBe('manager');

    // Reusing single-use invite must fail
    await expect(
      joinOrganizationByInvite(
        { uid: mgrUid, email: `${mgrUid}@clinic.org`, displayName: 'Ward Manager' },
        invite.code,
        db,
      ),
    ).rejects.toMatchObject({ status: 409 });

    const mgrActor = {
      uid: mgrUid,
      tenantId,
      role: 'manager' as const,
      facilityIds: [branch.id],
      displayName: 'Ward Manager',
      email: `${mgrUid}@clinic.org`,
    };

    // Scoped manager can log consumption at their assigned branch, rejected at fac-hub
    await logDailyConsumption(
      mgrActor,
      { facilityId: branch.id, medicineId: medicine.id, date: '2026-12-10', units: 42 },
      db,
    );
    await expect(
      logDailyConsumption(
        mgrActor,
        { facilityId: 'fac-hub', medicineId: medicine.id, date: '2026-12-10', units: 10 },
        db,
      ),
    ).rejects.toMatchObject({ status: 403 });

    // Cannot demote the only coordinator
    await expect(updateMemberAccess(coordActor, coordUid, 'viewer', [], db)).rejects.toMatchObject({
      status: 409,
    });

    const team = await listTeamAndInvites(coordActor, db);
    expect(team.members).toHaveLength(2);
    expect(team.invites).toHaveLength(1);

    // Expiring excess batch at fac-hub + critical cover at branch trigger cron daily alerts
    const expDate = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    await db.insert(schema.batches).values([
      {
        id: 'batch-stk-' + randomUUID().slice(0, 8),
        tenantId,
        facilityId: branch.id,
        medicineId: medicine.id,
        lot: 'LOT-STK',
        expiryDate: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
        onHand: 100,
        reserved: 0,
        unitCost: 200,
        status: 'usable',
      },
      {
        id: 'batch-exp-' + randomUUID().slice(0, 8),
        tenantId,
        facilityId: 'fac-hub',
        medicineId: medicine.id,
        lot: 'LOT-SOON',
        expiryDate: expDate,
        onHand: 500,
        reserved: 0,
        unitCost: 200,
        status: 'usable',
      },
    ]);

    const cron = await runMaintenanceCron(db);
    expect(cron.tenantsChecked).toBeGreaterThanOrEqual(1);
    const reloaded = await loadNetwork(tenantId, db);
    expect(reloaded.consumption.some((c) => c.facilityId === branch.id && c.units === 42)).toBe(true);
    expect(reloaded.notifications.some((x) => x.title.includes('Near-expiry'))).toBe(true);
    expect(reloaded.notifications.some((x) => x.title.includes('Critical stockout'))).toBe(true);
    expect(reloaded.facilities.some((f) => f.id === branch.id)).toBe(true);
  }, 60000);
});

void eq;
void resolveActor;
