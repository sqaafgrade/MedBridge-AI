import { redirect } from 'next/navigation';
import { Onboarding } from '@/components/onboarding';
import { listUserMemberships, requireSessionUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function Access({
  searchParams,
}: {
  searchParams: Promise<{ create?: string }>;
}) {
  let user;
  try {
    user = await requireSessionUser();
  } catch {
    redirect('/login');
  }
  const [memberships, params] = await Promise.all([
    listUserMemberships(user.uid),
    searchParams,
  ]);
  const allowCreateExisting = params.create === '1';
  if (memberships.length > 0 && !allowCreateExisting) {
    redirect('/workspace');
  }
  return (
    <Onboarding
      user={user}
      memberships={memberships}
      allowCreateExisting={allowCreateExisting}
    />
  );
}
