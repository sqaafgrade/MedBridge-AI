// ============================================================
// server/heuristicEngine.ts
// Deterministic <10ms supply-chain decision intelligence fallback
// ============================================================

import type { ValidatedSummaryItem, ValidatedSupplyRequest } from './validators';

export interface ServerAiResponse {
  summary: string;
  whyShortageOccurs: string[];
  affectedFacilities: string[];
  recommendedActions: string[];
  generatedBy: 'gemini' | 'heuristic';
}

const LOCALIZED_PREFIX: Record<string, string> = {
  en: 'Supply Risk Briefing',
  es: 'Resumen de Riesgo de Suministro',
  ar: 'موجز مخاطر الإمداد الطبي',
  hi: 'आपूर्ति जोखिम विश्लेषण',
};

function buildArabicExplanation(shortages: string[]): ServerAiResponse {
  return {
    summary: `${LOCALIZED_PREFIX.ar}: تم رصد ${shortages.length} حالات عجز وشيك في الشبكة.`,
    whyShortageOccurs: [
      'ارتفاع معدل الاستهلاك اليومي مقارنة بالمخزون المتاح في بعض المرافق.',
      'تكدس مخزون فائض قريب الانتهاء في مرافق مجاورة دون إعادة توزيع فورية.',
    ],
    affectedFacilities: shortages.length > 0 ? shortages : ['جميع المرافق مستقرة حالياً'],
    recommendedActions: [
      'اعتماد مقترحات النقل البيني للدفعات الأقرب للانتهاء (FEFO) فوراً.',
      'تفعيل أوامر الشراء للمرافق التي تتجاوز مهلة التوريد.',
    ],
    generatedBy: 'heuristic',
  };
}

function buildReasonsAndActions(
  shortages: ValidatedSummaryItem[],
  expiring: ValidatedSummaryItem[],
): { why: string[]; actions: string[] } {
  const why = shortages.map(
    (s) => `${s.facilityId} holds ${s.currentStock} units of ${s.medicineId} (${s.daysUntilStockout}d runway), below replenishment lead time.`,
  );
  if (expiring.length > 0) {
    const expStr = expiring.map((e) => `${e.facilityId} (${e.atRiskWastageUnits} expiring ${e.medicineId})`).join(', ');
    why.push(`Misallocated surplus: ${expStr} can offset acute deficits.`);
  }
  const actions = [
    ...expiring.map((e) => `Prioritize FEFO redistribution of ${e.atRiskWastageUnits} expiring ${e.medicineId} units from ${e.facilityId}.`),
    ...shortages.map((s) => `Dispatch emergency transfer or procurement PO for ${s.medicineId} at ${s.facilityId}.`),
  ];
  return {
    why: why.length > 0 ? why : ['Consumption velocity is balanced against stock across monitored facilities.'],
    actions: actions.length > 0 ? actions : ['Maintain routine FEFO rotation and weekly demand review.'],
  };
}

export function generateHeuristicDecisionBrief(req: ValidatedSupplyRequest): ServerAiResponse {
  const shortages = req.items.filter((i) => i.daysUntilStockout <= 7);
  const expiring = req.items.filter((i) => i.atRiskWastageUnits > 0);
  const affectedFacilities = Array.from(new Set(shortages.map((s) => `${s.facilityId} (${s.medicineId}: ${s.daysUntilStockout}d)`)));
  if (req.language === 'ar') return buildArabicExplanation(affectedFacilities);

  const prefix = LOCALIZED_PREFIX[req.language] ?? LOCALIZED_PREFIX.en;
  const { why, actions } = buildReasonsAndActions(shortages, expiring);
  const focusNote = req.question ? ` Focus: "${req.question}"` : '';
  return {
    summary: `${prefix}: ${shortages.length} imminent stockout risk(s) and ${expiring.length} expiry-risk batch group(s) detected.${focusNote}`,
    whyShortageOccurs: why,
    affectedFacilities: affectedFacilities.length > 0 ? affectedFacilities : ['No facilities in critical deficit'],
    recommendedActions: actions,
    generatedBy: 'heuristic',
  };
}
