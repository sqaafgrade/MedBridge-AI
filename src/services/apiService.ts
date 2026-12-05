// ============================================================
// src/services/apiService.ts
// Client HTTP wrapper for server-side AI supply intelligence gateway
// ============================================================

import type { AiDecisionExplanation, ExpiryRiskAssessment, LanguageCode, StockoutPrediction } from '@/types';

export interface SupplyTelemetryItem {
  facilityId: string;
  medicineId: string;
  currentStock: number;
  daysUntilStockout: number;
  atRiskWastageUnits: number;
}

export function buildTelemetrySummary(
  predictions: StockoutPrediction[],
  expiryRisks: ExpiryRiskAssessment[],
): SupplyTelemetryItem[] {
  return predictions.map((p) => {
    const wastage = expiryRisks
      .filter((e) => e.facilityId === p.facilityId && e.medicineId === p.medicineId)
      .reduce((sum, e) => sum + e.atRiskWastageUnits, 0);
    return {
      facilityId: p.facilityId,
      medicineId: p.medicineId,
      currentStock: p.currentStock,
      daysUntilStockout: p.daysUntilStockout,
      atRiskWastageUnits: wastage,
    };
  });
}

export async function fetchAiDecisionBrief(
  language: LanguageCode,
  question: string,
  items: SupplyTelemetryItem[],
): Promise<AiDecisionExplanation> {
  const res = await fetch('/api/supply-insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language, question, items }),
  });
  if (!res.ok) {
    throw new Error(`Insight service failed with status ${res.status}`);
  }
  return (await res.json()) as AiDecisionExplanation;
}
