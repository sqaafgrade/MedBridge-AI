import { createSeed } from '@/db/seed/data';
import { Actor, Network } from '@/lib/domain';
export function fixture(tenantId = 'test-simulation'): Network {
  const n = createSeed(tenantId);
  n.facilities = n.facilities.slice(0, 3);
  n.medicines = n.medicines.slice(0, 3);
  const fs = new Set(n.facilities.map((f) => f.id)),
    ms = new Set(n.medicines.map((m) => m.id));
  n.batches = n.batches.filter((b) => fs.has(b.facilityId) && ms.has(b.medicineId));
  n.consumption = n.consumption.filter((c) => fs.has(c.facilityId) && ms.has(c.medicineId));
  n.offers = n.offers.filter((o) => ms.has(o.medicineId));
  n.routes = n.routes.filter((r) => fs.has(r.fromFacility) && fs.has(r.toFacility));
  n.receipts = [];
  return n;
}
export const coordinator = (tenantId = 'test-simulation'): Actor => ({
  uid: 'coordinator',
  tenantId,
  role: 'coordinator',
  facilityIds: [],
  displayName: 'Coordinator',
  email: 'coordinator@example.invalid',
});
export const manager = (facilityId: string, uid: string, tenantId = 'test-simulation'): Actor => ({
  uid,
  tenantId,
  role: 'manager',
  facilityIds: [facilityId],
  displayName: uid,
  email: uid + '@example.invalid',
});
