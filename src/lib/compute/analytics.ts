import { Network, sum } from '../domain';
import { forecasts } from './stockout';
import { expiryIntelligence, expiryTotals } from './expiry';
import { redistribute } from './redistribution';
import { procurement } from './procurement';
export function metrics(n: Network) {
  const risks = forecasts(n),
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
  const baseline = metrics(n),
    redistribution = redistribute(n, baseline.risks),
    after = metrics(redistribution.projectedNetwork);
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
