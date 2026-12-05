// ============================================================
// src/components/AppFooter.tsx
// Semantic footer with compliance and telemetry metadata
// ============================================================

import { memo } from 'react';

export const AppFooter = memo(function AppFooter() {
  return (
    <footer aria-label="Application footer" className="border-t border-slate-800/80 mt-8 py-5 px-4 text-xs text-slate-400">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <p>
          <strong className="text-slate-200">MedBridge AI</strong> — Proactive Medicine Supply Intelligence &amp; Redistribution Platform
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <span>WCAG 2.2 AA Accessible</span>
          <span aria-hidden="true">•</span>
          <span>Server-Side Zero-Trust AI</span>
          <span aria-hidden="true">•</span>
          <span>Simulated Supply Telemetry</span>
        </div>
      </div>
    </footer>
  );
});
