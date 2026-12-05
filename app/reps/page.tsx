import { repStats } from '@/lib/flywheel';
import { query } from '@/lib/db';
import { RepsClient } from './RepsClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reps' };

export default async function RepsPage() {
  const reps = await repStats().catch(() => []);
  const r = await query<any>('SELECT count(*) n, avg(uplift) u, sum(CASE WHEN actual_sr <> recommended_sr THEN 1 ELSE 0 END) moved FROM routing').catch(() => []);
  return <RepsClient reps={reps} routing={r[0] ? { n: Number(r[0].n), uplift: Number(r[0].u), moved: Number(r[0].moved) } : null} />;
}
