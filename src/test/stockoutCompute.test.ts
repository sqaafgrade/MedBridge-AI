// ============================================================
// src/test/stockoutCompute.test.ts
// Tier 1a: Pure predictive stockout & consumption engine tests
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  classifyDaysRisk,
  computeAverageConsumption,
  computeDaysUntilStockout,
  computeWeightedConsumption,
  predictAllStockouts,
  predictStockout,
} from '@/lib/supplyCompute';
import { BENCHMARK_INVENTORY, BENCHMARK_MEDICINES } from '@/lib/constants';
import { RiskLevel } from '@/types';

describe('stockoutEngine pure compute', () => {
  it('computes exact 4-day stockout for Facility A Medicine X from problem statement', () => {
    const rec = BENCHMARK_INVENTORY.find((r) => r.facilityId === 'FAC-A' && r.medicineId === 'MED-X')!;
    const med = BENCHMARK_MEDICINES.find((m) => m.id === 'MED-X')!;
    const prediction = predictStockout(rec, med);
    expect(prediction.daysUntilStockout).toBe(4);
    expect(prediction.riskLevel).toBe(RiskLevel.Critical);
    expect(prediction.isAtRisk).toBe(true);
  });

  it('computes average and EMA weighted consumption', () => {
    expect(computeAverageConsumption([2, 4, 6])).toBe(4);
    expect(computeWeightedConsumption([2, 2, 6], 0.5)).toBe(4);
  });

  it('handles zero stock and zero daily consumption safely', () => {
    expect(computeDaysUntilStockout(0, 5)).toBe(0);
    expect(computeDaysUntilStockout(50, 0)).toBe(999);
  });

  it('classifies risk levels across lead-time thresholds', () => {
    expect(classifyDaysRisk(3, 6)).toBe(RiskLevel.Critical);
    expect(classifyDaysRisk(8, 6)).toBe(RiskLevel.Warning);
    expect(classifyDaysRisk(14, 6)).toBe(RiskLevel.Watch);
    expect(classifyDaysRisk(30, 6)).toBe(RiskLevel.Healthy);
  });

  it('throws RangeError on empty history or negative/invalid values', () => {
    expect(() => computeAverageConsumption([])).toThrow(RangeError);
    expect(() => computeWeightedConsumption([], 0.35)).toThrow(RangeError);
    expect(() => computeWeightedConsumption([1, 2], 1.5)).toThrow(RangeError);
    expect(() => computeDaysUntilStockout(-5, 2)).toThrow(RangeError);
    expect(() => computeDaysUntilStockout(10, -1)).toThrow(RangeError);
    expect(() => computeAverageConsumption([Number.NaN])).toThrow(RangeError);
  });

  it('sorts predictAllStockouts from lowest to highest days remaining', () => {
    const all = predictAllStockouts(BENCHMARK_INVENTORY, BENCHMARK_MEDICINES);
    expect(all.length).toBe(BENCHMARK_INVENTORY.length);
    for (let i = 1; i < all.length; i += 1) {
      expect(all[i].daysUntilStockout).toBeGreaterThanOrEqual(all[i - 1].daysUntilStockout);
    }
  });
});
