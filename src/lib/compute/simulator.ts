import { Batch, Receipt, dateAdd } from '../domain';
export interface DailyInventory {
  date: string;
  demand: number;
  consumed: number;
  unmet: number;
  remaining: number;
  expired: number;
  inbound: number;
}
export interface SimulationResult {
  days: DailyInventory[];
  batches: Batch[];
  waste: Record<string, number>;
  consumedByBatch: Record<string, number>;
  totalUnmet: number;
  shortageDays: number;
  stockoutDate: string | null;
  endingStock: number;
}
const calendarCache = new Map<string, string[]>();
export function simulateInventory(input: {
  batches: Batch[];
  receipts?: Receipt[];
  asOf: string;
  horizon: number;
  dailyDemand: number;
  subtractReserved?: boolean;
}): SimulationResult {
  const { asOf, horizon } = input;
  const calendarKey = asOf + ':' + horizon;
  let calendar = calendarCache.get(calendarKey);
  if (!calendar) {
    calendar = Array.from({ length: horizon }, (_, i) => dateAdd(asOf, i));
    if (calendarCache.size > 100) calendarCache.clear();
    calendarCache.set(calendarKey, calendar);
  }
  const batches = input.batches.map((b) => ({
    ...b,
    onHand:
      b.status === 'usable' ? Math.max(0, b.onHand - (input.subtractReserved ? b.reserved : 0)) : 0,
  }));
  const waste: Record<string, number> = {},
    consumedByBatch: Record<string, number> = {};
  const days: DailyInventory[] = [];
  const demand = Math.max(0, input.dailyDemand);
  const byExpiry = (a: Batch, b: Batch) =>
    a.expiryDate.localeCompare(b.expiryDate) || a.id.localeCompare(b.id);
  batches.sort(byExpiry);
  for (let day = 0; day < horizon; day++) {
    const date = calendar[day];
    let inbound = 0,
      expired = 0;
    for (const r of input.receipts || [])
      if (r.status === 'confirmed' && r.expectedAt.slice(0, 10) === date) {
        batches.push({
          id: `receipt-${r.id}`,
          tenantId: r.tenantId,
          facilityId: r.facilityId,
          medicineId: r.medicineId,
          lot: r.lot,
          expiryDate: r.expiryDate,
          onHand: r.quantity,
          reserved: 0,
          unitCost: r.unitCost,
          status: 'usable',
        });
        inbound += r.quantity;
      }
    for (const b of batches)
      if (b.expiryDate < date && b.onHand > 0) {
        waste[b.id] = (waste[b.id] || 0) + b.onHand;
        expired += b.onHand;
        b.onHand = 0;
      }
    let need = Math.round((day + 1) * demand) - Math.round(day * demand);
    const dayDemand = need;
    if (inbound > 0) batches.sort(byExpiry);
    let remaining = 0;
    for (const b of batches) {
      if (b.expiryDate >= date && b.status === 'usable') {
        if (need > 0) {
          const take = Math.min(b.onHand, need);
          b.onHand -= take;
          need -= take;
          consumedByBatch[b.id] = (consumedByBatch[b.id] || 0) + take;
        }
      }
      remaining += b.onHand;
    }
    days.push({
      date,
      demand: dayDemand,
      consumed: dayDemand - need,
      unmet: need,
      remaining,
      expired,
      inbound,
    });
  }
  // Batches expiring on the final day are usable that day; remaining units become waste next day.
  const last = calendar[horizon - 1];
  let endingStock = 0;
  for (const b of batches) {
    if (b.expiryDate === last) waste[b.id] = (waste[b.id] || 0) + b.onHand;
    else if (b.expiryDate > last) endingStock += b.onHand;
  }
  let totalUnmet = 0,
    shortageDays = 0;
  let stockoutDate: string | null = null;
  for (const d of days) {
    if (d.unmet > 0) {
      totalUnmet += d.unmet;
      shortageDays++;
      if (!stockoutDate) stockoutDate = d.date;
    }
  }
  return {
    days,
    batches,
    waste,
    consumedByBatch,
    totalUnmet,
    shortageDays,
    stockoutDate,
    endingStock,
  };
}
