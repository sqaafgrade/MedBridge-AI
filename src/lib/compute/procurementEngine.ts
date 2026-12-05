// ============================================================
// src/lib/compute/procurementEngine.ts
// Pure replenishment planning, reorder point (ROP), and EOQ calculator
// ============================================================

import {
  ProposalStatus,
  RiskLevel,
  type Medicine,
  type ProcurementRecommendation,
  type StockoutPrediction,
  type TransferProposal,
} from '@/types';
import { assertPositiveFinite } from './assertions';

export function computeReorderPoint(dailyRate: number, leadTimeDays: number, safetyDays = 5): number {
  assertPositiveFinite(leadTimeDays, 'leadTimeDays');
  return Math.ceil(dailyRate * (leadTimeDays + safetyDays));
}

export function computeRecommendedOrderQty(
  dailyRate: number,
  leadTimeDays: number,
  projectedStock: number,
  horizonDays = 21,
): number {
  const targetStock = Math.ceil(dailyRate * (leadTimeDays + horizonDays));
  return Math.max(0, targetStock - Math.max(0, projectedStock));
}

function computeNetPostTransferStock(
  pred: StockoutPrediction,
  proposals: TransferProposal[],
): number {
  const active = proposals.filter((p) => p.medicineId === pred.medicineId && p.status !== ProposalStatus.Declined);
  const inbound = active.filter((p) => p.targetFacilityId === pred.facilityId).reduce((s, p) => s + p.transferUnits, 0);
  const outbound = active.filter((p) => p.sourceFacilityId === pred.facilityId).reduce((s, p) => s + p.transferUnits, 0);
  return Math.max(0, pred.currentStock + inbound - outbound);
}

function buildSingleRecommendation(
  pred: StockoutPrediction,
  med: Medicine,
  proposals: TransferProposal[],
): ProcurementRecommendation | null {
  const postTransferStock = computeNetPostTransferStock(pred, proposals);
  const reorderPointUnits = computeReorderPoint(pred.weightedDailyConsumption, med.leadTimeDays);
  if (postTransferStock > reorderPointUnits) return null;
  const orderUnits = computeRecommendedOrderQty(pred.weightedDailyConsumption, med.leadTimeDays, postTransferStock);
  const postDays = pred.weightedDailyConsumption > 0 ? postTransferStock / pred.weightedDailyConsumption : 999;
  const orderByDays = Math.max(0, Math.floor(postDays - med.leadTimeDays));
  return {
    facilityId: pred.facilityId,
    medicineId: med.id,
    currentStock: pred.currentStock,
    projectedPostTransferStock: postTransferStock,
    reorderPointUnits,
    recommendedOrderUnits: orderUnits,
    leadTimeDays: med.leadTimeDays,
    orderByDays,
    estimatedOrderCostUsd: Math.round(orderUnits * med.unitCostUsd),
    urgency: orderByDays <= 2 ? RiskLevel.Critical : RiskLevel.Warning,
    reason: `Post-transfer stock (${postTransferStock} ${med.unitLabel}) falls below ROP (${reorderPointUnits}) with ${med.leadTimeDays}d lead time.`,
  };
}

export function buildProcurementPlan(
  predictions: StockoutPrediction[],
  medicines: Medicine[],
  proposals: TransferProposal[],
): ProcurementRecommendation[] {
  const medMap = new Map(medicines.map((m) => [m.id, m]));
  const recs: ProcurementRecommendation[] = [];
  for (const pred of predictions) {
    const med = medMap.get(pred.medicineId);
    if (!med) continue;
    const rec = buildSingleRecommendation(pred, med, proposals);
    if (rec) recs.push(rec);
  }
  return recs.sort((a, b) => a.orderByDays - b.orderByDays);
}
