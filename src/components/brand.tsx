'use client';
import { useLocale } from '@/components/locale-provider';
import Link from 'next/link';
export function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useLocale();

  return (
    <Link href="/" className="brand" aria-label={t('brand.medbridgeAiHome')}>
      <span className="brand-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M3 17V7l5 5 4-8 4 8 5-5v10M3 17h18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact && (
        <span>
          {t('brand.medbridge')}
          <span className="brand-ai"> {t('brand.ai')}</span>
        </span>
      )}
    </Link>
  );
}
