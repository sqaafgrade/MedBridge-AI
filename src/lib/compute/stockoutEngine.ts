// ============================================================
// src/lib/compute/stockoutEngine.ts
// Pure predictive stockout & exponentially weighted consumption engine
// ============================================================

import type { InventoryRecord, Medicine, StockoutPrediction } from '@/types';
import { RiskLevel } from '@/types';
import { assertNonNegativeFinite, assertPositiveFinite, classifyDaysRisk, roundTo } from './assertions';

export function computeAverageConsumption(history: number[]): number {
  if (history.length === 0) {
    throw new RangeError('dailyConsumptionHistory must not be empty.');
  }
  let total = 0;
  for (const val of history) {
    assertNonNegativeFinite(val, 'consumption entry');
    total += val;
  }
  return roundTo(total / history.length, 2);
}

export function computeWeightedConsumption(history: number[], alpha = 0.35): number {
  if (history.length === 0) {
    throw new RangeError('dailyConsumptionHistory must not be empty.');
  }
  assertPositiveFinite(alpha, 'alpha');
  if (alpha > 1) throw new RangeError('alpha must be <= 1.');
  let ema = history[0];
  assertNonNegativeFinite(ema, 'consumption entry');
  for (let i = 1; i < history.length; i += 1) {
    assertNonNegativeFinite(history[i], 'consumption entry');
    ema = alpha * history[i] + (1 - alpha) * ema;
  }
  return roundTo(ema, 2);
}

export function computeDaysUntilStockout(currentStock: number, dailyRate: number): number {
  assertNonNegativeFinite(currentStock, 'currentStock');
  assertNonNegativeFinite(dailyRate, 'dailyRate');
  if (currentStock === 0) return 0;
  if (dailyRate === 0) return 999;
  return roundTo(currentStock / dailyRate, 1);
}

export function predictStockout(
  record: InventoryRecord,
  medicine: Medicine,
): StockoutPrediction {
  assertNonNegativeFinite(record.currentStock, 'currentStock');
  assertPositiveFinite(medicine.leadTimeDays, 'leadTimeDays');
  const avgDailyConsumption = computeAverageConsumption(record.dailyConsumptionHistory);
  const weightedDailyConsumption = computeWeightedConsumption(record.dailyConsumptionHistory);
  const effectiveRate = weightedDailyConsumption > 0 ? weightedDailyConsumption : avgDailyConsumption;
  const daysUntilStockout = computeDaysUntilStockout(record.currentStock, effectiveRate);
  const riskLevel = classifyDaysRisk(daysUntilStockout, medicine.leadTimeDays);
  const safetyBufferDays = Math.ceil(medicine.leadTimeDays * 0.5);

  return {
    facilityId: record.facilityId,
    medicineId: record.medicineId,
    currentStock: record.currentStock,
    avgDailyConsumption,
    weightedDailyConsumption,
    daysUntilStockout,
    riskLevel,
    safetyBufferDays,
    isAtRisk: riskLevel === RiskLevel.Critical || riskLevel === RiskLevel.Warning,
  };
}

export function predictAllStockouts(
  inventory: InventoryRecord[],
  medicines: Medicine[],
): StockoutPrediction[] {
  const medMap = new Map(medicines.map((m) => [m.id, m]));
  const predictions: StockoutPrediction[] = [];
  for (const rec of inventory) {
    const med = medMap.get(rec.medicineId);
    if (med) predictions.push(predictStockout(rec, med));
  }
  return predictions.sort((a, b) => a.daysUntilStockout - b.daysUntilStockout);
}
