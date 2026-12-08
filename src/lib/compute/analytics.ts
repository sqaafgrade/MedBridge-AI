import { Consumption, Network, sum } from '../domain';
import { demandModel, forecasts, indexConsumption } from './stockout';
import { expiryIntelligence, expiryTotals } from './expiry';
import { redistribute } from './redistribution';
import { procurement } from './procurement';
export function metrics(
  n: Network,
  knownDemands?: Map<string, ReturnType<typeof demandModel>>,
  historyIndex?: Map<string, Consumption[]>,
) {
  const risks = forecasts(n, undefined, knownDemands, historyIndex),
    expiry = expiryIntelligence(n, risks);
  return {
    risks,
    expiry,
    ...expiryTotals(expiry),
    critical: risks.filter((r) => r.risk === 'critical').length,
    stockouts: risks.filter((r) => (r.shortage || 0) > 0).length,
    unmetUnits: sum(risks.map((r) => r.shortage || 0)),
    shortageDays: sum(risks.map((r) => r.shortageDays)),
    coverage:
      sum(
        risks
          .filter((r) => r.demand.daily !== null)
          .map((r) => (r.daysRemaining === null ? 30 : Math.max(0, r.daysRemaining - 1))),
      ) / Math.max(1, risks.filter((r) => r.demand.daily !== null).length),
    usableUnits: sum(
      n.batches
        .filter((b) => b.status === 'usable' && b.expiryDate >= n.asOf)
        .map((b) => b.onHand - b.reserved),
    ),
    pending: n.proposals.filter((p) => p.status === 'pending').length,
  };
}
export function analyze(n: Network) {
  const historyIndex = indexConsumption(n.consumption);
  const baseline = metrics(n, undefined, historyIndex),
    knownDemands = new Map(baseline.risks.map((r) => [r.id, r.demand])),
    redistribution = redistribute(n, baseline.risks, historyIndex),
    after = metrics(redistribution.projectedNetwork, knownDemands, historyIndex);
  return {
    baseline,
    redistribution,
    after,
    impact: {
      stockoutsPotentiallyPrevented: baseline.stockouts - after.stockouts,
      unmetUnitsAvoided: baseline.unmetUnits - after.unmetUnits,
      shortageDaysAvoided: baseline.shortageDays - after.shortageDays,
      expiryUnitsPotentiallySaved: baseline.atRiskUnits - after.atRiskUnits,
      expiryValuePotentiallySaved: baseline.atRiskValue - after.atRiskValue,
      coverageImprovement: after.coverage - baseline.coverage,
      transportCost: redistribution.transportCost,
      allocationEfficiency: redistribution.selected.length
        ? sum(redistribution.selected.map((c) => c.avoidedShortage)) /
          sum(redistribution.selected.map((c) => c.quantity))
        : 0,
    },
  };
}
export function comparison(n: Network, budget?: number) {
  const a = analyze(n),
    purchase = procurement(n, budget),
    combined = procurement(a.redistribution.projectedNetwork, budget);
  return {
    noAction: a.baseline,
    procurementOnly: { ...metrics(purchase.projectedNetwork), cost: purchase.totalCost },
    combined: {
      ...metrics(combined.projectedNetwork),
      cost: combined.totalCost + a.redistribution.transportCost,
    },
    reducedProcurementCost: purchase.totalCost - combined.totalCost,
  };
}
