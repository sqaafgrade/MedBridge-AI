// ============================================================
// src/components/Expiry/ExpiryHeatmap.tsx
// Native SVG batch expiry risk heatmap with .sr-only twin list
// ============================================================

import { memo } from 'react';
import { RiskLevel, type ExpiryRiskAssessment } from '@/types';

const CELL_FILL: Record<RiskLevel, string> = {
  [RiskLevel.Critical]: '#991b1b',
  [RiskLevel.Warning]: '#92400e',
  [RiskLevel.Watch]: '#075985',
  [RiskLevel.Healthy]: '#065f46',
};

export const ExpiryHeatmap = memo(function ExpiryHeatmap({ risks }: { risks: ExpiryRiskAssessment[] }) {
  const visible = risks.slice(0, 9);
  const cols = 3;
  const cellW = 148;
  const cellH = 66;
  const rows = Math.max(1, Math.ceil(visible.length / cols));

  return (
    <div className="bg-slate-900/60 rounded-2xl border border-slate-700/50 p-5 flex flex-col gap-3">
      <h3 className="text-base font-bold text-white flex items-center gap-2">
        <span aria-hidden="true">🔥</span> Batch Expiry Wastage Heatmap
      </h3>

      <ul className="sr-only" aria-label="Batch expiry risk heatmap description">
        {visible.map((r) => (
          <li key={`${r.facilityId}-${r.batchId}`}>
            Batch {r.batchId} at {r.facilityId} ({r.medicineId}): {r.batchQuantity} units, {r.daysUntilExpiry} days to expiry, {r.atRiskWastageUnits} at-risk units, action {r.recommendedAction}.
          </li>
        ))}
      </ul>

      <svg viewBox={`0 0 ${cols * (cellW + 8)} ${rows * (cellH + 8)}`} aria-hidden="true" role="presentation" className="w-full rounded-xl">
        {visible.map((r, idx) => {
          const x = (idx % cols) * (cellW + 8);
          const y = Math.floor(idx / cols) * (cellH + 8);
          return (
            <g key={`${r.facilityId}-${r.batchId}`}>
              <rect x={x} y={y} width={cellW} height={cellH} rx={10} fill={CELL_FILL[r.riskLevel]} stroke="#334155" />
              <text x={x + 10} y={y + 20} fill="#f8fafc" fontSize="11" fontWeight="700">{r.batchId} · {r.facilityId}</text>
              <text x={x + 10} y={y + 37} fill="#cbd5e1" fontSize="10">{r.daysUntilExpiry}d left · {r.batchQuantity} units</text>
              <text x={x + 10} y={y + 53} fill="#fde68a" fontSize="10" fontWeight="700">Wastage risk: {r.atRiskWastageUnits}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});
