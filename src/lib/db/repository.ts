import { and, eq, sql } from 'drizzle-orm';
import * as s from '@/db/schema';
import { DB, getDb } from './client';
import { Actor, Network } from '../domain';
import { AppError, conflict, forbidden } from '../services/errors';
import {
  TransferCommand,
  expireReservations,
  transferCommand,
  authorizeTransferReplay,
} from '../services/transfers';
import { createHash } from 'node:crypto';
export type Executor = Pick<DB, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;
export const hash = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex');
export async function loadNetwork(tenantId: string, db: Executor = getDb()): Promise<Network> {
  // One statement gives a consistent snapshot without connection fan-out or mixed revisions.
  const names = [
    'facility',
    'medicine',
    'batch',
    'consumption',
    'supplier',
    'supplier_offer',
    'route',
    'receipt',
    'proposal',
    'proposal_line',
    'approval',
    'transit',
    'audit_event',
    'notification',
  ] as const;
  const arrays = names.map(
    (name) =>
      sql`(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from ${sql.identifier(name)} r where r.tenant_id=${tenantId})`,
  );
  const result = await db.execute(
    sql`select jsonb_build_object('tenant',(select to_jsonb(t) from tenant t where t.id=${tenantId}),'tables',jsonb_build_array(${sql.join(arrays, sql`, `)})) as snapshot`,
  );
  function camel(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(camel);
    if (value && typeof value === 'object')
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [
          k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()),
          camel(v),
        ]),
      );
    return value;
  }
  const raw = camel(result.rows[0]?.snapshot) as {
    tenant: typeof s.tenants.$inferSelect | null;
    tables: unknown[];
  };
  const tenant = raw.tenant;
  if (!tenant) throw new AppError('NOT_FOUND', 'Workspace not found.', 404);
  const [
    facilities,
    medicines,
    batches,
    consumption,
    suppliers,
    offers,
    routes,
    receipts,
    proposals,
    lines,
    approvals,
    transit,
    audit,
    notifications,
  ] = raw.tables as [
    Network['facilities'],
    Network['medicines'],
    Network['batches'],
    Network['consumption'],
    Network['suppliers'],
    Network['offers'],
    Network['routes'],
    Network['receipts'],
    (typeof s.proposals.$inferSelect)[],
    (typeof s.proposalLines.$inferSelect)[],
    (typeof s.approvals.$inferSelect)[],
    (typeof s.transit.$inferSelect)[],
    Network['audit'],
    Network['notifications'],
  ];
  return {
    tenantId,
    name: tenant.name,
    asOf: tenant.asOf,
    revision: tenant.revision,
    simulated: tenant.simulated,
    facilities,
    medicines,
    batches,
    consumption,
    suppliers,
    offers,
    routes,
    receipts,
    proposals: proposals.map((p) => ({
      ...p,
      dispatchedAt: p.dispatchedAt || undefined,
      receivedAt: p.receivedAt || undefined,
      lines: lines
        .filter((l) => l.proposalId === p.id)
        .map((l) => ({ batchId: l.batchId, quantity: l.quantity })),
      approvals: approvals
        .filter((a) => a.proposalId === p.id)
        .map((a) => ({ actor: a.actor, side: a.side, decision: a.decision, at: a.at })),
      transit: transit
        .filter((t) => t.proposalId === p.id)
        .map((t) => ({
          batchId: t.batchId,
          lot: t.lot,
          expiryDate: t.expiryDate,
          quantity: t.quantity,
          unitCost: t.unitCost,
        })),
    })),
    audit: audit.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    notifications,
  };
}
export async function persistChanges(before: Network, after: Network, db: Executor) {
  for (const b of after.batches) {
    const old = before.batches.find((x) => x.id === b.id);
    if (!old) await db.insert(s.batches).values(b);
    else if (JSON.stringify(old) !== JSON.stringify(b))
      await db
        .update(s.batches)
        .set(b)
        .where(and(eq(s.batches.tenantId, after.tenantId), eq(s.batches.id, b.id)));
  }
  for (const p of after.proposals) {
    const old = before.proposals.find((x) => x.id === p.id);
    if (old && JSON.stringify(old) === JSON.stringify(p)) continue;
    const { lines, approvals, transit, ...row } = p;
    await db
      .insert(s.proposals)
      .values(row)
      .onConflictDoUpdate({ target: [s.proposals.tenantId, s.proposals.id], set: row });
    for (const l of lines)
      await db
        .insert(s.proposalLines)
        .values({ tenantId: after.tenantId, proposalId: p.id, ...l })
        .onConflictDoNothing();
    for (const a of approvals)
      await db
        .insert(s.approvals)
        .values({ tenantId: after.tenantId, proposalId: p.id, ...a })
        .onConflictDoNothing();
    await db
      .delete(s.transit)
      .where(and(eq(s.transit.tenantId, after.tenantId), eq(s.transit.proposalId, p.id)));
    if (transit.length)
      await db
        .insert(s.transit)
        .values(transit.map((t) => ({ tenantId: after.tenantId, proposalId: p.id, ...t })));
  }
  for (const event of after.audit)
    if (!before.audit.some((e) => e.id === event.id)) await db.insert(s.audit).values(event);
  await db
    .update(s.tenants)
    .set({ revision: after.revision })
    .where(eq(s.tenants.id, after.tenantId));
}
export async function mutateTransfer(
  actor: Actor,
  command: TransferCommand,
  key: string,
  db: DB = getDb(),
) {
  return db.transaction(async (tx) => {
    const [tenant] = await tx
      .select()
      .from(s.tenants)
      .where(eq(s.tenants.id, actor.tenantId))
      .for('update');
    if (!tenant || tenant.publicDemo) throw forbidden();
    const requestHash = hash(command);
    const [saved] = await tx
      .select()
      .from(s.idempotency)
      .where(
        and(
          eq(s.idempotency.tenantId, actor.tenantId),
          eq(s.idempotency.actor, actor.uid),
          eq(s.idempotency.key, key),
        ),
      );
    if (saved) {
      if (saved.requestHash !== requestHash)
        throw conflict('Idempotency key was used for a different request.');
      authorizeTransferReplay(
        actor,
        command,
        (saved.response as { proposal: Network['proposals'][number] }).proposal,
      );
      return saved.response;
    }
    // Stable batch locking plus a tenant row lock serializes all inventory writers.
    await tx.execute(
      sql`select id from batch where tenant_id=${actor.tenantId} order by id for update`,
    );
    const before = await loadNetwork(actor.tenantId, tx);
    const result = transferCommand(before, actor, command, new Date().toISOString());
    if (command.type === 'create')
      result.proposal.evidenceHash = hash({
        algorithmVersion: 'mb-fefo-1.0.0',
        asOf: before.asOf,
        revision: before.revision,
        tenantId: before.tenantId,
        command,
        batches: before.batches.filter(
          (b) =>
            b.medicineId === command.medicineId &&
            (b.facilityId === command.donor || b.facilityId === command.receiver),
        ),
        history: before.consumption.filter(
          (c) =>
            c.medicineId === command.medicineId &&
            (c.facilityId === command.donor || c.facilityId === command.receiver),
        ),
        route: before.routes.find((r) => r.id === command.routeId),
      });
    await persistChanges(before, result.network, tx);
    const response = { proposal: result.proposal, revision: result.network.revision };
    await tx
      .insert(s.idempotency)
      .values({ tenantId: actor.tenantId, actor: actor.uid, key, requestHash, response });
    return response;
  });
}
export async function releaseExpired(tenantId: string, db: DB = getDb()) {
  return db.transaction(async (tx) => {
    await tx.select().from(s.tenants).where(eq(s.tenants.id, tenantId)).for('update');
    const before = await loadNetwork(tenantId, tx),
      after = structuredClone(before);
    expireReservations(after, new Date().toISOString());
    if (after.revision !== before.revision) await persistChanges(before, after, tx);
  });
}
export async function insertSeed(n: Network, db: Executor) {
  await db.insert(s.tenants).values({
    id: n.tenantId,
    name: n.name,
    asOf: n.asOf,
    simulated: true,
    publicDemo: n.tenantId === 'medbridge-public-demo',
    revision: n.revision,
  });
  await db.insert(s.facilities).values(n.facilities);
  await db.insert(s.medicines).values(n.medicines);
  await db.insert(s.batches).values(n.batches);
  for (let i = 0; i < n.consumption.length; i += 500)
    await db.insert(s.consumption).values(n.consumption.slice(i, i + 500));
  if (n.suppliers.length) await db.insert(s.suppliers).values(n.suppliers);
  if (n.offers.length) await db.insert(s.offers).values(n.offers);
  if (n.routes.length) await db.insert(s.routes).values(n.routes);
  if (n.receipts.length) await db.insert(s.receipts).values(n.receipts);
  if (n.audit.length) await db.insert(s.audit).values(n.audit);
  if (n.notifications.length) await db.insert(s.notifications).values(n.notifications);
}
