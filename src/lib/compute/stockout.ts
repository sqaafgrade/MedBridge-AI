import {
  ALGORITHM_VERSION,
  Consumption,
  DEFAULTS,
  Network,
  dateAdd,
  dayDiff,
  pairId,
  sum,
} from '../domain';
import { simulateInventory } from './simulator';
import { supplyForPair } from './supply';
export type Method = 'ewma' | 'mean7' | 'mean28' | 'naive';
export function ewma(values: number[], alpha = 0.35): number {
  return values.length
    ? values.slice(1).reduce((acc, x) => alpha * x + (1 - alpha) * acc, values[0])
    : 0;
}
function predict(values: number[], method: Method) {
  const v = method === 'mean7' ? values.slice(-7) : values.slice(-28);
  return method === 'ewma'
    ? ewma(values)
    : method === 'naive'
      ? values.at(-1) || 0
      : sum(v) / Math.max(1, v.length);
}
export function demandModel(history: Consumption[], asOf: string) {
  const rows = history
    .filter((c) => c.date < asOf && c.date >= dateAdd(asOf, -90))
    .sort((a, b) => a.date.localeCompare(b.date));
  const valid = rows.filter(
    (c) =>
      c.qualityFlag === 'valid' && c.units !== null && Number.isFinite(c.units) && c.units >= 0,
  );
  const values = valid.map((c) => c.units!);
  const methods: Method[] = ['mean28', 'ewma', 'mean7', 'naive'];
  const at = (rows: Consumption[], method: Method, date: string) => {
    const window = method === 'mean7' ? 7 : 28;
    const observations = (
      method === 'mean7' || method === 'mean28'
        ? rows.filter((c) => c.date >= dateAdd(date, -window))
        : rows
    ).map((c) => c.units!);
    return predict(observations, method);
  };
  const scores = methods.map((method) => {
    const errors: number[] = [],
      actuals: number[] = [];
    for (let i = Math.max(7, values.length - 14); i < values.length; i++) {
      errors.push(Math.abs(at(valid.slice(0, i), method, valid[i].date) - values[i]));
      actuals.push(values[i]);
    }
    return {
      method,
      mae: errors.length ? sum(errors) / errors.length : null,
      wape: sum(actuals) > 0 ? sum(errors) / sum(actuals) : null,
      holdouts: errors.length,
    };
  });
  const selected = [...scores].sort((a, b) => (a.mae ?? Infinity) - (b.mae ?? Infinity))[0];
  const daily = values.length ? at(valid, selected.method, asOf) : null;
  const residuals: number[] = [];
  for (let i = 7; i < values.length; i++)
    residuals.push(values[i] - at(valid.slice(0, i), selected.method, valid[i].date));
  residuals.sort((a, b) => a - b);
  const quantile = (q: number) => residuals[Math.floor((residuals.length - 1) * q)] || 0;
  const recent = valid.filter((c) => c.date >= dateAdd(asOf, -28));
  const missingDays = 28 - recent.length;
  const confidence: 'high' | 'moderate' | 'low' | 'unknown' = !values.length
    ? 'unknown'
    : recent.length >= 25 && !rows.some((c) => c.qualityFlag === 'censored')
      ? 'high'
      : recent.length >= 14
        ? 'moderate'
        : 'low';
  return {
    daily,
    method: selected.method,
    weightedDaily: ewma(values),
    mean7: values.length ? at(valid, 'mean7', asOf) : null,
    mean28: values.length ? at(valid, 'mean28', asOf) : null,
    observations: values.length,
    missingDays: Math.max(0, missingDays),
    censoredDays: rows.filter((c) => c.qualityFlag === 'censored').length,
    confidence,
    scores,
    uncertainty: {
      kind:
        residuals.length >= 28 ? 'empirical daily residual 10–90%' : 'heuristic demand sensitivity',
      low: Math.max(
        0,
        (daily || 0) + (residuals.length >= 28 ? quantile(0.1) : -(daily || 0) * 0.3),
      ),
      high: (daily || 0) + (residuals.length >= 28 ? quantile(0.9) : (daily || 0) * 0.3),
    },
  };
}
/** Indexes consumption records by facility/medicine pair for a single batch computation. */
export function indexConsumption(consumption: Consumption[]) {
  const index = new Map<string, Consumption[]>();
  for (const c of consumption) {
    const key = pairId(c.facilityId, c.medicineId);
    let list = index.get(key);
    if (!list) {
      list = [];
      index.set(key, list);
    }
    list.push(c);
  }
  return index;
}
export function forecastPair(
  network: Network,
  facilityId: string,
  medicineId: string,
  horizon = DEFAULTS.horizon,
  knownDemand?: ReturnType<typeof demandModel>,
  historyIndex?: Map<string, Consumption[]>,
) {
  const history = historyIndex
    ? historyIndex.get(pairId(facilityId, medicineId)) || []
    : network.consumption.filter(
        (c) => c.facilityId === facilityId && c.medicineId === medicineId,
      );
  const demand = knownDemand || demandModel(history, network.asOf);
  const batches = network.batches.filter(
    (b) => b.facilityId === facilityId && b.medicineId === medicineId,
  );
  const receipts = supplyForPair(network, facilityId, medicineId);
  const result = simulateInventory({
    batches,
    receipts,
    asOf: network.asOf,
    horizon,
    dailyDemand: demand.daily || 0,
    subtractReserved: true,
  });
  const offers = network.offers.filter((o) => o.medicineId === medicineId && o.availableUnits > 0);
  const leadDays = offers.length ? Math.min(...offers.map((o) => o.leadDays)) : null;
  const daysRemaining = result.stockoutDate ? dayDiff(result.stockoutDate, network.asOf) + 1 : null;
  const risk =
    demand.daily === null
      ? 'unknown'
      : daysRemaining !== null && leadDays !== null && daysRemaining <= leadDays
        ? 'critical'
        : daysRemaining !== null &&
            (leadDays === null || daysRemaining <= leadDays + DEFAULTS.reserveDays)
          ? 'high'
          : daysRemaining !== null
            ? 'monitor'
            : 'stable';
  const onHand = sum(
    batches
      .filter((b) => b.status === 'usable' && b.expiryDate >= network.asOf)
      .map((b) => b.onHand - b.reserved),
  );
  return {
    id: pairId(facilityId, medicineId),
    facilityId,
    medicineId,
    demand,
    onHand,
    expectedDemand: demand.daily === null ? null : Math.round(demand.daily * horizon),
    safetyStock: demand.daily === null ? null : Math.ceil(demand.daily * DEFAULTS.reserveDays),
    leadDays,
    stockoutDate: demand.daily === null ? null : result.stockoutDate,
    daysRemaining,
    shortage: demand.daily === null ? null : result.totalUnmet,
    shortageDays: result.shortageDays,
    risk,
    simulation: result,
    evidenceIds: [
      ...batches.map((b) => b.id),
      ...history.map((c) => c.id),
      ...receipts.map((r) => r.id),
    ],
    algorithmVersion: ALGORITHM_VERSION,
    horizon,
    asOf: network.asOf,
  };
}
export type Forecast = ReturnType<typeof forecastPair>;
export function forecasts(
  network: Network,
  horizon = DEFAULTS.horizon,
  knownDemands?: Map<string, ReturnType<typeof demandModel>>,
  historyIndex = indexConsumption(network.consumption),
): Forecast[] {
  return network.facilities.flatMap((f) =>
    network.medicines.map((m) =>
      forecastPair(
        network,
        f.id,
        m.id,
        horizon,
        knownDemands?.get(pairId(f.id, m.id)),
        historyIndex,
      ),
    ),
  );
}
