// ============================================================
// src/components/Dashboard/KpiStrip.tsx
// Top-level KPI summary cards for stockout, expiry, and transfers
// ============================================================

import { memo } from 'react';

interface KpiStripProps {
  criticalCount: number;
  atRiskExpiryUnits: number;
  proposalCount: number;
  procurementCount: number;
}

export const KpiStrip = memo(function KpiStrip({
  criticalCount,
  atRiskExpiryUnits,
  proposalCount,
  procurementCount,
}: KpiStripProps) {
  const cards = [
    { label: 'Critical Stockout Alerts', val: criticalCount, sub: 'Facilities under lead-time threshold', color: 'text-red-400' },
    { label: 'Expiring Surplus Units', val: atRiskExpiryUnits, sub: 'Recoverable via FEFO transfer', color: 'text-amber-400' },
    { label: 'Transfer Proposals Ready', val: proposalCount, sub: 'Constraint-checked matches', color: 'text-emerald-400' },
    { label: 'Procurement Orders', val: procurementCount, sub: 'Lead-time reorder alerts', color: 'text-sky-400' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => (
        <article key={c.label} className="glass-card p-4 flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-400">{c.label}</span>
          <span className={`text-3xl font-black ${c.color}`}>{c.val}</span>
          <span className="text-xs text-slate-400">{c.sub}</span>
        </article>
      ))}
    </div>
  );
});
