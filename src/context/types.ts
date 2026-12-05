// ============================================================
// src/context/types.ts
// Context state and action interfaces for global supply intelligence
// ============================================================

import type {
  ExpiryRiskAssessment,
  Facility,
  InventoryRecord,
  LanguageCode,
  Medicine,
  ProcurementRecommendation,
  ProposalStatus,
  ScenarioId,
  StockoutPrediction,
  SupplyAlert,
  TabId,
  TransferProposal,
  TransportRoute,
} from '@/types';

export interface AppContextValue {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  scenario: ScenarioId;
  setScenario: (scenario: ScenarioId) => void;
  facilities: Facility[];
  medicines: Medicine[];
  inventory: InventoryRecord[];
  routes: TransportRoute[];
  stockoutPredictions: StockoutPrediction[];
  expiryRisks: ExpiryRiskAssessment[];
  proposals: TransferProposal[];
  procurementPlan: ProcurementRecommendation[];
  alerts: SupplyAlert[];
  updateInventoryRecord: (facilityId: string, medicineId: string, stock: number, dailyRate: number) => void;
  updateProposalStatus: (proposalId: string, status: ProposalStatus) => void;
  resetScenario: () => void;
}
