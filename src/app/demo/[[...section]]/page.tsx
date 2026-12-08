import { Workspace } from '@/components/workspace';
import { publicDemo } from '@/lib/services/workspace';
export const dynamic = 'force-dynamic';
export default async function Demo({ params }: { params: Promise<{ section?: string[] }> }) {
  return (
    <Workspace
      initial={await publicDemo()}
      mode="demo"
      initialSection={(await params).section?.[0]}
    />
  );
}
