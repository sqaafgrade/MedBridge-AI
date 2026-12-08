import { DEFAULTS, Network, Receipt, dateAdd } from '../domain';
export function committedReceipts(n: Network, facilityId: string, medicineId: string): Receipt[] {
  if (!n.proposals.length) return [];
  const receipts: Receipt[] = [];
  for (const p of n.proposals.filter(
    (p) =>
      p.receiver === facilityId &&
      p.medicineId === medicineId &&
      ['approved', 'in_transit'].includes(p.status),
  )) {
    const route = n.routes.find((r) => r.id === p.routeId),
      destination = n.facilities.find((f) => f.id === facilityId),
      medicine = n.medicines.find((m) => m.id === medicineId);
    if (
      !route?.available ||
      !destination ||
      (medicine?.storageClass === 'cold' &&
        (!destination.coldStorage || route.storageClass !== 'cold'))
    )
      continue;
    const arrival = dateAdd(n.asOf, Math.max(1, Math.ceil(route.durationHours / 24)));
    const lines =
      p.status === 'in_transit'
        ? p.transit
        : p.lines.flatMap((line) => {
            const b = n.batches.find((b) => b.id === line.batchId),
              authorized = n.receipts.find((r) => r.id === `committed-${p.id}-${line.batchId}`);
            if (b)
              return b.status === 'usable' &&
                b.reserved >= line.quantity &&
                b.onHand >= line.quantity
                ? [
                    {
                      batchId: b.id,
                      lot: b.lot,
                      expiryDate: b.expiryDate,
                      unitCost: b.unitCost,
                      quantity: line.quantity,
                    },
                  ]
                : [];
            return authorized && authorized.quantity === line.quantity
              ? [
                  {
                    batchId: line.batchId,
                    lot: authorized.lot,
                    expiryDate: authorized.expiryDate,
                    unitCost: authorized.unitCost,
                    quantity: line.quantity,
                  },
                ]
              : [];
          });
    for (const line of lines)
      if (line.expiryDate >= dateAdd(arrival, DEFAULTS.minimumShelfDays))
        receipts.push({
          id: `committed-${p.id}-${line.batchId}`,
          tenantId: n.tenantId,
          facilityId,
          medicineId,
          quantity: line.quantity,
          expectedAt: arrival,
          expiryDate: line.expiryDate,
          lot: line.lot,
          unitCost: line.unitCost,
          status: 'confirmed',
          source: 'transfer',
        });
  }
  return receipts;
}
export function supplyForPair(n: Network, facilityId: string, medicineId: string): Receipt[] {
  const direct = n.receipts.filter(
    (r) =>
      r.facilityId === facilityId && r.medicineId === medicineId && !r.id.startsWith('committed-'),
  );
  if (!n.proposals.length) return direct;
  const committed = committedReceipts(n, facilityId, medicineId);
  if (!committed.length) return direct;
  return [...new Map([...direct, ...committed].map((r) => [r.id, r])).values()];
}
