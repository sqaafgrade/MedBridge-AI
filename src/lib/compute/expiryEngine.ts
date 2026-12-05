// ============================================================
// src/lib/compute/expiryEngine.ts
// Pure batch-level expiry wastage & FEFO recommendation engine
// ============================================================

import type { ExpiryRiskAssessment, InventoryRecord, Medicine, MedicineBatch } from '@/types';
import { ExpiryAction, RiskLevel } from '@/types';
import { assertNonNegativeFinite, roundTo } from './assertions';
import { computeWeightedConsumption } from './stockoutEngine';

export function determineExpiryAction(
  daysUntilExpiry: number,
  atRiskWastageUnits: number,
): { action: ExpiryAction; risk: RiskLevel } {
  if (daysUntilExpiry <= 7 && atRiskWastageUnits > 0) {
    return { action: ExpiryAction.UrgentQuarantineReview, risk: RiskLevel.Critical };
  }
  if (atRiskWastageUnits > 0 && daysUntilExpiry <= 30) {
    return { action: ExpiryAction.RedistributeSurplus, risk: RiskLevel.Warning };
  }
  if (daysUntilExpiry <= 30) {
    return { action: ExpiryAction.PrioritizeFEFO, risk: RiskLevel.Watch };
  }
  return { action: ExpiryAction.NormalRotation, risk: RiskLevel.Healthy };
}

export function assessBatchExpiry(
  facilityId: string,
  medicine: Medicine,
  batch: MedicineBatch,
  dailyRate: number,
): ExpiryRiskAssessment {
  assertNonNegativeFinite(batch.quantity, 'batch.quantity');
  assertNonNegativeFinite(batch.daysUntilExpiry, 'batch.daysUntilExpiry');
  assertNonNegativeFinite(dailyRate, 'dailyRate');
  const projectedConsumption = roundTo(dailyRate * batch.daysUntilExpiry, 1);
  const atRiskWastageUnits = Math.max(0, Math.floor(batch.quantity - projectedConsumption));
  const estimatedLossUsd = roundTo(atRiskWastageUnits * medicine.unitCostUsd, 2);
  const { action, risk } = determineExpiryAction(batch.daysUntilExpiry, atRiskWastageUnits);

  return {
    facilityId,
    medicineId: medicine.id,
    batchId: batch.batchId,
    batchQuantity: batch.quantity,
    daysUntilExpiry: batch.daysUntilExpiry,
    projectedConsumptionBeforeExpiry: projectedConsumption,
    atRiskWastageUnits,
    estimatedLossUsd,
    recommendedAction: action,
    riskLevel: risk,
  };
}

export function analyzeExpiryRisks(
  inventory: InventoryRecord[],
  medicines: Medicine[],
): ExpiryRiskAssessment[] {
  const medMap = new Map(medicines.map((m) => [m.id, m]));
  const results: ExpiryRiskAssessment[] = [];

  for (const record of inventory) {
    const med = medMap.get(record.medicineId);
    if (!med) continue;
    const rate = computeWeightedConsumption(record.dailyConsumptionHistory);
    const sorted = [...record.batches].sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
    let cumulativeLagDays = 0;
    for (const batch of sorted) {
      const effectiveDays = Math.max(0, batch.daysUntilExpiry - cumulativeLagDays);
      results.push(assessBatchExpiry(record.facilityId, med, { ...batch, daysUntilExpiry: effectiveDays }, rate));
      cumulativeLagDays += rate > 0 ? batch.quantity / rate : 0;
    }
  }
  return results.sort((a, b) => b.atRiskWastageUnits - a.atRiskWastageUnits || a.daysUntilExpiry - b.daysUntilExpiry);
}
