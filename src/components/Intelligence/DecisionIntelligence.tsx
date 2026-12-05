// ============================================================
// src/components/Intelligence/DecisionIntelligence.tsx
// Server-side AI explanation panel with RTL support & ARIA live
// ============================================================

import { memo, useState } from 'react';
import { UI_TRANSLATIONS } from '@/lib/constants';
import { LanguageCode, type AiDecisionExplanation } from '@/types';

interface DecisionIntelligenceProps {
  language: LanguageCode;
  insight: AiDecisionExplanation | null;
  isLoading: boolean;
  error: string | null;
  onGenerate: (question: string) => void;
}

export const DecisionIntelligence = memo(function DecisionIntelligence({
  language,
  insight,
  isLoading,
  error,
  onGenerate,
}: DecisionIntelligenceProps) {
  const [question, setQuestion] = useState('Why is Facility A at risk for Medicine X and how do we prevent expiry?');
  const copy = UI_TRANSLATIONS[language];
  const isRtl = language === LanguageCode.Arabic;

  return (
    <section
      aria-label="AI Decision Intelligence"
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`flex flex-col gap-5 fade-in ${isRtl ? 'font-arabic' : ''}`}
    >
      <div className="glass-card p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <span aria-hidden="true">✨</span> AI Decision Intelligence Briefing
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Explains root causes of shortages, impacted facilities, and prioritized redistribution/procurement steps via secure server-side AI.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ai-focus-question" className="text-xs text-slate-400 font-medium">
            Supply Chain Inquiry
          </label>
          <input
            id="ai-focus-question"
            type="text"
            maxLength={300}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="bg-slate-800/80 border border-slate-600/60 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => onGenerate(question)}
          className="w-full py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-500 hover:to-teal-500 transition-all shadow-lg shadow-emerald-900/30 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          {isLoading ? copy.generatingAi : copy.generateAi}
        </button>
      </div>

      <div aria-live="polite" aria-busy={isLoading} className="flex flex-col gap-4">
        {error && (
          <div className="bg-red-900/40 border border-red-500/50 rounded-xl p-4 text-red-200 text-sm">
            ⚠️ {error}
          </div>
        )}

        {insight && (
          <article className="bg-slate-900/70 rounded-2xl border border-slate-700/60 p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-emerald-300">{insight.summary}</p>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                {insight.generatedBy} · {insight.cached ? 'SHA-256 Cache Hit' : 'Live Compute'} · {insight.latencyMs}ms
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-slate-950/50 rounded-xl p-3 border border-slate-800">
                <h3 className="font-bold text-white mb-2">Why Shortages Occur</h3>
                <ul className="list-disc pl-4 space-y-1 text-slate-300">
                  {insight.whyShortageOccurs.map((item, idx) => <li key={idx}>{item}</li>)}
                </ul>
              </div>
              <div className="bg-slate-950/50 rounded-xl p-3 border border-slate-800">
                <h3 className="font-bold text-white mb-2">Affected Facilities</h3>
                <ul className="list-disc pl-4 space-y-1 text-amber-300">
                  {insight.affectedFacilities.map((item, idx) => <li key={idx}>{item}</li>)}
                </ul>
              </div>
              <div className="bg-slate-950/50 rounded-xl p-3 border border-slate-800">
                <h3 className="font-bold text-white mb-2">Recommended Actions</h3>
                <ul className="list-disc pl-4 space-y-1 text-emerald-300">
                  {insight.recommendedActions.map((item, idx) => <li key={idx}>{item}</li>)}
                </ul>
              </div>
            </div>
          </article>
        )}
      </div>
    </section>
  );
});
