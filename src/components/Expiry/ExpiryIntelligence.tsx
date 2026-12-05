// ============================================================
// src/components/Expiry/ExpiryIntelligence.tsx
// Medicine expiry analysis, financial wastage risk, and FEFO actions
// ============================================================

import { memo } from 'react';
import type { ExpiryRiskAssessment, Facility, Medicine } from '@/types';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ExpiryHeatmap } from './ExpiryHeatmap';

interface ExpiryIntelligenceProps {
  expiryRisks: ExpiryRiskAssessment[];
  facilities: Facility[];
  medicines: Medicine[];
}

export const ExpiryIntelligence = memo(function ExpiryIntelligence({
  expiryRisks,
  facilities,
  medicines,
}: ExpiryIntelligenceProps) {
  const facMap = new Map(facilities.map((f) => [f.id, f.shortCode]));
  const medMap = new Map(medicines.map((m) => [m.id, m.name]));
  const totalLoss = expiryRisks.reduce((s, r) => s + r.estimatedLossUsd, 0);

  return (
    <section aria-label="Medicine Expiry Intelligence" className="flex flex-col gap-5 fade-in">
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <span aria-hidden="true">⏳</span> Expiry &amp; FEFO Wastage Prevention
          </h2>
          <p className="text-xs text-slate-400">Identifies batches expiring before local demand consumes them and recommends FEFO transfers.</p>
        </div>
        <div className="text-right">
          <span className="text-xs text-slate-400 block">Avoidable Wastage Value</span>
          <span className="text-2xl font-black text-amber-400">${totalLoss.toLocaleString()}</span>
        </div>
      </div>

      <ExpiryHeatmap risks={expiryRisks} />

      <div className="bg-slate-900/60 rounded-2xl border border-slate-700/50 p-5 overflow-x-auto">
        <h3 className="text-base font-bold text-white mb-3">Batch-Level FEFO Action Ledger</h3>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-700/60 text-slate-400">
              <th className="py-2 pr-3">Batch</th>
              <th className="py-2 pr-3">Facility</th>
              <th className="py-2 pr-3">Medicine</th>
              <th className="py-2 pr-3">Expiry</th>
              <th className="py-2 pr-3">At-Risk Units</th>
              <th className="py-2 pr-3">Recommended Action</th>
              <th className="py-2">Risk</th>
            </tr>
          </thead>
          <tbody>
            {expiryRisks.map((r) => (
              <tr key={`${r.facilityId}-${r.batchId}`} className="border-b border-slate-800/60 text-slate-200">
                <td className="py-2 pr-3 font-mono font-semibold">{r.batchId}</td>
                <td className="py-2 pr-3">{facMap.get(r.facilityId) ?? r.facilityId}</td>
                <td className="py-2 pr-3">{medMap.get(r.medicineId) ?? r.medicineId}</td>
                <td className="py-2 pr-3">{r.daysUntilExpiry}d</td>
                <td className="py-2 pr-3 font-bold text-amber-300">{r.atRiskWastageUnits}</td>
                <td className="py-2 pr-3">{r.recommendedAction}</td>
                <td className="py-2"><StatusBadge level={r.riskLevel} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
});
