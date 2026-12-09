import { createInstance, type TFunction } from 'i18next';
import en from './en.json';
import hi from './hi.json';

export const languages = [
  { code: 'en', label: 'English', locale: 'en-IN' },
  { code: 'hi', label: 'हिन्दी', locale: 'hi-IN' },
] as const;
export type Language = (typeof languages)[number]['code'];
export const isLanguage = (value: unknown): value is Language =>
  languages.some((language) => language.code === value);
export const normalizeLanguage = (value: unknown): Language => (isLanguage(value) ? value : 'en');
export function createI18n(language: Language = 'en') {
  const instance = createInstance();
  void instance.init({
    lng: language,
    supportedLngs: languages.map((entry) => entry.code),
    fallbackLng: 'en',
    resources: { en: { translation: en }, hi: { translation: hi } },
    keySeparator: false,
    initAsync: false,
    interpolation: { escapeValue: false },
    returnNull: false,
  });
  return instance;
}

// Presentation-only adapter for canonical engine messages, API errors and enums.
// This is deliberately never applied to medicine names, identifiers or user inputs.
const exactKeys = new Map<string, string>();
const codeKeys: Record<string, string> = {
  in_transit: 'status.inTransit',
  review_transfer: 'status.reviewTransfer',
  review_procurement: 'status.reviewProcurement',
  request_history: 'status.requestHistory',
};
for (const dictionary of [en, hi])
  for (const [key, value] of Object.entries(dictionary)) exactKeys.set(value, key);
const templates = [...Object.entries(en), ...Object.entries(hi)]
  .filter(([, value]) => value.includes('{{'))
  .map(([key, value]) => {
    const names: string[] = [];
    const pattern = value
      .split(/(\{\{\w+\}\})/)
      .map((part) => {
        if (part.startsWith('{{')) {
          names.push(part.slice(2, -2));
          return '(.+?)';
        }
        return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      })
      .join('');
    return { key, names, regex: new RegExp('^' + pattern + '$') };
  });
export function translateDisplay(value: string, t: TFunction): string {
  const key =
    (Object.hasOwn(codeKeys, value) ? codeKeys[value] : undefined) || exactKeys.get(value);
  if (key) return String(t(key));
  for (const template of templates) {
    const match = template.regex.exec(value);
    if (match)
      return String(
        t(
          template.key,
          Object.fromEntries(
            template.names.map((name, i) => [
              name,
              exactKeys.has(match[i + 1]) ? t(exactKeys.get(match[i + 1])!) : match[i + 1],
            ]),
          ),
        ),
      );
  }
  return value;
}
