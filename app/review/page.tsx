import { buildWeeklyReview } from '@/lib/review';
import { ReviewClient } from './ReviewClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Weekly review' };

export default async function ReviewPage() {
  const r = await buildWeeklyReview().catch((e) => ({ error: (e as Error).message }));
  return <ReviewClient data={r as any} />;
}
