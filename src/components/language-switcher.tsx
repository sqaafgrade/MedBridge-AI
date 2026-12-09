'use client';
import { ChevronDown, Globe2 } from 'lucide-react';
import { languages, normalizeLanguage } from '@/lib/i18n/config';
import { useLocale } from './locale-provider';

export function LanguageSwitcher() {
  const { language, changeLanguage, t } = useLocale();
  const active = languages.find((entry) => entry.code === language) ?? languages[0];
  return (
    <label className="language-switcher">
      <span className="language-badge" aria-hidden="true">
        <Globe2 size={14} />
      </span>
      <span className="language-value" aria-hidden="true" lang={active.code}>
        <span className="language-code">{active.code === 'hi' ? 'HI' : 'EN'}</span>
        <span className="language-label">{active.label}</span>
      </span>
      <ChevronDown className="language-chevron" size={14} aria-hidden="true" />
      <span className="sr-only">{t('shared.language')}</span>
      <select
        aria-label={t('shared.language')}
        value={language}
        onChange={(event) => changeLanguage(normalizeLanguage(event.target.value))}
      >
        {languages.map((entry) => (
          <option key={entry.code} value={entry.code} lang={entry.code}>
            {entry.label}
          </option>
        ))}
      </select>
    </label>
  );
}
