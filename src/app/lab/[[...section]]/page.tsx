import { Workspace } from '@/components/workspace';
import { publicDemo } from '@/lib/services/workspace';
export const dynamic = 'force-dynamic';
export default async function Lab({ params }: { params: Promise<{ section?: string[] }> }) {
  return (
    <Workspace
      initial={await publicDemo()}
      mode="lab"
      initialSection={(await params).section?.[0]}
    />
  );
}
