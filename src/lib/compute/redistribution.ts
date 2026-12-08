import { DEFAULTS, Network, Route, dateAdd, sum } from '../domain';
import { Forecast, forecastPair, forecasts } from './stockout';
import { simulateInventory } from './simulator';
import { supplyForPair } from './supply';
export interface Candidate {
  id: string;
  donor: string;
  receiver: string;
  medicineId: string;
  batchId: string;
  routeId: string;
  quantity: number;
  arrivalDate: string;
  cost: number;
  distanceKm: number;
  durationHours: number;
  avoidedShortage: number;
  avoidedExpiry: number;
  donorReserveAfter: number;
  requiredReserve: number;
  receiverBefore: number;
  receiverAfter: number;
  reasons: string[];
  evidenceIds: string[];
}
export interface RejectedCandidate {
  donor: string;
  receiver: string;
  medicineId: string;
  batchId: string;
  reason: string;
}
export function applyCandidate(network: Network, c: Candidate): Network {
  const n = {
      ...network,
      batches: network.batches.map((b) =>
        b.id === c.batchId ? { ...b, onHand: b.onHand - c.quantity } : b,
      ),
      receipts: [...network.receipts],
    },
    b = n.batches.find((b) => b.id === c.batchId)!;
  n.receipts.push({
    id: `candidate-${c.id}`,
    tenantId: n.tenantId,
    facilityId: c.receiver,
    medicineId: c.medicineId,
    quantity: c.quantity,
    expectedAt: c.arrivalDate,
    expiryDate: b.expiryDate,
    lot: b.lot,
    unitCost: b.unitCost,
    status: 'confirmed',
    source: 'transfer',
  });
  return n;
}
export function evaluateCandidate(
  n: Network,
  donor: string,
  receiver: string,
  medicineId: string,
  batchId: string,
  route: Route,
  limit = Infinity,
  known?: { donor: Forecast; receiver: Forecast },
): Candidate | string {
  const active = n.proposals.filter((p) =>
    ['pending', 'approved', 'in_transit'].includes(p.status),
  );
  const pending = active.filter(
    (p) => p.status === 'pending' && p.receiver === receiver && p.medicineId === medicineId,
  );
  if (pending.length) {
    n = {
      ...n,
      receipts: [
        ...n.receipts,
        ...pending.flatMap((p) =>
          p.lines.map((l, i) => {
            const batch = n.batches.find((b) => b.id === l.batchId)!,
              r = n.routes.find((r) => r.id === p.routeId)!;
            return {
              id: `planning-${p.id}-${i}`,
              tenantId: n.tenantId,
              facilityId: p.receiver,
              medicineId: p.medicineId,
              quantity: l.quantity,
              expectedAt: dateAdd(n.asOf, Math.max(1, Math.ceil(r.durationHours / 24))),
              expiryDate: batch.expiryDate,
              lot: batch.lot,
              unitCost: batch.unitCost,
              status: 'confirmed' as const,
              source: 'transfer' as const,
            };
          }),
        ),
      ],
    };
    known = undefined;
  }
  const b = n.batches.find((b) => b.id === batchId),
    m = n.medicines.find((m) => m.id === medicineId),
    f = n.facilities.find((f) => f.id === receiver);
  if (!b || !m || !f || donor === receiver || b.facilityId !== donor || b.medicineId !== medicineId)
    return 'Medicine or facility identity mismatch';
  if (b.status !== 'usable' || b.expiryDate < n.asOf) return 'Expired or quarantined batch';
  if (!route.available || route.fromFacility !== donor || route.toFacility !== receiver)
    return 'Route unavailable';
  if (
    m.storageClass === 'cold' &&
    (!f.coldStorage ||
      !n.facilities.find((f) => f.id === donor)?.coldStorage ||
      route.storageClass !== 'cold')
  )
    return 'Cold-chain incompatibility';
  const arrivalDate = dateAdd(n.asOf, Math.max(1, Math.ceil(route.durationHours / 24)));
  if (b.expiryDate < dateAdd(arrivalDate, DEFAULTS.minimumShelfDays))
    return 'Insufficient shelf life at arrival';
  const dr = known?.donor || forecastPair(n, donor, medicineId),
    rr = known?.receiver || forecastPair(n, receiver, medicineId);
  if (
    dr.demand.daily === null ||
    rr.demand.daily === null ||
    dr.demand.confidence === 'low' ||
    rr.demand.confidence === 'low'
  )
    return 'Insufficient demand history for safe allocation';
  if (!rr.stockoutDate || !rr.shortage) return 'No incremental shortage to prevent';
  if (arrivalDate > rr.stockoutDate)
    return 'Arrival after projected stockout; review recovery separately';
  const occupancy =
    sum(
      n.batches
        .filter((x) => x.facilityId === receiver && x.expiryDate >= n.asOf && x.status === 'usable')
        .map((x) => x.onHand),
    ) +
    sum(
      n.medicines
        .flatMap((m) => supplyForPair(n, receiver, m.id))
        .filter((x) => x.status === 'confirmed' && !x.id.startsWith('planning-'))
        .map((x) => x.quantity),
    ) +
    sum(
      active
        .filter((p) => p.receiver === receiver && p.status === 'pending')
        .flatMap((p) => p.lines.map((l) => l.quantity)),
    );
  const reserve = dr.safetyStock || 0;
  const committedRoute = sum(
    active.filter((p) => p.routeId === route.id).flatMap((p) => p.lines.map((l) => l.quantity)),
  );
  let max = Math.floor(
    Math.min(
      b.onHand - b.reserved,
      route.capacity - committedRoute,
      f.storageCapacity - occupancy,
      rr.shortage,
      limit,
    ),
  );
  if (max <= 0) return 'No unreserved stock or route/storage capacity';
  const donorFeasible = (q: number) => {
    const batches = n.batches
      .filter((x) => x.facilityId === donor && x.medicineId === medicineId)
      .map((x) => ({ ...x, onHand: x.onHand - (x.id === b.id ? q : 0) }));
    const sim = simulateInventory({
      batches,
      receipts: supplyForPair(n, donor, medicineId),
      asOf: n.asOf,
      horizon: DEFAULTS.horizon,
      dailyDemand: dr.demand.daily!,
      subtractReserved: true,
    });
    return sim.totalUnmet === 0 && sim.endingStock >= reserve;
  };
  let lo = 0,
    hi = max;
  if (donorFeasible(max)) lo = max;
  else
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (donorFeasible(mid)) lo = mid;
      else hi = mid - 1;
    }
  max = lo;
  if (max <= 0) return 'Donor would breach forecast demand or safety reserve';
  const candidate = (quantity: number): Candidate => ({
    id: `${batchId}:${receiver}:${route.id}`,
    donor,
    receiver,
    medicineId,
    batchId,
    routeId: route.id,
    quantity,
    arrivalDate,
    cost: route.cost,
    distanceKm: route.distanceKm,
    durationHours: route.durationHours,
    avoidedShortage: 0,
    avoidedExpiry: 0,
    donorReserveAfter: 0,
    requiredReserve: reserve,
    receiverBefore: rr.shortage!,
    receiverAfter: rr.shortage!,
    reasons: [],
    evidenceIds: [b.id, route.id, rr.id, dr.id],
  });
  const initial = candidate(max),
    after = forecastPair(
      applyCandidate(n, initial),
      receiver,
      medicineId,
      DEFAULTS.horizon,
      rr.demand,
    );
  const consumed = after.simulation.consumedByBatch[`receipt-candidate-${initial.id}`] || 0;
  const quantity = Math.min(max, consumed, Math.max(0, rr.shortage! - (after.shortage || 0)));
  if (quantity <= 0) return 'Destination cannot use this batch before expiry';
  const final = candidate(quantity),
    finalN = applyCandidate(n, final),
    finalR =
      quantity === max
        ? after
        : forecastPair(finalN, receiver, medicineId, DEFAULTS.horizon, rr.demand),
    finalD = forecastPair(finalN, donor, medicineId, DEFAULTS.horizon, dr.demand);
  final.avoidedShortage = rr.shortage! - (finalR.shortage || 0);
  final.receiverAfter = finalR.shortage || 0;
  final.avoidedExpiry = Math.max(
    0,
    (dr.simulation.waste[b.id] || 0) - (finalD.simulation.waste[b.id] || 0),
  );
  final.donorReserveAfter = finalD.simulation.endingStock;
  final.reasons = [
    'Exact medicine SKU, form, strength and unit',
    'Arrival on or before projected stockout',
    'Donor demand and safety reserve preserved',
    'Destination consumption before expiry verified',
    'Unreserved stock and route/storage capacities verified',
  ];
  return final;
}
export function redistribute(network: Network, initialRisks?: Forecast[]) {
  let working = {
    ...network,
    batches: network.batches.map((b) => ({ ...b })),
    routes: network.routes.map((r) => ({ ...r })),
    receipts: [...network.receipts],
  };
  const selected: Candidate[] = [],
    rejected: RejectedCandidate[] = [];
  const used = new Set<string>();
  let cached = initialRisks || forecasts(working);
  for (let round = 0; round < network.batches.length; round++) {
    const candidates: Candidate[] = [];
    for (const rr of cached.filter((r) => (r.shortage || 0) > 0))
      for (const b of working.batches.filter(
        (b) =>
          b.medicineId === rr.medicineId &&
          b.facilityId !== rr.facilityId &&
          b.onHand > b.reserved &&
          !used.has(b.id),
      )) {
        const route = working.routes.find(
          (r) => r.fromFacility === b.facilityId && r.toFacility === rr.facilityId,
        );
        if (!route) {
          if (round === 0)
            rejected.push({
              donor: b.facilityId,
              receiver: rr.facilityId,
              medicineId: rr.medicineId,
              batchId: b.id,
              reason: 'No configured transport route',
            });
          continue;
        }
        const dr = cached.find((r) => r.id === `${b.facilityId}:${b.medicineId}`)!;
        const result = evaluateCandidate(
          working,
          b.facilityId,
          rr.facilityId,
          rr.medicineId,
          b.id,
          route,
          Infinity,
          { donor: dr, receiver: rr },
        );
        if (typeof result === 'string') {
          if (round === 0)
            rejected.push({
              donor: b.facilityId,
              receiver: rr.facilityId,
              medicineId: rr.medicineId,
              batchId: b.id,
              reason: result,
            });
        } else candidates.push(result);
      }
    candidates.sort(
      (a, b) =>
        b.avoidedShortage - a.avoidedShortage ||
        b.avoidedExpiry - a.avoidedExpiry ||
        a.cost - b.cost ||
        a.id.localeCompare(b.id),
    );
    const best = candidates[0];
    if (!best) break;
    selected.push(best);
    used.add(best.batchId);
    working = applyCandidate(working, best);
    working.routes.find((r) => r.id === best.routeId)!.capacity -= best.quantity;
    cached = cached.map((r) =>
      r.medicineId === best.medicineId &&
      (r.facilityId === best.donor || r.facilityId === best.receiver)
        ? forecastPair(working, r.facilityId, r.medicineId, DEFAULTS.horizon, r.demand)
        : r,
    );
  }
  return {
    selected,
    rejected,
    projectedNetwork: working,
    algorithm: 'Deterministic greedy heuristic; not globally optimal',
    avoidedShortage: sum(selected.map((c) => c.avoidedShortage)),
    avoidedExpiry: sum(selected.map((c) => c.avoidedExpiry)),
    transportCost: sum(selected.map((c) => c.cost)),
  };
}
