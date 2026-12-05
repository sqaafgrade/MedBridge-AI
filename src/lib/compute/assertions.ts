// ============================================================
// src/lib/compute/assertions.ts
// Pure finite-number and range assertion helpers for compute engines
// ============================================================

import { RiskLevel } from '@/types';

export function assertNonNegativeFinite(value: number, fieldName: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative finite number.`);
  }
}

export function assertPositiveFinite(value: number, fieldName: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${fieldName} must be a positive finite number.`);
  }
}

export function roundTo(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function classifyDaysRisk(days: number, leadTimeDays: number): RiskLevel {
  if (days <= Math.max(4, leadTimeDays * 0.7)) return RiskLevel.Critical;
  if (days <= leadTimeDays + 3) return RiskLevel.Warning;
  if (days <= leadTimeDays + 10) return RiskLevel.Watch;
  return RiskLevel.Healthy;
}
