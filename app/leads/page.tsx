import { leadInbox, repStats } from '@/lib/flywheel';
import { calLink } from '@/lib/outreach';
import { LeadsClient } from './LeadsClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Lead inbox' };

export default async function LeadsPage() {
  const [leads, reps] = await Promise.all([leadInbox().catch(() => []), repStats().catch(() => [])]);
  return <LeadsClient leads={leads} reps={reps.map((r) => ({ sr_id: r.sr_id, name: r.name }))} hasCal={!!calLink()} />;
}
