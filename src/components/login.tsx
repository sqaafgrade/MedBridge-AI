'use client';
import { LanguageSwitcher } from './language-switcher';
import { useLocale } from '@/components/locale-provider';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { firebaseClient } from '@/lib/auth/client';
import { Brand } from './brand';
import { GoogleMark } from './landing';
import { Button } from './ui/button';
import { ShieldCheck, LoaderCircle } from 'lucide-react';
const subscribe = () => () => {};
export function Login() {
  const { t, display } = useLocale();

  const router = useRouter();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const establish = useCallback(
    async (token: string) => {
      const s = await fetch('/api/auth/session').then((r) => r.json());
      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': s.csrf },
        body: JSON.stringify({ idToken: token }),
      });
      if (!response.ok) throw Error((await response.json()).message);
      router.replace('/workspace');
      router.refresh();
    },
    [router],
  );
  useEffect(() => {
    let active = true;
    if (process.env.NEXT_PUBLIC_FIREBASE_API_KEY)
      firebaseClient()
        .then(async (auth) => {
          const result = await getRedirectResult(auth);
          if (result && active) {
            setBusy(true);
            await establish(await result.user.getIdToken());
          }
        })
        .catch((e) => {
          if (active) setError(e instanceof Error ? e.message : 'Sign-in could not be completed.');
        })
        .finally(() => {
          if (active) setBusy(false);
        });
    return () => {
      active = false;
    };
  }, [establish]);
  async function signIn() {
    setBusy(true);
    setError('');
    try {
      if (!navigator.onLine) throw Error(t('login.youAppearToBeOfflineReconnectAndTryAgain'));
      const auth = await firebaseClient(),
        provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        const result = await signInWithPopup(auth, provider);
        await establish(await result.user.getIdToken());
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (
          code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment'
        ) {
          await signInWithRedirect(auth, provider);
          return;
        }
        if (code === 'auth/popup-closed-by-user')
          throw Error(t('login.signInWasCancelledYouCanTryAgain'));
        if (code === 'auth/unauthorized-domain')
          throw Error(t('login.thisDomainIsNotAuthorizedForGoogleSignIn'));
        throw e;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('login.googleSignInFailedPleaseRetry'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <div className="login-story">
        <Brand />
        <div>
          <span className="eyebrow">{t('login.aClearerViewOfWhatComesNext')}</span>
          <h1>
            {t('login.betterBalance')}
            <br />
            {t('login.betterPrepared')}
          </h1>
          <p>{t('login.supplyIntelligenceThatConnectsYourHealthcareNetworkWithEvidence')}</p>
          <div className="login-lines">
            <i />
            <i />
            <i />
          </div>
        </div>
        <small>{t('login.predictShortagesPreventWasteProtectLives')}</small>
      </div>
      <div className="login-form">
        <LanguageSwitcher />
        <Link href="/" className="text-link">
          {t('login.backToMedbridgeAi')}
        </Link>
        <div>
          <span className="eyebrow">{t('login.yourNetworkConnected')}</span>
          <h2>{t('login.welcomeToMedbridge')}</h2>
          <p>{t('login.signInWithYourAuthorizedGoogleAccountToAccess')}</p>
          <Button
            className="google-login"
            variant="secondary"
            onClick={signIn}
            disabled={busy || !ready}
          >
            {busy ? <LoaderCircle className="spin" size={18} /> : <GoogleMark />}
            {!ready
              ? t('login.preparingSignIn')
              : busy
                ? t('login.verifyingYourSession')
                : t('landing.continueWithGoogle')}
          </Button>
          {error && (
            <div className="feedback error" role="alert">
              {error.includes('auth/network-request-failed')
                ? t('auth.network')
                : error.startsWith('Firebase:')
                  ? t('auth.generic')
                  : display(error)}
            </div>
          )}
          <p className="caption">
            <ShieldCheck size={16} /> {t('login.accessIsBasedOnAnExplicitlyAssignedRoleGoogle')}
          </p>
          <div className="login-demo">
            <strong>{t('login.hereToExplore')}</strong>
            <p>{t('login.openTheReadOnlySyntheticWorkspaceOrRunA')}</p>
            <div>
              <Link className="text-link" href="/demo">
                {t('landing.exploreDemo')}
              </Link>
              <Link className="text-link" href="/lab">
                {t('login.runRehearsal')}
              </Link>
            </div>
          </div>
        </div>
        <p className="caption">{t('login.supplyChainDecisionSupportOnlyNoPatientDataOr')}</p>
      </div>
    </main>
  );
}
