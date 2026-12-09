import type { Metadata } from 'next';
import { headline, listEvals } from '@/lib/flywheel';
import { HomeClient } from './HomeClient';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Overview' };

export default async function Overview() {
  const [kpi, evals] = await Promise.all([headline().catch(() => null), listEvals().catch(() => [])]);
  return <HomeClient kpi={kpi} headline={evals.filter((e) => e.headline)} />;
}
