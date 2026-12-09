'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Globe2 } from 'lucide-react';
import { languages, normalizeLanguage } from '@/lib/i18n/config';
import { useLocale } from './locale-provider';

export function LanguageSwitcher() {
  const { language, changeLanguage, t } = useLocale();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const active = languages.find((entry) => entry.code === language) ?? languages[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={open ? 'language-switcher open' : 'language-switcher'}>
      <button
        ref={triggerRef}
        type="button"
        className="language-trigger"
        aria-label={`${t('shared.language')}: ${active.label}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="language-badge" aria-hidden="true">
          <Globe2 size={14} />
        </span>
        <span className="language-value" lang={active.code}>
          <span className="language-code">{active.code === 'hi' ? 'HI' : 'EN'}</span>
          <span className="language-label">{active.label}</span>
        </span>
        <ChevronDown className="language-chevron" size={14} aria-hidden="true" />
      </button>

      {/* Native select preserved in a non-occluded corner for programmatic/AT combobox controls. */}
      <select
        className="language-native"
        aria-label={t('shared.language')}
        tabIndex={-1}
        value={language}
        onMouseDown={(event) => {
          event.preventDefault();
          setOpen((current) => !current);
        }}
        onChange={(event) => {
          changeLanguage(normalizeLanguage(event.target.value));
          setOpen(false);
        }}
      >
        {languages.map((entry) => (
          <option key={entry.code} value={entry.code} lang={entry.code}>
            {entry.label}
          </option>
        ))}
      </select>

      {open && (
        <div
          id={menuId}
          className="language-menu"
          role="listbox"
          aria-label={t('shared.language')}
        >
          {languages.map((entry) => {
            const selected = entry.code === language;
            return (
              <button
                key={entry.code}
                type="button"
                role="option"
                aria-selected={selected}
                lang={entry.code}
                className={selected ? 'language-option selected' : 'language-option'}
                onClick={() => {
                  changeLanguage(entry.code);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <span className="language-option-code">
                  {entry.code === 'hi' ? 'HI' : 'EN'}
                </span>
                <span className="language-option-label">{entry.label}</span>
                {selected && <Check className="language-check" size={15} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
