import { CCard, CCardBody } from '@coreui/react';
import { listEvals } from '@/lib/queries';
import { EvalsTable } from '@/components/EvalsTable';
import { EvalsEmpty } from './EvalsEmpty';
import { aiMode } from '@/lib/ai';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Evals' };

export default async function EvalsPage() {
  const rows = await listEvals().catch(() => []);
  return (
    <>
      <h1 className="h3">Evals – how well does it actually work?</h1>
      <p className="text-body-secondary">Every number on the home page comes from this table. Evals are repeatable tests: re-run them any time with <code>npm run eval</code>.
        Last run: {rows[0] ? new Date(rows[0].run_at).toUTCString() : 'never'} · AI mode: <b>{aiMode()}</b></p>
      <CCard><CCardBody>{rows.length ? <EvalsTable rows={rows} /> : <EvalsEmpty />}</CCardBody></CCard>
      <p className="small text-body-secondary mt-3">Honest caveats: lead and activation models are scored on a time-based hold-out (later leads and deals than the training data), but the data is one marketplace in Brazil over about a year. Only 45% of won deals appear in the public orders sample, so activation labels are noisy. The routing uplift is a counterfactual estimate, not a measured outcome. A metric marked below target is a real miss: targets were set from what the use case needs, not tuned to results.</p>
    </>
  );
}
