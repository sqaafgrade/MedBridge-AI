import { z } from 'zod';
import { DEFAULTS, Network, dateAdd } from '../domain';
import { analyze } from './analytics';
import { procurement } from './procurement';
export const scenarioSchema = z
  .object({
    demandMultiplier: z.number().min(0).max(5).default(1),
    outbreakMultiplier: z.number().min(1).max(3).default(1),
    supplierDelayDays: z.number().int().min(0).max(60).default(0),
    transportDelayHours: z.number().min(0).max(240).default(0),
    blockedRoutes: z.array(z.string().max(100)).max(30).default([]),
    closedFacilities: z.array(z.string().max(100)).max(6).default([]),
    budgetPercent: z.number().min(0).max(100).default(100),
    inventoryLossPercent: z.number().min(0).max(100).default(0),
  })
  .strict();
export type Scenario = z.infer<typeof scenarioSchema>;
export function whatIf(network: Network, input: unknown) {
  const config = scenarioSchema.parse(input),
    n = structuredClone(network);
  n.consumption = n.consumption.map((c) => ({
    ...c,
    units: c.units === null ? null : c.units * config.demandMultiplier * config.outbreakMultiplier,
  }));
  n.batches = n.batches.map((b) => ({
    ...b,
    onHand: Math.floor(b.onHand * (1 - config.inventoryLossPercent / 100)),
    reserved: Math.min(b.reserved, Math.floor(b.onHand * (1 - config.inventoryLossPercent / 100))),
    status: config.closedFacilities.includes(b.facilityId) ? 'quarantined' : b.status,
  }));
  n.routes = n.routes.map((r) => ({
    ...r,
    available:
      r.available &&
      !config.blockedRoutes.includes(r.id) &&
      !config.closedFacilities.includes(r.fromFacility) &&
      !config.closedFacilities.includes(r.toFacility),
    durationHours: r.durationHours + config.transportDelayHours,
  }));
  n.receipts = n.receipts.map((r) => ({
    ...r,
    expectedAt:
      r.source === 'purchase' ? dateAdd(r.expectedAt, config.supplierDelayDays) : r.expectedAt,
  }));
  n.offers = n.offers.map((o) => ({ ...o, leadDays: o.leadDays + config.supplierDelayDays }));
  const baseline = analyze(network),
    scenario = analyze(n),
    baselineProcurement = procurement(network),
    scenarioProcurement = procurement(
      n,
      Math.floor((DEFAULTS.budget * config.budgetPercent) / 100),
    );
  return {
    config,
    asOf: network.asOf,
    dataRevision: network.revision,
    baseline: {
      ...baseline.baseline,
      procurementCost: baselineProcurement.totalCost,
      opportunities: baseline.redistribution.selected.length,
    },
    scenario: {
      ...scenario.baseline,
      procurementCost: scenarioProcurement.totalCost,
      opportunities: scenario.redistribution.selected.length,
    },
    delta: {
      unmetUnits: scenario.baseline.unmetUnits - baseline.baseline.unmetUnits,
      stockouts: scenario.baseline.stockouts - baseline.baseline.stockouts,
      expiryValue: scenario.baseline.atRiskValue - baseline.baseline.atRiskValue,
      coverage: scenario.baseline.coverage - baseline.baseline.coverage,
      procurementCost: scenarioProcurement.totalCost - baselineProcurement.totalCost,
    },
    assumptions: [
      'Demand multipliers applied uniformly to observed history; not a validated outbreak forecast.',
      'Closed facilities retain demand but quarantine stock and disable routes.',
      'Simulated costs and travel times; operational records unchanged.',
    ],
  };
}
