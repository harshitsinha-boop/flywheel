import { partnersBoard } from '@/lib/flywheel';
import { PartnersClient } from './PartnersClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Onboarding board' };

export default async function PartnersPage() {
  return <PartnersClient partners={await partnersBoard().catch(() => [])} />;
}
