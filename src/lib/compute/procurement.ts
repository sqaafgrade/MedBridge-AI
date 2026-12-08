import { DEFAULTS, Network, dateAdd, pairId, sum } from '../domain';
import { demandModel, forecastPair, indexConsumption } from './stockout';
import { supplyForPair } from './supply';
export function procurement(
  input: Network,
  budget = DEFAULTS.budget,
  knownDemands?: Map<string, ReturnType<typeof demandModel>>,
  historyIndex = indexConsumption(input.consumption),
) {
  let network = { ...input, receipts: [...input.receipts] },
    remainingBudget = budget;
  const available = new Map(network.offers.map((o) => [o.id, o.availableUnits]));
  const occupied = new Map(
    network.facilities.map((f) => [
      f.id,
      sum(
        network.batches
          .filter(
            (b) => b.facilityId === f.id && b.status === 'usable' && b.expiryDate >= network.asOf,
          )
          .map((b) => b.onHand),
      ) +
        sum(
          network.medicines
            .flatMap((m) => supplyForPair(network, f.id, m.id))
            .filter((r) => r.status === 'confirmed')
            .map((r) => r.quantity),
        ),
    ]),
  );
  const rows = [];
  const risks = network.facilities
    .flatMap((f) =>
      network.medicines.map((m) =>
        forecastPair(
          network,
          f.id,
          m.id,
          DEFAULTS.horizon,
          knownDemands?.get(pairId(f.id, m.id)),
          historyIndex,
        ),
      ),
    )
    .filter((r) => (r.demand.daily || 0) > 0)
    .sort(
      (a, b) =>
        (a.daysRemaining || Infinity) - (b.daysRemaining || Infinity) || a.id.localeCompare(b.id),
    );
  const demandByPair = knownDemands || new Map(risks.map((r) => [r.id, r.demand]));
  for (const r of risks) {
    const incompatibleStorage =
      network.medicines.find((m) => m.id === r.medicineId)?.storageClass === 'cold' &&
      !network.facilities.find((f) => f.id === r.facilityId)?.coldStorage;
    const options = incompatibleStorage
      ? []
      : network.offers
          .filter((o) => o.medicineId === r.medicineId)
          .sort(
            (a, b) =>
              a.leadDays - b.leadDays || a.unitCost - b.unitCost || a.id.localeCompare(b.id),
          );
    let residual = Infinity;
    for (const o of options) {
      if (residual <= 0) break;
      const horizon = o.leadDays + DEFAULTS.reviewDays + DEFAULTS.reserveDays,
        full = forecastPair(network, r.facilityId, r.medicineId, horizon, r.demand, historyIndex),
        arrival = dateAdd(network.asOf, o.leadDays);
      // Safety demand is already included in this horizon: never add it twice.
      const need = sum(full.simulation.days.filter((d) => d.date >= arrival).map((d) => d.unmet));
      if (need <= 0) break;
      const desired = Math.ceil(Math.max(need, o.minOrder) / o.packSize) * o.packSize;
      const capacity =
          network.facilities.find((f) => f.id === r.facilityId)!.storageCapacity -
          (occupied.get(r.facilityId) || 0),
        cap =
          Math.floor(
            Math.min(available.get(o.id) || 0, Math.floor(remainingBudget / o.unitCost), capacity) /
              o.packSize,
          ) * o.packSize;
      const quantity = need > 0 && cap >= o.minOrder ? Math.min(desired, cap) : 0,
        cost = quantity * o.unitCost;
      remainingBudget -= cost;
      available.set(o.id, (available.get(o.id) || 0) - quantity);
      occupied.set(r.facilityId, (occupied.get(r.facilityId) || 0) + quantity);
      const trial = { ...network, receipts: [...network.receipts] };
      if (quantity)
        trial.receipts.push({
          id: `procurement-${o.id}-${r.id}`,
          tenantId: network.tenantId,
          facilityId: r.facilityId,
          medicineId: r.medicineId,
          quantity,
          expectedAt: arrival,
          expiryDate: dateAdd(arrival, 365),
          lot: 'MODELED-ORDER',
          unitCost: o.unitCost,
          status: 'confirmed',
          source: 'purchase',
        });
      const modeled = forecastPair(
        trial,
        r.facilityId,
        r.medicineId,
        DEFAULTS.horizon,
        r.demand,
        historyIndex,
      );
      residual = Math.max(0, need - quantity);
      rows.push({
        id: `${r.id}:${o.id}`,
        facilityId: r.facilityId,
        medicineId: r.medicineId,
        supplierId: o.supplierId,
        offerId: o.id,
        quantity,
        cost,
        unitCost: o.unitCost,
        packSize: o.packSize,
        minOrder: o.minOrder,
        leadDays: o.leadDays,
        arrival: arrival as string | null,
        requiredBy: full.stockoutDate,
        late: !!full.stockoutDate && arrival > full.stockoutDate,
        residualShortage: modeled.shortage || 0,
        netRequirement: need,
        horizon,
        budgetLimited: quantity < desired,
        urgency: full.risk,
        explanation: quantity
          ? 'Pack-rounded usable demand through lead time + review + safety; safety counted once.'
          : 'Budget, supplier or storage limits prevent this order.',
        evidenceIds: [r.id, o.id],
        simulated: true,
      });
      network = trial;
    }
    if (!options.length && (r.shortage || 0) > 0)
      rows.push({
        id: r.id,
        facilityId: r.facilityId,
        medicineId: r.medicineId,
        supplierId: 'Unavailable',
        offerId: '',
        quantity: 0,
        cost: 0,
        unitCost: 0,
        packSize: 0,
        minOrder: 0,
        leadDays: 0,
        arrival: null,
        requiredBy: r.stockoutDate,
        late: true,
        residualShortage: r.shortage || 0,
        netRequirement: r.shortage || 0,
        horizon: DEFAULTS.horizon,
        budgetLimited: true,
        urgency: r.risk,
        explanation: incompatibleStorage
          ? 'Receiving facility lacks required cold storage.'
          : 'No supplier offer; escalate to coordinator.',
        evidenceIds: [r.id],
        simulated: true,
      });
  }
  return {
    orders: rows,
    totalCost: budget - remainingBudget,
    budget,
    remainingBudget,
    projectedNetwork: network,
    residualUnmet: sum(
      network.facilities.flatMap((f) =>
        network.medicines.map(
          (m) =>
            forecastPair(
              network,
              f.id,
              m.id,
              DEFAULTS.horizon,
              demandByPair.get(pairId(f.id, m.id)),
              historyIndex,
            ).shortage || 0,
        ),
      ),
    ),
  };
}
