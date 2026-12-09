'use client';
import { useLocale } from '@/components/locale-provider';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/language-switcher';
export default function ErrorPage({ reset }: { reset: () => void }) {
  const { t } = useLocale();

  return (
    <main className="error-page">
      <LanguageSwitcher />
      <h1>{t('app.weCouldnTLoadThisView')}</h1>
      <p>{t('app.checkYourConnectionAndRetryYourInventoryHasNot')}</p>
      <Button onClick={reset}>{t('app.retry')}</Button>
    </main>
  );
}
