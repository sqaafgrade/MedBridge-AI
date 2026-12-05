// ============================================================
// src/components/shared/Sparkline.tsx
// Native SVG consumption trend sparkline with .sr-only text twin
// ============================================================

import { memo } from 'react';

interface SparklineProps {
  values: number[];
  label: string;
  color?: string;
}

export const Sparkline = memo(function Sparkline({ values, label, color = '#10b981' }: SparklineProps) {
  const W = 110;
  const H = 28;
  const safeValues = values.length > 0 ? values : [0];
  const max = Math.max(...safeValues, 1);
  const min = Math.min(...safeValues, 0);
  const range = max - min || 1;
  const step = W / Math.max(1, safeValues.length - 1);
  const points = safeValues.map((v, i) => ({
    x: i * step,
    y: H - ((v - min) / range) * (H - 6) - 3,
  }));
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="relative inline-flex items-center">
      <span className="sr-only">
        {label}: min {min}, max {max}, latest {safeValues[safeValues.length - 1]} units/day
      </span>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" role="presentation" className="w-24 h-7">
        <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r={idx === points.length - 1 ? 2.5 : 1.5} fill={color} />
        ))}
      </svg>
    </div>
  );
});
