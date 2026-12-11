import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import nextEnv from '@next/env';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { and, eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import * as schema from '@/db/schema';
import { insertSeed, loadNetwork, mutateTransfer, releaseExpired } from '@/lib/db/repository';
import { poolConfig } from '@/lib/db/client';
import { redistribute } from '@/lib/compute/redistribution';
import { fixture, coordinator, manager } from '../fixtures';
import { Network, sum } from '@/lib/domain';
import { TransferCommand } from '@/lib/services/transfers';
nextEnv.loadEnvConfig(process.cwd());
const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)('isolated Supabase PostgreSQL transactions', () => {
  let pool: Pool, db: ReturnType<typeof drizzle<typeof schema>>, n: Network;
  beforeAll(async () => {
    pool = new Pool({
      ...poolConfig(url!),
      max: 2,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 30000,
      statement_timeout: 20000,
    });
    db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: 'src/db/migrations' });
  }, 180000);
  afterAll(async () => {
    await pool?.end();
  });
  beforeEach(async () => {
    n = fixture('sim-verification-' + randomUUID());
    await db.transaction((tx) => insertSeed(n, tx));
  }, 180000);
  function command(id = 'proposal-one'): Extract<TransferCommand, { type: 'create' }> {
    const c = redistribute(n).selected.find(
      (c) => c.donor === 'fac-b' && c.receiver === 'fac-a' && c.medicineId === 'med-x',
    )!;
    if (!c) throw Error('Calibrated fixture requires B → A X allocation');
    return {
      type: 'create',
      id,
      donor: c.donor,
      receiver: c.receiver,
      medicineId: c.medicineId,
      batchId: c.batchId,
      routeId: c.routeId,
      quantity: c.quantity,
      revision: 1,
      evidenceHash: 'verified-fixture',
    };
  }
  const mutate = (a: ReturnType<typeof coordinator>, c: TransferCommand, key = randomUUID()) =>
    mutateTransfer(a, c, key, db);
  async function submit() {
    await mutate(coordinator(n.tenantId), command());
    return (await loadNetwork(n.tenantId, db)).proposals[0];
  }
  it('round-trips normalized data and rejects negative inventory at DB layer', async () => {
    const loaded = await loadNetwork(n.tenantId, db);
    expect(loaded.consumption).toHaveLength(540);
    expect(loaded.batches).toHaveLength(n.batches.length);
    await expect(
      db.update(schema.batches).set({ onHand: -1 }).where(eq(schema.batches.tenantId, n.tenantId)),
    ).rejects.toThrow();
  });
  it('concurrent reservations admit exactly one stale-revision contender', async () => {
    const c = command();
    const results = await Promise.allSettled([
      mutate(coordinator(n.tenantId), c),
      mutate(coordinator(n.tenantId), { ...c, id: 'competing' }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const after = await loadNetwork(n.tenantId, db);
    expect(after.proposals).toHaveLength(1);
    expect(after.batches.every((b) => b.reserved <= b.onHand && b.onHand >= 0)).toBe(true);
  });
  it('same idempotency key returns the saved result and a mismatched replay conflicts', async () => {
    const c = command(),
      key = randomUUID(),
      a = coordinator(n.tenantId);
    const first = await mutate(a, c, key);
    expect(await mutate(a, c, key)).toEqual(first);
    await expect(mutate({ ...a, role: 'viewer' }, c, key)).rejects.toMatchObject({ status: 403 });
    await expect(mutate(a, { ...c, quantity: 1 }, key)).rejects.toMatchObject({ status: 409 });
    expect((await loadNetwork(n.tenantId, db)).proposals).toHaveLength(1);
  });
  it('cancellation releases reservations; stale versions fail', async () => {
    const p = await submit();
    expect((await loadNetwork(n.tenantId, db)).batches.some((b) => b.reserved > 0)).toBe(true);
    await expect(
      mutate(coordinator(n.tenantId), { type: 'cancel', id: p.id, version: 0 }),
    ).rejects.toMatchObject({ status: 409 });
    await mutate(coordinator(n.tenantId), { type: 'cancel', id: p.id, version: p.version });
    expect((await loadNetwork(n.tenantId, db)).batches.every((b) => b.reserved === 0)).toBe(true);
  });
  it('distinct scoped approvals, dispatch and receipt preserve stock plus transit and lot identity', async () => {
    const p = await submit(),
      a = coordinator(n.tenantId),
      donor = manager(p.donor, 'donor-manager', n.tenantId),
      receiver = manager(p.receiver, 'receiver-manager', n.tenantId);
    const total = sum(n.batches.map((b) => b.onHand));
    await mutate(donor, { type: 'approve', id: p.id, version: 1, side: 'donor' });
    await expect(
      mutate(donor, { type: 'approve', id: p.id, version: 2, side: 'receiver' }),
    ).rejects.toMatchObject({ status: 403 });
    await mutate(receiver, { type: 'approve', id: p.id, version: 2, side: 'receiver' });
    const key = randomUUID();
    await mutate(donor, { type: 'dispatch', id: p.id, version: 3 }, key);
    await mutate(donor, { type: 'dispatch', id: p.id, version: 3 }, key);
    let current = await loadNetwork(n.tenantId, db);
    expect(
      sum(current.batches.map((b) => b.onHand)) +
        sum(current.proposals.flatMap((p) => p.transit.map((t) => t.quantity))),
    ).toBe(total);
    expect(current.proposals[0].status).toBe('in_transit');
    await expect(mutate(a, { type: 'cancel', id: p.id, version: 4 })).rejects.toMatchObject({
      status: 409,
    });
    await mutate(receiver, { type: 'receive', id: p.id, version: 4 });
    current = await loadNetwork(n.tenantId, db);
    expect(sum(current.batches.map((b) => b.onHand))).toBe(total);
    expect(current.proposals[0].transit).toHaveLength(0);
    const original = n.batches.find((b) => b.id === p.lines[0].batchId)!;
    expect(
      current.batches.some(
        (b) =>
          b.facilityId === p.receiver &&
          b.lot === original.lot &&
          b.expiryDate === original.expiryDate,
      ),
    ).toBe(true);
    expect(current.audit.some((e) => e.action === 'proposal.receive')).toBe(true);
    await expect(mutate(receiver, { type: 'receive', id: p.id, version: 5 })).rejects.toMatchObject(
      { status: 409 },
    );
  }, 300000);
  it('cross-tenant and viewer writes fail without modifying records', async () => {
    await expect(
      mutate({ ...coordinator(n.tenantId), role: 'viewer' }, command()),
    ).rejects.toMatchObject({ status: 403 });
    const other = { ...coordinator(n.tenantId), tenantId: 'different-tenant' };
    await expect(mutate(other, command())).rejects.toMatchObject({ status: 403 });
    expect((await loadNetwork(n.tenantId, db)).revision).toBe(1);
  });
  it('route changes invalidate approval and roll back the entire command', async () => {
    const p = await submit();
    await db
      .update(schema.routes)
      .set({ available: false })
      .where(and(eq(schema.routes.tenantId, n.tenantId), eq(schema.routes.id, p.routeId)));
    await expect(
      mutate(manager(p.donor, 'donor', n.tenantId), {
        type: 'approve',
        id: p.id,
        version: 1,
        side: 'donor',
      }),
    ).rejects.toMatchObject({ status: 409 });
    const current = await loadNetwork(n.tenantId, db);
    expect(current.proposals[0].version).toBe(1);
    expect(current.proposals[0].approvals).toHaveLength(0);
    expect(current.revision).toBe(2);
  });
  it('expired reservations release stock in an audited transaction', async () => {
    const p = await submit();
    await db
      .update(schema.proposals)
      .set({ reservationExpiresAt: '2000-01-01T00:00:00Z' })
      .where(and(eq(schema.proposals.tenantId, n.tenantId), eq(schema.proposals.id, p.id)));
    await releaseExpired(n.tenantId, db);
    const current = await loadNetwork(n.tenantId, db);
    expect(current.proposals[0].status).toBe('cancelled');
    expect(current.batches.every((b) => b.reserved === 0)).toBe(true);
    expect(current.audit.some((e) => e.action === 'reservation.expired')).toBe(true);
  });
  it('audit events cannot be altered or deleted, even by the test owner', async () => {
    await expect(
      db
        .update(schema.audit)
        .set({ action: 'tampered' })
        .where(eq(schema.audit.tenantId, n.tenantId)),
    ).rejects.toThrow();
    await expect(
      db.delete(schema.audit).where(eq(schema.audit.tenantId, n.tenantId)),
    ).rejects.toThrow();
  });
  it('tenant-aware foreign keys reject cross-tenant batch references', async () => {
    await expect(
      db
        .insert(schema.batches)
        .values({ ...n.batches[0], id: 'wrong-reference', facilityId: 'foreign-facility' }),
    ).rejects.toThrow();
    expect((await db.execute(sql`select 1 as healthy`)).rows[0].healthy).toBe(1);
  });
});
