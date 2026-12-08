import { createSeed } from '../src/db/seed/data';
import { workspacePayload } from '../src/lib/compute/payload';
import { writeFileSync, mkdirSync } from 'node:fs';
const start = performance.now(),
  data = workspacePayload(createSeed(), 'deterministic evaluation fixture');
const risks = data.analytics.baseline.risks,
  evaluated = risks.filter((r) => r.demand.observations >= 8),
  scores = evaluated.map((r) => r.demand.scores.find((s) => s.method === r.demand.method)!);
const report = {
  asOf: data.network.asOf,
  algorithm: 'mb-fefo-1.0.0',
  facilities: data.network.facilities.length,
  skus: data.network.medicines.length,
  historyRecords: data.network.consumption.length,
  evaluatedPairs: evaluated.length,
  meanSelectedMAE: scores.reduce((s, x) => s + (x.mae || 0), 0) / scores.length,
  meanDefinedWAPE:
    scores.filter((s) => s.wape !== null).reduce((s, x) => s + x.wape!, 0) /
    scores.filter((s) => s.wape !== null).length,
  modelCounts: Object.fromEntries(
    ['mean28', 'mean7', 'ewma', 'naive'].map((m) => [
      m,
      scores.filter((s) => s.method === m).length,
    ]),
  ),
  fixtureX: risks.find((r) => r.id === 'fac-a:med-x') && {
    daily: risks.find((r) => r.id === 'fac-a:med-x')!.demand.daily,
    stockoutDate: risks.find((r) => r.id === 'fac-a:med-x')!.stockoutDate,
    shortage: risks.find((r) => r.id === 'fac-a:med-x')!.shortage,
  },
  baseline: {
    stockouts: data.analytics.baseline.stockouts,
    unmetUnits: data.analytics.baseline.unmetUnits,
    expiryUnits: data.analytics.baseline.atRiskUnits,
  },
  impact: data.analytics.impact,
  procurementOnly: {
    cost: data.procurement.totalCost,
    residualUnmet: data.procurement.residualUnmet,
  },
  combined: {
    procurementCost: data.procurementAfterRedistribution.totalCost,
    residualUnmet: data.procurementAfterRedistribution.residualUnmet,
  },
  computationMs: performance.now() - start,
  limitations: [
    'Synthetic historical holdouts used for method selection, not independent external validation.',
    'Uniform forecast demand; no clinical seasonal inference.',
    'Greedy heuristic, no global optimality guarantee.',
    'Synthetic acquisition and transport costs in INR minor units.',
  ],
};
mkdirSync('artifacts', { recursive: true });
writeFileSync('artifacts/evaluation.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
