import { sequencesList } from '@/lib/flywheel';
import { SequencesClient } from './SequencesClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sequences' };

export default async function SequencesPage() {
  const s = await sequencesList().catch(() => null);
  return <SequencesClient data={s} />;
}
