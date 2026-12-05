// ============================================================
// server/validators.ts
// Strict input validation, numeric range checks, and sanitization
// ============================================================

export interface ValidatedSummaryItem {
  facilityId: string;
  medicineId: string;
  currentStock: number;
  daysUntilStockout: number;
  atRiskWastageUnits: number;
}

export interface ValidatedSupplyRequest {
  language: string;
  question: string;
  items: ValidatedSummaryItem[];
}

const ALLOWED_LANGUAGES = new Set(['en', 'es', 'ar', 'hi']);
const CONTROL_CHAR_REGEX = new RegExp(
  '[' + String.fromCharCode(0) + '-' + String.fromCharCode(31) + ']',
  'g',
);

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function sanitizeText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROL_CHAR_REGEX, '').trim().slice(0, maxLength);
}

function validateSummaryItem(item: unknown): item is ValidatedSummaryItem {
  if (typeof item !== 'object' || item === null) return false;
  const obj = item as Record<string, unknown>;
  if (typeof obj.facilityId !== 'string' || obj.facilityId.length === 0 || obj.facilityId.length > 40) return false;
  if (typeof obj.medicineId !== 'string' || obj.medicineId.length === 0 || obj.medicineId.length > 40) return false;
  if (!isFiniteNumber(obj.currentStock) || obj.currentStock < 0 || obj.currentStock > 1_000_000) return false;
  if (!isFiniteNumber(obj.daysUntilStockout) || obj.daysUntilStockout < 0 || obj.daysUntilStockout > 9999) return false;
  if (!isFiniteNumber(obj.atRiskWastageUnits) || obj.atRiskWastageUnits < 0 || obj.atRiskWastageUnits > 1_000_000) return false;
  return true;
}

export function validateSupplyRequest(body: unknown): ValidatedSupplyRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const obj = body as Record<string, unknown>;
  const language = typeof obj.language === 'string' && ALLOWED_LANGUAGES.has(obj.language) ? obj.language : null;
  if (!language) return null;
  if (!Array.isArray(obj.items) || obj.items.length === 0 || obj.items.length > 60) return null;
  if (!obj.items.every(validateSummaryItem)) return null;
  const question = sanitizeText(obj.question ?? '', 400);
  return { language, question, items: obj.items };
}
