// ============================================================
// src/components/shared/StatusBadge.tsx
// Color-independent risk indicator badge (icon + text + semantic hue)
// ============================================================

import { memo } from 'react';
import { RiskLevel } from '@/types';

const BADGE_CONFIG: Record<RiskLevel, { classes: string; icon: string }> = {
  [RiskLevel.Critical]: { classes: 'bg-red-900/60 text-red-300 border-red-500/50', icon: '🚨' },
  [RiskLevel.Warning]: { classes: 'bg-amber-900/50 text-amber-300 border-amber-500/40', icon: '⚠️' },
  [RiskLevel.Watch]: { classes: 'bg-sky-900/50 text-sky-300 border-sky-500/40', icon: '👁️' },
  [RiskLevel.Healthy]: { classes: 'bg-emerald-900/40 text-emerald-300 border-emerald-500/40', icon: '🟢' },
};

export const StatusBadge = memo(function StatusBadge({ level }: { level: RiskLevel }) {
  const cfg = BADGE_CONFIG[level];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border ${cfg.classes}`}>
      <span aria-hidden="true">{cfg.icon}</span>
      <span>{level}</span>
    </span>
  );
});
