// ============================================================
// src/components/Dashboard/InventoryMatrixTable.tsx
// Cross-facility inventory table with trend sparklines and status
// ============================================================

import { memo } from 'react';
import type { Facility, InventoryRecord, Medicine, StockoutPrediction } from '@/types';
import { Sparkline } from '@/components/shared/Sparkline';
import { StatusBadge } from '@/components/shared/StatusBadge';

interface InventoryMatrixTableProps {
  predictions: StockoutPrediction[];
  facilities: Facility[];
  medicines: Medicine[];
  inventory: InventoryRecord[];
}

export const InventoryMatrixTable = memo(function InventoryMatrixTable({
  predictions,
  facilities,
  medicines,
  inventory,
}: InventoryMatrixTableProps) {
  const facMap = new Map(facilities.map((f) => [f.id, f.name]));
  const medMap = new Map(medicines.map((m) => [m.id, m.name]));

  return (
    <div className="bg-slate-900/60 rounded-2xl border border-slate-700/50 p-5 flex flex-col gap-3 overflow-x-auto">
      <h3 className="text-base font-bold text-white flex items-center gap-2">
        <span aria-hidden="true">🏥</span> Cross-Facility Inventory &amp; Stockout Matrix
      </h3>
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-700/60 text-slate-400">
            <th className="py-2 pr-3">Facility</th>
            <th className="py-2 pr-3">Medicine</th>
            <th className="py-2 pr-3">Stock</th>
            <th className="py-2 pr-3">Trend</th>
            <th className="py-2 pr-3">Runway</th>
            <th className="py-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {predictions.map((pred) => {
            const rec = inventory.find((r) => r.facilityId === pred.facilityId && r.medicineId === pred.medicineId);
            return (
              <tr key={`${pred.facilityId}-${pred.medicineId}`} className="border-b border-slate-800/60 text-slate-200">
                <td className="py-2 pr-3 font-semibold">{facMap.get(pred.facilityId) ?? pred.facilityId}</td>
                <td className="py-2 pr-3">{medMap.get(pred.medicineId) ?? pred.medicineId}</td>
                <td className="py-2 pr-3 font-bold">{pred.currentStock}</td>
                <td className="py-2 pr-3">
                  <Sparkline values={rec?.dailyConsumptionHistory ?? [pred.weightedDailyConsumption]} label={`${pred.facilityId} ${pred.medicineId} trend`} />
                </td>
                <td className="py-2 pr-3 font-bold">{pred.daysUntilStockout}d</td>
                <td className="py-2"><StatusBadge level={pred.riskLevel} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
