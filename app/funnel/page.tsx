import { funnelCallouts, funnelRows } from '@/lib/flywheel';
import { FunnelClient } from './FunnelClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Funnel' };

export default async function FunnelPage() {
  const rows = await funnelRows().catch(() => []);
  return <FunnelClient rows={rows} callouts={funnelCallouts(rows)} />;
}
