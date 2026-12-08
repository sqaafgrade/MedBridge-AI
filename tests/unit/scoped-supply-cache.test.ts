import { it, expect } from 'vitest';
import { fixture, coordinator, manager } from '../fixtures';
import { redistribute } from '@/lib/compute/redistribution';
import { transferCommand } from '@/lib/services/transfers';
import { forecastPair } from '@/lib/compute/stockout';
import { scopeNetwork } from '@/lib/auth/policy';
import { cachedWorkspace } from '@/lib/services/cached-workspace';
function approved() {
  let n = fixture('sim-scope-evidence');
  const c = redistribute(n).selected.find(
    (c) => c.donor === 'fac-b' && c.receiver === 'fac-a' && c.medicineId === 'med-x',
  )!;
  const now = '2026-12-05T09:00:00.000Z';
  n = transferCommand(
    n,
    coordinator(n.tenantId),
    {
      type: 'create',
      id: 'scoped-proposal',
      donor: c.donor,
      receiver: c.receiver,
      medicineId: c.medicineId,
      batchId: c.batchId,
      routeId: c.routeId,
      quantity: c.quantity,
      revision: 1,
      evidenceHash: 'verified',
    },
    now,
  ).network;
  n = transferCommand(
    n,
    manager('fac-b', 'donor', n.tenantId),
    { type: 'approve', id: 'scoped-proposal', version: 1, side: 'donor' },
    now,
  ).network;
  return transferCommand(
    n,
    manager('fac-a', 'receiver', n.tenantId),
    { type: 'approve', id: 'scoped-proposal', version: 2, side: 'receiver' },
    now,
  ).network;
}
it('receiver scope retains approved incoming evidence without exposing donor inventory', () => {
  const n = approved(),
    scoped = scopeNetwork(n, manager('fac-a', 'receiver', n.tenantId));
  expect(scoped.batches.every((b) => b.facilityId === 'fac-a')).toBe(true);
  expect(scoped.consumption.every((c) => c.facilityId === 'fac-a')).toBe(true);
  expect(scoped.receipts.some((r) => r.source === 'transfer')).toBe(true);
  expect(forecastPair(scoped, 'fac-a', 'med-x').shortage).toBe(
    forecastPair(n, 'fac-a', 'med-x').shortage,
  );
});
it('materialized scoped inbound is counted once and revalidated for route disruption', () => {
  const n = approved(),
    scoped = scopeNetwork(n, {
      ...manager('fac-a', 'receiver', n.tenantId),
      facilityIds: ['fac-a', 'fac-b'],
    });
  expect(forecastPair(scoped, 'fac-a', 'med-x').shortage).toBe(
    forecastPair(n, 'fac-a', 'med-x').shortage,
  );
  const blocked = {
    ...scoped,
    routes: scoped.routes.map((r) => (r.id === 'route-B-A' ? { ...r, available: false } : r)),
  };
  expect(forecastPair(blocked, 'fac-a', 'med-x').shortage).toBe(40);
});
it('analytics cache isolates tenants, facility scope and inventory revisions', () => {
  const a = fixture('sim-cache-a'),
    b = fixture('sim-cache-b');
  b.batches
    .filter((x) => x.facilityId === 'fac-a' && x.medicineId === 'med-x')
    .forEach((x) => (x.onHand = 100));
  const pa = cachedWorkspace(a, 'a'),
    pb = cachedWorkspace(b, 'b');
  expect(pa.analytics.baseline.risks.find((r) => r.id === 'fac-a:med-x')!.shortage).toBe(40);
  expect(pb.analytics.baseline.risks.find((r) => r.id === 'fac-a:med-x')!.shortage).toBe(0);
  const scoped = cachedWorkspace(
    scopeNetwork(a, manager('fac-a', 'manager', a.tenantId)),
    'scoped',
  );
  expect(scoped.analytics.baseline.risks.every((r) => r.facilityId === 'fac-a')).toBe(true);
  const changed = {
    ...a,
    revision: a.revision + 1,
    batches: a.batches.map((x) =>
      x.facilityId === 'fac-a' && x.medicineId === 'med-x' ? { ...x, onHand: 100 } : x,
    ),
  };
  expect(
    cachedWorkspace(changed, 'updated').analytics.baseline.risks.find(
      (r) => r.id === 'fac-a:med-x',
    )!.shortage,
  ).toBe(0);
});
it('cached calculations preserve fresh notification state without an inventory revision', () => {
  const n = fixture('sim-cache-notifications');
  cachedWorkspace(n, 'first');
  const updated = {
    ...n,
    notifications: n.notifications.map((x) => ({ ...x, readBy: ['viewer'] })),
  };
  expect(cachedWorkspace(updated, 'second').network.notifications[0].readBy).toContain('viewer');
});
