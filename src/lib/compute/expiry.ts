import { DEFAULTS, Network, dateAdd, dayDiff, sum } from '../domain';
import { Forecast, forecasts } from './stockout';
export function expiryIntelligence(network: Network, risks: Forecast[] = forecasts(network)) {
  const end = dateAdd(network.asOf, DEFAULTS.horizon - 1);
  return network.batches.map((b) => {
    const forecast = risks.find(
      (r) => r.facilityId === b.facilityId && r.medicineId === b.medicineId,
    )!;
    const expired = b.expiryDate < network.asOf,
      quarantined = b.status === 'quarantined',
      outsideHorizon = b.expiryDate > end;
    const potentialWaste = expired
      ? b.onHand
      : quarantined
        ? 0
        : outsideHorizon
          ? 0
          : forecast?.simulation.waste[b.id] || 0;
    return {
      ...b,
      daysToExpiry: dayDiff(b.expiryDate, network.asOf),
      expired,
      quarantined,
      outsideHorizon,
      expectedConsumption: forecast?.simulation.consumedByBatch[b.id] || 0,
      potentialWaste,
      potentialValue: potentialWaste * b.unitCost,
      uncertain: forecast?.demand.daily === null,
      urgency: expired
        ? 'expired'
        : quarantined
          ? 'quarantined'
          : potentialWaste > 0 && dayDiff(b.expiryDate, network.asOf) <= 7
            ? 'urgent'
            : potentialWaste > 0
              ? 'review'
              : 'routine',
      action: expired
        ? 'Quarantine and reconcile expired inventory'
        : quarantined
          ? 'Review quarantine disposition'
          : potentialWaste > 0
            ? 'Review FEFO consumption and feasible redistribution'
            : outsideHorizon
              ? 'Outside forecast horizon; reassess later'
              : 'Continue FEFO monitoring',
    };
  });
}
export function expiryTotals(rows: ReturnType<typeof expiryIntelligence>) {
  return {
    atRiskUnits: sum(rows.filter((b) => !b.expired).map((b) => b.potentialWaste)),
    atRiskValue: sum(rows.filter((b) => !b.expired).map((b) => b.potentialValue)),
    expiredUnits: sum(rows.filter((b) => b.expired).map((b) => b.onHand)),
  };
}
