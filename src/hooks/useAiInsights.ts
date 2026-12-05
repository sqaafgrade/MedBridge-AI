// ============================================================
// src/hooks/useAiInsights.ts
// Hook managing server-side AI decision intelligence queries
// ============================================================

import { useCallback, useState } from 'react';
import { buildTelemetrySummary, fetchAiDecisionBrief } from '@/services/apiService';
import type {
  AiDecisionExplanation,
  ExpiryRiskAssessment,
  LanguageCode,
  StockoutPrediction,
} from '@/types';

export function useAiInsights(
  language: LanguageCode,
  predictions: StockoutPrediction[],
  expiryRisks: ExpiryRiskAssessment[],
) {
  const [insight, setInsight] = useState<AiDecisionExplanation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateInsight = useCallback(
    async (question: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const items = buildTelemetrySummary(predictions, expiryRisks);
        const result = await fetchAiDecisionBrief(language, question, items);
        setInsight(result);
      } catch {
        setError('Unable to reach AI Decision Intelligence service. Please ensure the backend server is running.');
      } finally {
        setIsLoading(false);
      }
    },
    [language, predictions, expiryRisks],
  );

  return { insight, isLoading, error, generateInsight };
}
