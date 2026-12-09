import { describe, expect, it } from 'vitest';
import en from '@/lib/i18n/en.json';
import hi from '@/lib/i18n/hi.json';
import { createI18n, normalizeLanguage, translateDisplay } from '@/lib/i18n/config';
import { localizedDecisionBrief } from '@/lib/i18n/decision';
import { fallbackExplanation, explain } from '@/lib/ai/explain';
import { forecastPair } from '@/lib/compute/stockout';
import { date, money, number } from '@/lib/format';
import { fixture } from '../fixtures';

describe('bilingual presentation and medical data integrity', () => {
  it('has complete dictionary and interpolation parity', () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(hi[key].trim()).not.toBe('');
      const variables = (value: string) =>
        [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort();
      expect(variables(hi[key]), key).toEqual(variables(en[key]));
    }
  });
  it('isolates language instances and falls back safely', async () => {
    const english = createI18n('en'),
      hindi = createI18n('hi');
    expect(hindi.t('landing.continueWithGoogle')).toBe('Google से जारी रखें');
    expect(english.t('landing.continueWithGoogle')).toBe('Continue with Google');
    await hindi.changeLanguage('en');
    expect(english.language).toBe('en');
    expect(normalizeLanguage('unexpected')).toBe('en');
    expect(english.t('unregistered.key', { defaultValue: 'English fallback' })).toBe(
      'English fallback',
    );
  });
  it('supports interpolation and plurals without changing opaque data', () => {
    const { t } = createI18n('hi');
    expect(t('shared.records', { count: 2 })).toBe('2 रिकॉर्ड');
    expect(translateDisplay('24 units', t)).toBe('24 इकाइयाँ');
    expect(translateDisplay('fac-a:med-x', t)).toBe('fac-a:med-x');
    expect(translateDisplay('Paracetamol 500 mg', t)).toBe('Paracetamol 500 mg');
  });
  it('preserves all analytical evidence and action codes across languages', () => {
    const network = fixture(),
      before = JSON.stringify(network);
    const risk = forecastPair(network, 'fac-a', 'med-x'),
      riskBefore = JSON.stringify(risk);
    const english = fallbackExplanation(network, risk, 'en'),
      hindi = fallbackExplanation(network, risk, 'hi');
    expect(hindi.summary).toMatch(/[\u0900-\u097F]/u);
    expect(hindi.summary).toContain('Medicine X');
    expect(hindi.summary).toContain(network.facilities[0].name);
    expect(hindi.evidenceHash).toBe(english.evidenceHash);
    expect(hindi.evidenceIds).toEqual(english.evidenceIds);
    expect(hindi.recommendedAction).toBe(english.recommendedAction);
    expect(hindi.algorithmVersion).toBe(english.algorithmVersion);
    expect(localizedDecisionBrief(network, risk, 'en').summary).toBe(english.summary);
    expect(JSON.stringify(network)).toBe(before);
    expect(JSON.stringify(risk)).toBe(riskBefore);
  });
  it('passes the selected language to generation and rejects wrong-language output', async () => {
    const network = fixture(),
      risk = forecastPair(network, 'fac-a', 'med-x');
    const fallback = fallbackExplanation(network, risk, 'en');
    const {
      summary,
      causes,
      evidenceIds,
      recommendedAction,
      alternatives,
      uncertainty,
      limitations,
    } = fallback;
    const result = await explain(
      network,
      risk,
      async (evidence) => {
        expect(evidence).toHaveProperty('language', 'hi');
        return {
          summary,
          causes,
          evidenceIds,
          recommendedAction,
          alternatives,
          uncertainty,
          limitations,
        };
      },
      'hi',
    );
    expect(result.source).toBe('deterministic');
    expect(result.summary).toMatch(/[\u0900-\u097F]/u);
    expect(result.evidenceHash).toBe(fallback.evidenceHash);
  });
  it('uses Indian grouping, rupees and Hindi dates without rounding data differently', () => {
    expect(number(1234567, 0, 'hi-IN')).toBe('12,34,567');
    expect(money(123456700, 'hi-IN')).toBe(money(123456700, 'en-IN'));
    expect(date('2026-12-05', 'hi-IN')).toContain('दिस');
    expect(date('2026-12-05', 'en-IN')).toContain('Dec');
  });
});
