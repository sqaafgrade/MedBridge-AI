import { redirect } from 'next/navigation';
import { Workspace } from '@/components/workspace';
import { listUserMemberships, requireActor } from '@/lib/auth/session';
import { loadActorWorkspace } from '@/lib/services/workspace';
import { AppError } from '@/lib/services/errors';
export const dynamic = 'force-dynamic';
export default async function Operational({ params }: { params: Promise<{ section?: string[] }> }) {
  let actor;
  try {
    actor = await requireActor();
  } catch (e) {
    if (e instanceof AppError && e.code === 'UNASSIGNED') redirect('/access');
    redirect('/login');
  }
  let initial;
  let organizations;
  try {
    [initial, organizations] = await Promise.all([
      loadActorWorkspace(actor),
      listUserMemberships(actor.uid),
    ]);
  } catch {
    throw new AppError('SERVICE_UNAVAILABLE', 'Workspace data is temporarily unavailable.', 503);
  }
  return (
    <Workspace
      initial={initial}
      mode="operational"
      actor={actor}
      organizations={organizations}
      initialSection={(await params).section?.[0]}
    />
  );
}
