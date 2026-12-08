import { Actor, Network } from '../domain';
import { forbidden } from '../services/errors';
import { committedReceipts } from '../compute/supply';
export function authorize(
  actor: Actor,
  n: Pick<Network, 'tenantId'>,
  action: 'read' | 'propose' | 'manage' | 'approve' | 'dispatch' | 'receive',
  facilityId?: string,
) {
  if (actor.tenantId !== n.tenantId) throw forbidden();
  if (action === 'read') return;
  if (actor.role === 'viewer') throw forbidden();
  if (action === 'propose' && actor.role !== 'coordinator') throw forbidden();
  if (facilityId && actor.role !== 'coordinator' && !actor.facilityIds.includes(facilityId))
    throw forbidden();
}
export function scopeNetwork(n: Network, a: Actor): Network {
  if (n.tenantId !== a.tenantId) throw forbidden();
  if (a.role === 'coordinator') return n;
  const ids = new Set(a.facilityIds);
  const receipts = [
    ...n.receipts.filter((r) => ids.has(r.facilityId)),
    ...n.facilities
      .filter((f) => ids.has(f.id))
      .flatMap((f) => n.medicines.flatMap((m) => committedReceipts(n, f.id, m.id))),
  ];
  return {
    ...n,
    facilities: n.facilities.filter((f) => ids.has(f.id)),
    batches: n.batches.filter((b) => ids.has(b.facilityId)),
    consumption: n.consumption.filter((c) => ids.has(c.facilityId)),
    receipts: [...new Map(receipts.map((r) => [r.id, r])).values()],
    routes: n.routes.filter((r) => ids.has(r.fromFacility) || ids.has(r.toFacility)),
    proposals: n.proposals.filter((p) => ids.has(p.donor) || ids.has(p.receiver)),
    audit: n.audit.filter(
      (e) => typeof e.metadata.facilityId === 'string' && ids.has(e.metadata.facilityId),
    ),
    notifications: n.notifications.filter((x) => x.facilityId !== null && ids.has(x.facilityId)),
  };
}
