import { decisionBrief } from '../compute/decision';
import type { Network } from '../domain';
import type { Forecast } from '../compute/stockout';
import { createI18n, translateDisplay, type Language } from './config';

/** Localizes explanatory prose only. Forecasts, actions and evidence stay canonical. */
export function localizedDecisionBrief(
  network: Network,
  risk: Forecast,
  language: Language = 'en',
) {
  const brief = decisionBrief(network, risk);
  if (language === 'en') return brief;
  const { t } = createI18n(language);
  const display = (text: string) => translateDisplay(text, t);
  return {
    ...brief,
    summary: t('decision.summary', {
      medicine:
        network.medicines.find((medicine) => medicine.id === risk.medicineId)?.name ||
        t('decision.selectedMedicine'),
      facility:
        network.facilities.find((facility) => facility.id === risk.facilityId)?.name ||
        t('decision.selectedFacility'),
      review: t(
        risk.demand.daily === null
          ? 'decision.betterEvidence'
          : risk.shortage
            ? 'decision.supplyReview'
            : 'decision.monitoring',
      ),
    }),
    causes: brief.causes.map(display),
    alternatives: brief.alternatives.map(display),
    limitations: brief.limitations.map(display),
    uncertainty: t('decision.uncertainty', {
      confidence: display(risk.demand.confidence),
      kind: display(risk.demand.uncertainty.kind),
    }),
  };
}
