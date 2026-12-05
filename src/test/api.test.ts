// ============================================================
// src/test/api.test.ts
// Tier 5: Express 5 HTTP API security, validation, and cache tests
// ============================================================

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'http';
import { createApp } from '../../server/app';
import { clearInsightCache } from '../../server/cache';
import { sanitizeText } from '../../server/validators';

let server: Server;
let baseUrl = '';
const originalGeminiKey = process.env.GEMINI_API_KEY;

beforeAll(async () => {
  delete process.env.GEMINI_API_KEY;
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  if (originalGeminiKey !== undefined) {
    process.env.GEMINI_API_KEY = originalGeminiKey;
  }
  server.closeAllConnections?.();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('Express 5 API & Security perimeter', () => {
  it('GET /api/health returns 200 ok', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as { status: string };
    expect(data.status).toBe('ok');
  });

  it('POST /api/supply-insights returns 400 on invalid language or out-of-range stock', async () => {
    const badLang = await fetch(`${baseUrl}/api/supply-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'xx',
        question: 'test',
        items: [{ facilityId: 'FAC-A', medicineId: 'MED-X', currentStock: 5, daysUntilStockout: 4, atRiskWastageUnits: 0 }],
      }),
    });
    expect(badLang.status).toBe(400);

    const negativeStock = await fetch(`${baseUrl}/api/supply-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'en',
        question: 'test',
        items: [{ facilityId: 'FAC-A', medicineId: 'MED-X', currentStock: -10, daysUntilStockout: 4, atRiskWastageUnits: 0 }],
      }),
    });
    expect(negativeStock.status).toBe(400);
  });

  it('POST /api/supply-insights serves deterministic brief and hits SHA-256 LRU cache on repeat', async () => {
    clearInsightCache();
    const payload = {
      language: 'en',
      question: 'Why is Facility A short on Medicine X?',
      items: [
        { facilityId: 'FAC-A', medicineId: 'MED-X', currentStock: 5, daysUntilStockout: 4, atRiskWastageUnits: 0 },
        { facilityId: 'FAC-B', medicineId: 'MED-X', currentStock: 100, daysUntilStockout: 50, atRiskWastageUnits: 24 },
      ],
    };

    const first = await fetch(`${baseUrl}/api/supply-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(first.status).toBe(200);
    const firstJson = (await first.json()) as { cached: boolean; whyShortageOccurs: string[] };
    expect(firstJson.cached).toBe(false);
    expect(firstJson.whyShortageOccurs.length).toBeGreaterThan(0);

    const second = await fetch(`${baseUrl}/api/supply-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const secondJson = (await second.json()) as { cached: boolean; latencyMs: number };
    expect(secondJson.cached).toBe(true);
    expect(secondJson.latencyMs).toBeLessThan(15);
  });

  it('strips ASCII control characters safely without regex lint warnings', () => {
    const dirty = `Hello${String.fromCharCode(0, 7, 31)}World`;
    expect(sanitizeText(dirty, 50)).toBe('HelloWorld');
  });

  it('serves localized Arabic heuristic insights and rejects invalid item shapes', async () => {
    const arRes = await fetch(`${baseUrl}/api/supply-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'ar',
        question: 'تحليل النقص',
        items: [{ facilityId: 'FAC-A', medicineId: 'MED-X', currentStock: 5, daysUntilStockout: 4, atRiskWastageUnits: 0 }],
      }),
    });
    expect(arRes.status).toBe(200);
    const arJson = (await arRes.json()) as { generatedBy: string; recommendedActions: string[] };
    expect(['gemini', 'heuristic']).toContain(arJson.generatedBy);
    expect(arJson.recommendedActions.length).toBeGreaterThan(0);

    const badItems = await fetch(`${baseUrl}/api/supply-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'en', items: [] }),
    });
    expect(badItems.status).toBe(400);
  });
});
