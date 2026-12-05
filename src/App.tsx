// ============================================================
// src/App.tsx
// Thin AppShell router and layout orchestrator
// ============================================================

import { AppContextProvider } from '@/context/AppContext';
import { useAppContext } from '@/context/contextRef';
import { useAiInsights } from '@/hooks/useAiInsights';
import { LanguageCode, TabId } from '@/types';
import { AppHeader } from '@/components/AppHeader';
import { AlertBanner } from '@/components/AlertBanner';
import { AppFooter } from '@/components/AppFooter';
import { OverviewDashboard } from '@/components/Dashboard/OverviewDashboard';
import { ExpiryIntelligence } from '@/components/Expiry/ExpiryIntelligence';
import { RedistributionHub } from '@/components/Redistribution/RedistributionHub';
import { ProcurementPlanner } from '@/components/Procurement/ProcurementPlanner';
import { DecisionIntelligence } from '@/components/Intelligence/DecisionIntelligence';

function AppShell() {
  const ctx = useAppContext();
  const ai = useAiInsights(ctx.language, ctx.stockoutPredictions, ctx.expiryRisks);
  const isRtl = ctx.language === LanguageCode.Arabic;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className={`min-h-screen flex flex-col bg-[#020817] text-slate-100 ${isRtl ? 'font-arabic' : ''}`}>
      <AppHeader
        activeTab={ctx.activeTab}
        onSelectTab={ctx.setActiveTab}
        language={ctx.language}
        onSelectLanguage={ctx.setLanguage}
        scenario={ctx.scenario}
        onSelectScenario={ctx.setScenario}
        onReset={ctx.resetScenario}
      />
      <AlertBanner alerts={ctx.alerts} />

      <main
        id="main-viewport"
        tabIndex={-1}
        className="flex-1 max-w-7xl w-full mx-auto px-4 py-6"
      >
        <div
          id={`panel-${ctx.activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${ctx.activeTab}`}
        >
        {ctx.activeTab === TabId.Overview && (
          <OverviewDashboard
            facilities={ctx.facilities}
            medicines={ctx.medicines}
            inventory={ctx.inventory}
            predictions={ctx.stockoutPredictions}
            expiryRisks={ctx.expiryRisks}
            proposals={ctx.proposals}
            procurementPlan={ctx.procurementPlan}
            onUpdateInventory={ctx.updateInventoryRecord}
          />
        )}
        {ctx.activeTab === TabId.Expiry && (
          <ExpiryIntelligence expiryRisks={ctx.expiryRisks} facilities={ctx.facilities} medicines={ctx.medicines} />
        )}
        {ctx.activeTab === TabId.Redistribution && (
          <RedistributionHub
            facilities={ctx.facilities}
            proposals={ctx.proposals}
            language={ctx.language}
            onUpdateStatus={ctx.updateProposalStatus}
          />
        )}
        {ctx.activeTab === TabId.Procurement && (
          <ProcurementPlanner recommendations={ctx.procurementPlan} facilities={ctx.facilities} medicines={ctx.medicines} />
        )}
        {ctx.activeTab === TabId.Intelligence && (
          <DecisionIntelligence
            language={ctx.language}
            insight={ai.insight}
            isLoading={ai.isLoading}
            error={ai.error}
            onGenerate={ai.generateInsight}
          />
        )}
        </div>
      </main>

      <AppFooter />
    </div>
  );
}

export default function App() {
  return (
    <AppContextProvider>
      <AppShell />
    </AppContextProvider>
  );
}
