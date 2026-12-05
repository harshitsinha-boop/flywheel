import { economics } from '@/lib/flywheel';
import { EconomicsClient } from './EconomicsClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Programme economics' };

export default async function EconomicsPage() {
  return <EconomicsClient data={await economics().catch(() => null)} />;
}
