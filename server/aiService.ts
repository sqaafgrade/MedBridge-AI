// ============================================================
// server/aiService.ts
// Server-side Gemini AI gateway with SHA-256 cache & safe JSON parse
// ============================================================

import { GoogleGenerativeAI } from '@google/generative-ai';
import { getCachedValue, hashPayload, setCachedValue } from './cache';
import { generateHeuristicDecisionBrief, type ServerAiResponse } from './heuristicEngine';
import type { ValidatedSupplyRequest } from './validators';

function getAiClient(): GoogleGenerativeAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!apiKey || apiKey === 'your_gemini_api_key_here') return null;
  return new GoogleGenerativeAI(apiKey);
}

function buildPrompt(req: ValidatedSupplyRequest): string {
  return [
    'You are MedBridge AI, a healthcare supply-chain intelligence engine.',
    `Respond in language code "${req.language}" with strict JSON matching:`,
    '{"summary":"string","whyShortageOccurs":["string"],"affectedFacilities":["string"],"recommendedActions":["string"]}',
    `User focus question: ${req.question || 'Explain critical stockout, expiry, and redistribution priorities.'}`,
    `Network telemetry JSON: ${JSON.stringify(req.items)}`,
  ].join('\n');
}

function parseAiJson(raw: string): Omit<ServerAiResponse, 'generatedBy'> | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  const parsed = JSON.parse(match[0]) as Record<string, unknown>;
  if (typeof parsed.summary !== 'string') return null;
  return {
    summary: parsed.summary,
    whyShortageOccurs: Array.isArray(parsed.whyShortageOccurs) ? parsed.whyShortageOccurs.map(String) : [],
    affectedFacilities: Array.isArray(parsed.affectedFacilities) ? parsed.affectedFacilities.map(String) : [],
    recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions.map(String) : [],
  };
}

export async function getSupplyDecisionBrief(
  req: ValidatedSupplyRequest,
): Promise<ServerAiResponse & { cached: boolean; latencyMs: number }> {
  const started = Date.now();
  const cacheKey = hashPayload(req);
  const cached = getCachedValue<ServerAiResponse>(cacheKey);
  if (cached) {
    return { ...cached, cached: true, latencyMs: Math.max(1, Date.now() - started) };
  }

  let response: ServerAiResponse | null = null;
  const genAi = getAiClient();
  if (genAi) {
    try {
      const model = genAi.getGenerativeModel({ model: 'gemini-3.8-flash' });
      const result = await model.generateContent(buildPrompt(req), { timeout: 8000 });
      const parsed = parseAiJson(result.response.text());
      if (parsed) response = { ...parsed, generatedBy: 'gemini' };
    } catch (err) {
      console.error('[AI GATEWAY] Heuristic fallback activated:', err);
    }
  }

  const finalResult = response ?? generateHeuristicDecisionBrief(req);
  setCachedValue(cacheKey, finalResult);
  return { ...finalResult, cached: false, latencyMs: Math.max(1, Date.now() - started) };
}
