// ============================================================
// src/components/Redistribution/NetworkGraphSvg.tsx
// Native SVG facility transfer topology map with .sr-only twin
// ============================================================

import { memo } from 'react';
import { ProposalStatus, type Facility, type TransferProposal } from '@/types';

interface NetworkGraphSvgProps {
  facilities: Facility[];
  proposals: TransferProposal[];
}

export const NetworkGraphSvg = memo(function NetworkGraphSvg({
  facilities,
  proposals,
}: NetworkGraphSvgProps) {
  const facMap = new Map(facilities.map((f) => [f.id, f]));

  return (
    <div className="bg-slate-900/60 rounded-2xl border border-slate-700/50 p-5 flex flex-col gap-3">
      <h3 className="text-base font-bold text-white flex items-center gap-2">
        <span aria-hidden="true">🗺️</span> Regional Redistribution Topology
      </h3>

      <ul className="sr-only" aria-label="Facility redistribution network description">
        {proposals.map((p) => (
          <li key={p.proposalId}>
            Transfer {p.transferUnits} units of {p.medicineId} from {p.sourceFacilityId} to {p.targetFacilityId} ({p.distanceKm} km, {p.transitHours} hours), status {p.status}.
          </li>
        ))}
      </ul>

      <svg viewBox="0 0 480 230" aria-hidden="true" role="presentation" className="w-full rounded-xl bg-slate-950/60 border border-slate-800">
        {proposals.map((p) => {
          const src = facMap.get(p.sourceFacilityId);
          const dst = facMap.get(p.targetFacilityId);
          if (!src || !dst) return null;
          const color = p.status === ProposalStatus.Declined ? '#475569' : '#10b981';
          const midX = (src.x + dst.x) / 2;
          const midY = (src.y + dst.y) / 2 - 8;
          return (
            <g key={p.proposalId}>
              <line x1={src.x} y1={src.y} x2={dst.x} y2={dst.y} stroke={color} strokeWidth={2.5} strokeDasharray={p.status === ProposalStatus.Pending ? '5,4' : undefined} />
              <text x={midX} y={midY} fill="#38bdf8" fontSize="10" fontWeight="700" textAnchor="middle">
                {p.transferUnits}u ({p.medicineId})
              </text>
            </g>
          );
        })}
        {facilities.map((f) => (
          <g key={f.id}>
            <circle cx={f.x} cy={f.y} r={22} fill="#0f172a" stroke="#0ea5e9" strokeWidth={2.5} />
            <text x={f.x} y={f.y + 4} fill="#f8fafc" fontSize="10" fontWeight="800" textAnchor="middle">{f.shortCode}</text>
          </g>
        ))}
      </svg>
    </div>
  );
});
