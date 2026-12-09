'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import {
  createI18n,
  isLanguage,
  languages,
  translateDisplay,
  type Language,
} from '@/lib/i18n/config';
import { date as formatDate, money as formatMoney, number as formatNumber } from '@/lib/format';
const LocaleContext = createContext<{
  language: Language;
  changeLanguage: (next: Language) => void;
}>({ language: 'en', changeLanguage: () => {} });

export function LocaleProvider({
  children,
  initialLanguage = 'en',
}: {
  children: ReactNode;
  initialLanguage?: Language;
}) {
  const [instance] = useState(() => createI18n(initialLanguage));
  const [language, setLanguage] = useState(initialLanguage);
  const changeLanguage = useCallback(
    (next: Language) => {
      if (!isLanguage(next)) return;
      void instance.changeLanguage(next);
      setLanguage(next);
      document.documentElement.lang = next;
      document
        .querySelectorAll<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >('input, select, textarea')
        .forEach((control) => control.setCustomValidity(''));
      document.cookie = `medbridge-language=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
      try {
        localStorage.setItem('medbridge-language', next);
      } catch {
        /* Cookie remains available when storage is restricted. */
      }
    },
    [instance],
  );
  useEffect(() => {
    try {
      const saved = localStorage.getItem('medbridge-language');
      if (isLanguage(saved)) queueMicrotask(() => changeLanguage(saved));
    } catch {
      /* The server-selected cookie is the fallback. */
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'medbridge-language' && isLanguage(event.newValue))
        changeLanguage(event.newValue);
    };
    window.addEventListener('storage', onStorage);
    const onInvalid = (event: Event) => {
      const control = event.target;
      if (
        !(
          control instanceof HTMLInputElement ||
          control instanceof HTMLSelectElement ||
          control instanceof HTMLTextAreaElement
        )
      )
        return;
      control.setCustomValidity('');
      if (instance.language !== 'hi') return;
      const validity = control.validity;
      const key = validity.valueMissing
        ? 'form.required'
        : validity.rangeUnderflow
          ? 'form.minimum'
          : validity.rangeOverflow
            ? 'form.maximum'
            : validity.stepMismatch
              ? 'form.step'
              : 'form.invalid';
      const value =
        control instanceof HTMLInputElement
          ? validity.rangeUnderflow
            ? control.min
            : control.max
          : '';
      control.setCustomValidity(String(instance.t(key, { value })));
    };
    const clearValidation = (event: Event) => {
      const control = event.target;
      if (
        control instanceof HTMLInputElement ||
        control instanceof HTMLSelectElement ||
        control instanceof HTMLTextAreaElement
      )
        control.setCustomValidity('');
    };
    document.addEventListener('invalid', onInvalid, true);
    document.addEventListener('input', clearValidation, true);
    document.addEventListener('change', clearValidation, true);
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('invalid', onInvalid, true);
      document.removeEventListener('input', clearValidation, true);
      document.removeEventListener('change', clearValidation, true);
    };
  }, [changeLanguage, instance]);
  const context = useMemo(() => ({ language, changeLanguage }), [language, changeLanguage]);
  return (
    <LocaleContext.Provider value={context}>
      <I18nextProvider i18n={instance}>{children}</I18nextProvider>
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const { language, changeLanguage } = useContext(LocaleContext);
  const { t } = useTranslation();
  const locale = languages.find((entry) => entry.code === language)!.locale;
  const display = useCallback((value: string) => translateDisplay(value, t), [t]);
  return useMemo(
    () => ({
      t,
      display,
      language,
      locale,
      changeLanguage,
      number: (value: number | null | undefined, digits = 0) =>
        value == null ? t('workspace.unknown') : formatNumber(value, digits, locale),
      money: (value: number) => formatMoney(value, locale),
      date: (value: string | null | undefined) =>
        value ? formatDate(value, locale) : t('shared.noneWithinHorizon'),
    }),
    [t, display, language, locale, changeLanguage],
  );
}
