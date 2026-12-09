'use client';
import { useLocale } from '@/components/locale-provider';
import { Network } from '@/lib/domain';
import { Forecast } from '@/lib/compute/stockout';
import { Candidate } from '@/lib/compute/redistribution';
import { useId, useState } from 'react';
export function NetworkGraph({
  network,
  risks,
  candidates = [],
  onSelect,
}: {
  network: Network;
  risks: Forecast[];
  candidates?: Candidate[];
  onSelect?: (id: string) => void;
}) {
  const { t, display } = useLocale();

  const [selected, setSelected] = useState('fac-a');
  const gridId = useId();
  const points = [
    { x: 190, y: 186 },
    { x: 365, y: 100 },
    { x: 385, y: 284 },
    { x: 173, y: 61 },
    { x: 560, y: 181 },
    { x: 135, y: 317 },
  ];
  return (
    <div className="network-graph">
      <svg
        viewBox="0 0 680 380"
        role="group"
        aria-label={t('network.fictionalHealthcareNetworkWithModeledTransferRoutes')}
      >
        <defs>
          <pattern id={gridId} width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="currentColor" opacity=".18" />
          </pattern>
        </defs>
        <rect width="680" height="380" fill={`url(#${gridId})`} />
        <path
          className="coastline"
          d="M80 0 Q160 50 100 100 T115 220 T80 380 M580 0 Q510 100 620 200 T640 380"
        />
        {network.routes
          .filter((r, i) => i % 3 === 0)
          .map((r) => {
            const a = points[network.facilities.findIndex((f) => f.id === r.fromFacility)],
              b = points[network.facilities.findIndex((f) => f.id === r.toFacility)];
            return a && b ? (
              <path
                key={r.id}
                d={`M${a.x} ${a.y} Q${(a.x + b.x) / 2 + 30} ${(a.y + b.y) / 2 - 30} ${b.x} ${b.y}`}
                className="network-link"
              />
            ) : null;
          })}
        {candidates.slice(0, 6).map((c, i) => {
          const a = points[network.facilities.findIndex((f) => f.id === c.donor)],
            b = points[network.facilities.findIndex((f) => f.id === c.receiver)];
          return a && b ? (
            <path
              key={c.id}
              d={`M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 35} ${b.x} ${b.y}`}
              className="transfer-link"
              style={{ animationDelay: `${i * 0.3}s` }}
            />
          ) : null;
        })}
        {network.facilities.map((f, i) => {
          const p = points[i],
            critical = risks.some((r) => r.facilityId === f.id && r.risk === 'critical');
          return p ? (
            <g
              key={f.id}
              className="network-node"
              role="button"
              tabIndex={0}
              aria-label={t('network.facilityV0V1', {
                v0: f.code,
                v1: display(critical ? 'critical risk' : 'network facility'),
              })}
              aria-pressed={selected === f.id}
              onClick={() => {
                setSelected(f.id);
                onSelect?.(f.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelected(f.id);
                  onSelect?.(f.id);
                }
              }}
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={selected === f.id ? 24 : 19}
                className={critical ? 'node-critical' : 'node-stable'}
              />
              <path
                d={`M${p.x - 7} ${p.y}h14m-7-7v14`}
                stroke="var(--ink)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <text x={p.x + 30} y={p.y - 3} className="node-label">
                {t('workspace.facility')} {f.code}
              </text>
              <text x={p.x + 30} y={p.y + 15} className="node-sublabel">
                {critical ? t('network.supplyReview') : t('network.networkNode')}
              </text>
              <circle
                cx={p.x}
                cy={p.y}
                r="54"
                fill="transparent"
                stroke="none"
                aria-hidden="true"
              />
            </g>
          ) : null;
        })}
        <text x="490" y="350" className="map-label">
          {t('network.simulatedLocations')}
        </text>
      </svg>
      <div className="map-legend">
        <span>
          <i className="dot teal" />
          {t('workspace.facility')}
        </span>
        <span>
          <i className="dot rose" />
          {t('network.criticalRisk')}
        </span>
        <span>
          <i className="line-key" />
          {t('network.proposedRoute')}
        </span>
      </div>
    </div>
  );
}
