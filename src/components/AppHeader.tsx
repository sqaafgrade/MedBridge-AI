// ============================================================
// src/components/AppHeader.tsx
// Sticky header with scenario switcher, RTL language menu, & tablist
// ============================================================

import { memo } from 'react';
import { UI_TRANSLATIONS } from '@/lib/constants';
import { LanguageCode, ScenarioId, TabId } from '@/types';

interface AppHeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  scenario: ScenarioId;
  onSelectScenario: (scenario: ScenarioId) => void;
  onReset: () => void;
}

const TAB_ITEMS: Array<{ id: TabId; icon: string }> = [
  { id: TabId.Overview, icon: '📊' },
  { id: TabId.Expiry, icon: '⏳' },
  { id: TabId.Redistribution, icon: '🚚' },
  { id: TabId.Procurement, icon: '📦' },
  { id: TabId.Intelligence, icon: '✨' },
];

export const AppHeader = memo(function AppHeader({
  activeTab,
  onSelectTab,
  language,
  onSelectLanguage,
  scenario,
  onSelectScenario,
  onReset,
}: AppHeaderProps) {
  const copy = UI_TRANSLATIONS[language];

  return (
    <header aria-label="MedBridge AI application header" className="sticky top-0 z-40 bg-[#020817]/90 backdrop-blur border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center text-white font-black shadow-lg" aria-hidden="true">
            M+
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-black text-white leading-tight">{copy.appName}</h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-500/40">
                ● {copy.liveBadge}
              </span>
            </div>
            <p className="text-xs text-slate-400">{copy.tagline}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="scenario-select" className="sr-only">Dataset Scenario</label>
          <select
            id="scenario-select"
            value={scenario}
            onChange={(e) => onSelectScenario(e.target.value as ScenarioId)}
            className="bg-slate-800/80 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value={ScenarioId.Benchmark}>Benchmark: Facilities A, B, C (X, Y, Z)</option>
            <option value={ScenarioId.RegionalNetwork}>Extended: 4-Hospital Network</option>
          </select>

          <label htmlFor="language-select" className="sr-only">Interface Language</label>
          <select
            id="language-select"
            value={language}
            onChange={(e) => onSelectLanguage(e.target.value as LanguageCode)}
            className="bg-slate-800/80 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value={LanguageCode.English}>English (EN)</option>
            <option value={LanguageCode.Spanish}>Español (ES)</option>
            <option value={LanguageCode.Arabic}>العربية (AR - RTL)</option>
            <option value={LanguageCode.Hindi}>हिन्दी (HI)</option>
          </select>

          <button
            type="button"
            onClick={onReset}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            Reset Data
          </button>
        </div>
      </div>

      <nav aria-label="Main navigation tabs" className="max-w-7xl mx-auto px-4">
        <div role="tablist" aria-label="Supply Intelligence Panels" className="flex gap-1 pb-0.5 overflow-x-auto">
          {TAB_ITEMS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                id={`tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`panel-${tab.id}`}
                onClick={() => onSelectTab(tab.id)}
                className={`relative flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-t-lg transition-all whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-inset ${
                  isActive
                    ? 'text-white bg-slate-800/60 border-b-2 border-emerald-500'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                }`}
              >
                <span aria-hidden="true">{tab.icon}</span>
                <span>{copy.tabs[tab.id]}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
});
