// ============================================================
// src/types/ui.ts
// UI navigation, localization, scenario, and AI insight types
// ============================================================

export enum TabId {
  Overview = 'overview',
  Expiry = 'expiry',
  Redistribution = 'redistribution',
  Procurement = 'procurement',
  Intelligence = 'intelligence',
}

export enum LanguageCode {
  English = 'en',
  Spanish = 'es',
  Arabic = 'ar',
  Hindi = 'hi',
}

export enum ScenarioId {
  Benchmark = 'benchmark',
  RegionalNetwork = 'regional',
}

export interface AiDecisionExplanation {
  summary: string;
  whyShortageOccurs: string[];
  affectedFacilities: string[];
  recommendedActions: string[];
  generatedBy: 'gemini' | 'heuristic';
  cached: boolean;
  latencyMs: number;
}

export interface SupplyAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
}
