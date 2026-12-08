import Link from 'next/link';
import { Brand } from '@/components/brand';
export default function Access() {
  return (
    <main className="access-page">
      <Brand />
      <h1>Your account needs workspace access.</h1>
      <p>
        An administrator must explicitly provision your Google Firebase UID, organization membership
        and facility scope. Signing in never grants automatic administrative privileges.
      </p>
      <p>
        Ask your organization’s coordinator to follow the access provisioning instructions in the
        deployment guide.
      </p>
      <div className="hero-actions">
        <Link className="btn btn-primary" href="/demo">
          Explore read-only demo
        </Link>
        <Link className="btn btn-secondary" href="/login">
          Use another account
        </Link>
      </div>
    </main>
  );
}
