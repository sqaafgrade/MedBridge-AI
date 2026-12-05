// ============================================================
// src/hooks/useSupplyAnalytics.ts
// Memoized predictive stockout, expiry, and alert computation hook
// ============================================================

import { useMemo } from 'react';
import {
  analyzeExpiryRisks,
  buildProcurementPlan,
  predictAllStockouts,
} from '@/lib/supplyCompute';
import type {
  ExpiryRiskAssessment,
  InventoryRecord,
  Medicine,
  ProcurementRecommendation,
  StockoutPrediction,
  SupplyAlert,
  TransferProposal,
} from '@/types';
import { RiskLevel } from '@/types';

export function useSupplyAnalytics(
  inventory: InventoryRecord[],
  medicines: Medicine[],
  proposals: TransferProposal[],
): {
  stockoutPredictions: StockoutPrediction[];
  expiryRisks: ExpiryRiskAssessment[];
  procurementPlan: ProcurementRecommendation[];
  alerts: SupplyAlert[];
} {
  const stockoutPredictions = useMemo(
    () => predictAllStockouts(inventory, medicines),
    [inventory, medicines],
  );

  const expiryRisks = useMemo(
    () => analyzeExpiryRisks(inventory, medicines),
    [inventory, medicines],
  );

  const procurementPlan = useMemo(
    () => buildProcurementPlan(stockoutPredictions, medicines, proposals),
    [stockoutPredictions, medicines, proposals],
  );

  const alerts = useMemo<SupplyAlert[]>(() => {
    const items: SupplyAlert[] = [];
    const criticals = stockoutPredictions.filter((p) => p.riskLevel === RiskLevel.Critical);
    if (criticals.length > 0) {
      const top = criticals[0];
      items.push({
        id: `alert-stock-${top.facilityId}-${top.medicineId}`,
        severity: 'critical',
        title: `Critical Stockout Risk: ${top.facilityId} (${top.medicineId})`,
        detail: `${top.daysUntilStockout} days remaining (${top.currentStock} units left). Redistribution recommended.`,
      });
    }
    const wastage = expiryRisks.filter((e) => e.atRiskWastageUnits > 0);
    if (wastage.length > 0) {
      const totalUnits = wastage.reduce((s, e) => s + e.atRiskWastageUnits, 0);
      items.push({
        id: 'alert-expiry-network',
        severity: 'warning',
        title: `Expiry Wastage Alert: ${totalUnits} units at risk`,
        detail: `Across ${wastage.length} batch(es). Use FEFO transfer proposals to recover value.`,
      });
    }
    return items;
  }, [stockoutPredictions, expiryRisks]);

  return { stockoutPredictions, expiryRisks, procurementPlan, alerts };
}
