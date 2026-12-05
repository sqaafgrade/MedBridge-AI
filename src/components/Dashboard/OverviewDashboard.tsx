// ============================================================
// src/components/Dashboard/OverviewDashboard.tsx
// Stockout radar orchestrating KPIs, simulation editor, and charts
// ============================================================

import { memo } from 'react';
import {
  RiskLevel,
  type ExpiryRiskAssessment,
  type Facility,
  type InventoryRecord,
  type Medicine,
  type ProcurementRecommendation,
  type StockoutPrediction,
  type TransferProposal,
} from '@/types';
import { KpiStrip } from './KpiStrip';
import { InventoryEditor } from './InventoryEditor';
import { RunwayChart } from './RunwayChart';
import { InventoryMatrixTable } from './InventoryMatrixTable';

interface OverviewDashboardProps {
  facilities: Facility[];
  medicines: Medicine[];
  inventory: InventoryRecord[];
  predictions: StockoutPrediction[];
  expiryRisks: ExpiryRiskAssessment[];
  proposals: TransferProposal[];
  procurementPlan: ProcurementRecommendation[];
  onUpdateInventory: (facilityId: string, medicineId: string, stock: number, dailyRate: number) => void;
}

export const OverviewDashboard = memo(function OverviewDashboard({
  facilities,
  medicines,
  inventory,
  predictions,
  expiryRisks,
  proposals,
  procurementPlan,
  onUpdateInventory,
}: OverviewDashboardProps) {
  const criticalCount = predictions.filter((p) => p.riskLevel === RiskLevel.Critical).length;
  const atRiskExpiryUnits = expiryRisks.reduce((sum, e) => sum + e.atRiskWastageUnits, 0);

  return (
    <section aria-label="Predictive Stockout Intelligence Dashboard" className="flex flex-col gap-5 fade-in">
      <KpiStrip
        criticalCount={criticalCount}
        atRiskExpiryUnits={atRiskExpiryUnits}
        proposalCount={proposals.length}
        procurementCount={procurementPlan.length}
      />
      <InventoryEditor facilities={facilities} medicines={medicines} inventory={inventory} onUpdate={onUpdateInventory} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <RunwayChart predictions={predictions} facilities={facilities} medicines={medicines} />
        <InventoryMatrixTable predictions={predictions} facilities={facilities} medicines={medicines} inventory={inventory} />
      </div>
    </section>
  );
});
