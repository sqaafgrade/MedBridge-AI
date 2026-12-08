'use client';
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
      if (!navigator.onLine) throw Error('You appear to be offline. Reconnect and try again.');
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
          throw Error('Sign-in was cancelled. You can try again.');
        if (code === 'auth/unauthorized-domain')
          throw Error(
            'This domain is not authorized for Google sign-in. Contact your administrator.',
          );
        throw e;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Google sign-in failed. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <div className="login-story">
        <Brand />
        <div>
          <span className="eyebrow">A CLEARER VIEW OF WHAT COMES NEXT</span>
          <h1>
            Better balance.
            <br />
            Better prepared.
          </h1>
          <p>
            Supply intelligence that connects your healthcare network, with evidence behind every
            recommendation.
          </p>
          <div className="login-lines">
            <i />
            <i />
            <i />
          </div>
        </div>
        <small>Predict Shortages. Prevent Waste. Protect Lives.</small>
      </div>
      <div className="login-form">
        <Link href="/" className="text-link">
          Back to MedBridge AI
        </Link>
        <div>
          <span className="eyebrow">YOUR NETWORK, CONNECTED</span>
          <h2>Welcome to MedBridge.</h2>
          <p>
            Sign in with your authorized Google account to access your organization’s workspace.
          </p>
          <Button
            className="google-login"
            variant="secondary"
            onClick={signIn}
            disabled={busy || !ready}
          >
            {busy ? <LoaderCircle className="spin" size={18} /> : <GoogleMark />}
            {!ready
              ? 'Preparing sign-in…'
              : busy
                ? 'Verifying your session…'
                : 'Continue with Google'}
          </Button>
          {error && (
            <div className="feedback error" role="alert">
              {error}
            </div>
          )}
          <p className="caption">
            <ShieldCheck size={16} /> Access is based on an explicitly assigned role. Google sign-in
            alone does not grant workspace access.
          </p>
          <div className="login-demo">
            <strong>Here to explore?</strong>
            <p>Open the read-only synthetic workspace or run a disposable browser rehearsal.</p>
            <div>
              <Link className="text-link" href="/demo">
                Explore demo
              </Link>
              <Link className="text-link" href="/lab">
                Run rehearsal
              </Link>
            </div>
          </div>
        </div>
        <p className="caption">
          Supply-chain decision support only. No patient data or clinical advice.
        </p>
      </div>
    </main>
  );
}
