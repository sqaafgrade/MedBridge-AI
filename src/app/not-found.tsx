'use client';
import { useLocale } from '@/components/locale-provider';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/language-switcher';
export default function NotFound() {
  const { t } = useLocale();

  return (
    <main className="error-page">
      <LanguageSwitcher />
      <h1>{t('app.pageNotFound')}</h1>
      <p>{t('app.returnToTheHealthcareSupplyIntelligencePlatform')}</p>
      <Link className="btn btn-primary" href="/">
        {t('app.goToMedbridgeAi')}
      </Link>
    </main>
  );
}
