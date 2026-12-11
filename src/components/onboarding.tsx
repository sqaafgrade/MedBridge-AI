'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  FlaskConical,
  Hospital,
  KeyRound,
  LogOut,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Brand } from './brand';
import { LanguageSwitcher } from './language-switcher';
import { Button } from './ui/button';
import { useLocale } from './locale-provider';
import type { SessionUser } from '@/lib/auth/session';
import type { Role } from '@/lib/domain';

type OrgSummary = {
  tenantId: string;
  name: string;
  role: Role;
  simulated: boolean;
  publicDemo: boolean;
};

export function Onboarding({
  user,
  memberships,
  allowCreateExisting,
}: {
  user: SessionUser;
  memberships: OrgSummary[];
  allowCreateExisting: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [orgName, setOrgName] = useState('');
  const [orgMode, setOrgMode] = useState<'operational' | 'starter'>('operational');
  const [facilityName, setFacilityName] = useState('');
  const [facilityCode, setFacilityCode] = useState('HUB');
  const [storageCapacity, setStorageCapacity] = useState('12000');
  const [coldStorage, setColdStorage] = useState(true);
  const [includeStarterCatalog, setIncludeStarterCatalog] = useState(true);
  const [inviteCode, setInviteCode] = useState('');

  async function postOnboarding(payload: Record<string, unknown>) {
    setBusy(true);
    setError('');
    try {
      const s = await fetch('/api/auth/session').then((r) => r.json());
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': s.csrf },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(json.message || t('onboarding.requestFailed'));
      router.replace('/workspace');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('onboarding.requestFailed'));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      const s = await fetch('/api/auth/session').then((r) => r.json());
      await fetch('/api/auth/session', {
        method: 'DELETE',
        headers: { 'x-csrf-token': s.csrf },
      });
      const { firebaseClient } = await import('@/lib/auth/client');
      const { signOut: fbSignOut } = await import('firebase/auth');
      await fbSignOut(await firebaseClient());
      router.replace('/login');
      router.refresh();
    } catch {
      setError(t('onboarding.signOutFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="access-page onboarding-shell">
      <div className="onboarding-topbar">
        <Brand />
        <div className="onboarding-top-actions">
          <LanguageSwitcher />
          <Button variant="ghost" disabled={busy} onClick={signOut}>
            <LogOut size={16} />
            {t('workspace.signOutSecurely')}
          </Button>
        </div>
      </div>

      <section className="onboarding-hero">
        <div className="onboarding-user-pill">
          <ShieldCheck size={16} />
          <span>
            {user.displayName} ({user.email})
          </span>
        </div>
        <h1>{t('onboarding.welcomeTitle')}</h1>
        <p>{t('onboarding.welcomeSubtitle')}</p>
        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}
      </section>

      {memberships.length > 0 && allowCreateExisting && (
        <section className="panel onboarding-existing">
          <div className="panel-header">
            <div>
              <h2>{t('onboarding.yourOrganizations')}</h2>
              <p>{t('onboarding.switchOrCreate')}</p>
            </div>
          </div>
          <div className="panel-content onboarding-org-list">
            {memberships.map((m) => (
              <button
                key={m.tenantId}
                type="button"
                className="onboarding-org-item"
                disabled={busy}
                onClick={() => postOnboarding({ action: 'switch', tenantId: m.tenantId })}
              >
                <div>
                  <strong>{m.name}</strong>
                  <span>
                    {m.role} · {m.simulated ? t('onboarding.starterMode') : t('onboarding.liveMode')}
                  </span>
                </div>
                <CheckCircle2 size={18} />
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="onboarding-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>
                <Building2 size={18} /> {t('onboarding.createOrganizationTitle')}
              </h2>
              <p>{t('onboarding.createOrganizationDesc')}</p>
            </div>
          </div>
          <form
            className="panel-content onboarding-form"
            onSubmit={(e) => {
              e.preventDefault();
              void postOnboarding({
                action: 'create',
                orgName,
                mode: orgMode,
                facilityName: facilityName || undefined,
                facilityCode: facilityCode || 'HUB',
                storageCapacity: Number(storageCapacity) || 12000,
                coldStorage,
                includeStarterCatalog,
              });
            }}
          >
            <label className="field-block">
              <span>{t('onboarding.orgNameLabel')}</span>
              <input
                required
                minLength={2}
                maxLength={80}
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder={t('onboarding.orgNamePlaceholder')}
              />
            </label>

            <div className="onboarding-mode-group" role="radiogroup" aria-label={t('onboarding.networkModeLabel')}>
              <button
                type="button"
                role="radio"
                aria-checked={orgMode === 'operational'}
                className={`mode-choice ${orgMode === 'operational' ? 'active' : ''}`}
                onClick={() => setOrgMode('operational')}
              >
                <Hospital size={18} />
                <div>
                  <strong>{t('onboarding.liveMode')}</strong>
                  <small>{t('onboarding.liveModeDesc')}</small>
                </div>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={orgMode === 'starter'}
                className={`mode-choice ${orgMode === 'starter' ? 'active' : ''}`}
                onClick={() => setOrgMode('starter')}
              >
                <FlaskConical size={18} />
                <div>
                  <strong>{t('onboarding.starterMode')}</strong>
                  <small>{t('onboarding.starterModeDesc')}</small>
                </div>
              </button>
            </div>

            {orgMode === 'operational' && (
              <div className="onboarding-subgrid">
                <label className="field-block">
                  <span>{t('onboarding.initialFacilityLabel')}</span>
                  <input
                    value={facilityName}
                    onChange={(e) => setFacilityName(e.target.value)}
                    placeholder={t('onboarding.initialFacilityPlaceholder')}
                  />
                </label>
                <label className="field-block">
                  <span>{t('onboarding.facilityCodeLabel')}</span>
                  <input
                    maxLength={12}
                    value={facilityCode}
                    onChange={(e) => setFacilityCode(e.target.value.toUpperCase())}
                  />
                </label>
                <label className="field-block">
                  <span>{t('onboarding.capacityLabel')}</span>
                  <input
                    type="number"
                    min={100}
                    max={5000000}
                    value={storageCapacity}
                    onChange={(e) => setStorageCapacity(e.target.value)}
                  />
                </label>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={coldStorage}
                    onChange={(e) => setColdStorage(e.target.checked)}
                  />
                  <span>{t('onboarding.coldStorageReady')}</span>
                </label>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={includeStarterCatalog}
                    onChange={(e) => setIncludeStarterCatalog(e.target.checked)}
                  />
                  <span>{t('onboarding.includeStarterCatalog')}</span>
                </label>
              </div>
            )}

            <Button type="submit" disabled={busy || orgName.trim().length < 2}>
              <Plus size={16} />
              {t('onboarding.createOrganizationCta')}
            </Button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>
                <KeyRound size={18} /> {t('onboarding.joinWithInviteTitle')}
              </h2>
              <p>{t('onboarding.joinWithInviteDesc')}</p>
            </div>
          </div>
          <form
            className="panel-content onboarding-form"
            onSubmit={(e) => {
              e.preventDefault();
              void postOnboarding({ action: 'join', code: inviteCode });
            }}
          >
            <label className="field-block">
              <span>{t('onboarding.inviteCodeLabel')}</span>
              <input
                required
                minLength={4}
                maxLength={32}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="MB-XXXX-XXXX"
              />
            </label>
            <p className="caption">{t('onboarding.inviteHint')}</p>
            <Button type="submit" variant="secondary" disabled={busy || inviteCode.trim().length < 4}>
              <Sparkles size={16} />
              {t('onboarding.joinOrganizationCta')}
            </Button>
          </form>
          <div className="panel-footer-links">
            <Link className="btn btn-ghost" href="/demo">
              {t('access.exploreReadOnlyDemo')}
            </Link>
            <Link className="btn btn-ghost" href="/lab">
              {t('workspace.openBrowserRehearsal')}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
