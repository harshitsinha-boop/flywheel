import { headline, listEvals } from '@/lib/flywheel';
import { HomeClient } from './HomeClient';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [kpi, evals] = await Promise.all([headline().catch(() => null), listEvals().catch(() => [])]);
  return <HomeClient kpi={kpi} headline={evals.filter((e) => e.headline)} />;
}
