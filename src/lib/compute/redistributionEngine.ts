// ============================================================
// src/lib/compute/redistributionEngine.ts
// Constraint-aware surplus-to-shortage matcher & transfer proposals
// ============================================================

import {
  ColdChainTier,
  ProposalStatus,
  type Facility,
  type InventoryRecord,
  type Medicine,
  type StockoutPrediction,
  type TransferProposal,
  type TransportRoute,
} from '@/types';
import { roundTo } from './assertions';
import { computeWeightedConsumption } from './stockoutEngine';

interface DonorCandidate {
  record: InventoryRecord;
  surplusUnits: number;
  dailyRate: number;
  batchId: string;
  batchDaysUntilExpiry: number;
  expiringSurplus: number;
}

function findBestRoute(
  routes: TransportRoute[],
  fromId: string,
  toId: string,
  needsColdChain: boolean,
): TransportRoute | null {
  return (
    routes.find(
      (r) =>
        r.fromFacilityId === fromId &&
        r.toFacilityId === toId &&
        (!needsColdChain || r.supportsColdChain),
    ) ?? null
  );
}

function buildDonorCandidate(record: InventoryRecord, leadTimeDays: number): DonorCandidate | null {
  const dailyRate = computeWeightedConsumption(record.dailyConsumptionHistory);
  const reserveFloor = Math.ceil(dailyRate * (leadTimeDays + 7));
  const surplusUnits = Math.floor(record.currentStock - reserveFloor);
  if (surplusUnits < 4) return null;
  const earliestBatch = [...record.batches].sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry)[0];
  if (!earliestBatch || earliestBatch.daysUntilExpiry < 4) return null;
  const expiringSurplus = Math.max(0, earliestBatch.quantity - Math.floor(dailyRate * earliestBatch.daysUntilExpiry));
  return {
    record,
    surplusUnits,
    dailyRate,
    batchId: earliestBatch.batchId,
    batchDaysUntilExpiry: earliestBatch.daysUntilExpiry,
    expiringSurplus,
  };
}

function scoreFeasibility(
  route: TransportRoute,
  wastageSaved: number,
  targetDaysBefore: number,
  batchExpiryDays: number,
): number {
  const urgencyBonus = Math.max(0, 40 - targetDaysBefore * 3);
  const expiryBonus = Math.min(30, wastageSaved * 1.2);
  const shelfLifeBonus = batchExpiryDays > 10 ? 15 : 5;
  const transitPenalty = Math.min(15, route.transitHours * 4);
  return Math.min(100, Math.max(10, Math.round(25 + urgencyBonus + expiryBonus + shelfLifeBonus - transitPenalty)));
}

function evaluateDonorProposal(
  donor: DonorCandidate,
  deficit: StockoutPrediction,
  med: Medicine,
  routes: TransportRoute[],
  desiredUnits: number,
): TransferProposal | null {
  const needsCold = med.coldChain === ColdChainTier.Refrigerated;
  const route = findBestRoute(routes, donor.record.facilityId, deficit.facilityId, needsCold);
  if (!route || donor.batchDaysUntilExpiry * 24 <= route.transitHours + 24) return null;
  const transferUnits = Math.min(desiredUnits, donor.surplusUnits, route.maxCapacityUnits);
  if (transferUnits <= 0) return null;
  const wastageSaved = Math.min(transferUnits, donor.expiringSurplus);
  const targetRate = Math.max(0.1, deficit.weightedDailyConsumption);
  const sourceRate = Math.max(0.1, donor.dailyRate);
  const feasibilityScore = scoreFeasibility(route, wastageSaved, deficit.daysUntilStockout, donor.batchDaysUntilExpiry);

  return {
    proposalId: `PROP-${donor.record.facilityId}-${deficit.facilityId}-${med.id}`,
    sourceFacilityId: donor.record.facilityId,
    targetFacilityId: deficit.facilityId,
    medicineId: med.id,
    batchId: donor.batchId,
    transferUnits,
    sourceDaysRemainingBefore: roundTo(donor.record.currentStock / sourceRate, 1),
    sourceDaysRemainingAfter: roundTo((donor.record.currentStock - transferUnits) / sourceRate, 1),
    targetDaysRemainingBefore: deficit.daysUntilStockout,
    targetDaysRemainingAfter: roundTo((deficit.currentStock + transferUnits) / targetRate, 1),
    batchDaysUntilExpiry: donor.batchDaysUntilExpiry,
    transitHours: route.transitHours,
    distanceKm: route.distanceKm,
    transferCostUsd: route.transferCostUsd,
    wastagePreventedUnits: wastageSaved,
    feasibilityScore,
    status: ProposalStatus.Pending,
    rationale: `Covers ${deficit.daysUntilStockout}d shortage risk while saving ${wastageSaved} expiring units from ${donor.batchId}.`,
  };
}

function selectBestProposalForDeficit(
  deficit: StockoutPrediction,
  med: Medicine,
  targetFac: Facility,
  inventory: InventoryRecord[],
  routes: TransportRoute[],
): TransferProposal | null {
  if (med.coldChain === ColdChainTier.Refrigerated && !targetFac.hasColdChain) return null;
  const desiredUnits = Math.ceil(deficit.weightedDailyConsumption * (med.leadTimeDays + 10) - deficit.currentStock);
  if (desiredUnits <= 0) return null;
  const candidates = inventory
    .filter((r) => r.medicineId === med.id && r.facilityId !== deficit.facilityId)
    .map((r) => buildDonorCandidate(r, med.leadTimeDays))
    .filter((d): d is DonorCandidate => d !== null)
    .map((d) => evaluateDonorProposal(d, deficit, med, routes, desiredUnits))
    .filter((p): p is TransferProposal => p !== null);
  return candidates.sort((a, b) => b.feasibilityScore - a.feasibilityScore)[0] ?? null;
}

export function generateTransferProposals(
  facilities: Facility[],
  medicines: Medicine[],
  inventory: InventoryRecord[],
  predictions: StockoutPrediction[],
  routes: TransportRoute[],
): TransferProposal[] {
  const medMap = new Map(medicines.map((m) => [m.id, m]));
  const facMap = new Map(facilities.map((f) => [f.id, f]));
  const proposals: TransferProposal[] = [];

  for (const deficit of predictions) {
    if (!deficit.isAtRisk) continue;
    const med = medMap.get(deficit.medicineId);
    const targetFac = facMap.get(deficit.facilityId);
    if (!med || !targetFac) continue;
    const best = selectBestProposalForDeficit(deficit, med, targetFac, inventory, routes);
    if (best) proposals.push(best);
  }
  return proposals.sort((a, b) => b.feasibilityScore - a.feasibilityScore);
}
