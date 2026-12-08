import { Landing } from '@/components/landing';
import { publicDemo } from '@/lib/services/workspace';
export const dynamic = 'force-dynamic';
export default async function Home() {
  return <Landing data={await publicDemo()} />;
}
