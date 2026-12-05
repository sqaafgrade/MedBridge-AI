// ============================================================
// src/components/Procurement/ProcurementPlanner.tsx
// Lead-time-aware purchase recommendations & reorder point ledger
// ============================================================

import { memo } from 'react';
import type { Facility, Medicine, ProcurementRecommendation } from '@/types';
import { StatusBadge } from '@/components/shared/StatusBadge';

interface ProcurementPlannerProps {
  recommendations: ProcurementRecommendation[];
  facilities: Facility[];
  medicines: Medicine[];
}

export const ProcurementPlanner = memo(function ProcurementPlanner({
  recommendations,
  facilities,
  medicines,
}: ProcurementPlannerProps) {
  const facMap = new Map(facilities.map((f) => [f.id, f.name]));
  const medMap = new Map(medicines.map((m) => [m.id, m.name]));
  const totalBudget = recommendations.reduce((s, r) => s + r.estimatedOrderCostUsd, 0);

  return (
    <section aria-label="Intelligent Procurement Planning" className="flex flex-col gap-5 fade-in">
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <span aria-hidden="true">📦</span> Intelligent Procurement Planning
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Accounts for active inter-facility transfers, consumption trends, safety stock, and supplier replenishment lead times.
          </p>
        </div>
        <div className="text-right">
          <span className="text-xs text-slate-400 block">Projected Order Budget</span>
          <span className="text-2xl font-black text-sky-400">${totalBudget.toLocaleString()}</span>
        </div>
      </div>

      {recommendations.length === 0 ? (
        <div className="text-center py-8 text-slate-400 bg-slate-900/40 rounded-2xl border border-slate-800">
          <p>No external purchase orders required — projected stock stays above reorder points.</p>
        </div>
      ) : (
        <div className="bg-slate-900/60 rounded-2xl border border-slate-700/50 p-5 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-700/60 text-slate-400">
                <th className="py-2 pr-3">Facility</th>
                <th className="py-2 pr-3">Medicine</th>
                <th className="py-2 pr-3">Post-Transfer Stock</th>
                <th className="py-2 pr-3">Reorder Point</th>
                <th className="py-2 pr-3">Order Qty</th>
                <th className="py-2 pr-3">Order Within</th>
                <th className="py-2 pr-3">Est. Cost</th>
                <th className="py-2">Urgency</th>
              </tr>
            </thead>
            <tbody>
              {recommendations.map((rec) => (
                <tr key={`${rec.facilityId}-${rec.medicineId}`} className="border-b border-slate-800/60 text-slate-200">
                  <td className="py-2 pr-3 font-semibold">{facMap.get(rec.facilityId) ?? rec.facilityId}</td>
                  <td className="py-2 pr-3">{medMap.get(rec.medicineId) ?? rec.medicineId}</td>
                  <td className="py-2 pr-3">{rec.projectedPostTransferStock}</td>
                  <td className="py-2 pr-3">{rec.reorderPointUnits}</td>
                  <td className="py-2 pr-3 font-bold text-emerald-400">{rec.recommendedOrderUnits} units</td>
                  <td className="py-2 pr-3">{rec.orderByDays}d (LT {rec.leadTimeDays}d)</td>
                  <td className="py-2 pr-3">${rec.estimatedOrderCostUsd.toLocaleString()}</td>
                  <td className="py-2"><StatusBadge level={rec.urgency} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
});
