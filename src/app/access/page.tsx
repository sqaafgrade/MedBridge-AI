'use client';
import { useLocale } from '@/components/locale-provider';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { LanguageSwitcher } from '@/components/language-switcher';
export default function Access() {
  const { t } = useLocale();

  return (
    <main className="access-page">
      <Brand />
      <LanguageSwitcher />
      <h1>{t('access.yourAccountNeedsWorkspaceAccess')}</h1>
      <p>{t('access.anAdministratorMustExplicitlyProvisionYourGoogleFirebaseUid')}</p>
      <p>{t('access.askYourOrganizationSCoordinatorToFollowTheAccess')}</p>
      <div className="hero-actions">
        <Link className="btn btn-primary" href="/demo">
          {t('access.exploreReadOnlyDemo')}
        </Link>
        <Link className="btn btn-secondary" href="/login">
          {t('access.useAnotherAccount')}
        </Link>
      </div>
    </main>
  );
}
