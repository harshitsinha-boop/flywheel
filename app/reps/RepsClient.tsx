'use client';
import { CAlert, CCard, CCardBody, CCol, CRow } from '@coreui/react';
import type { RepStat } from '@/lib/flywheel';
import { DataTable, type Column } from '@/components/DataTable';
import { ChartCard } from '@/components/ChartCard';
import { Explain } from '@/components/ExplainTooltip';
import { useMoney } from '@/components/Currency';
import { EmptyState } from '@/components/EmptyState';

const lab = (s: string | null) => (s ?? '–').replace(/_/g, ' ');

export function RepsClient({ reps, routing }: { reps: RepStat[]; routing: { n: number; uplift: number; moved: number } | null }) {
  const { fmt } = useMoney();
  if (!reps.length) return <CCard><CCardBody><EmptyState title="No reps" text="Load the demo data from the Home page." /></CCardBody></CCard>;
  const cols: Column<RepStat>[] = [
    { key: 'name', header: 'Rep' },
    { key: 'deals', header: 'Signed', align: 'end' },
    { key: 'smoothed', header: <Explain term="smoothing">Activation (smoothed)</Explain>, align: 'end', render: (r) => `${(r.smoothed * 100).toFixed(0)}%` },
    { key: 'act_rate', header: 'Raw activation', align: 'end', render: (r) => `${(r.act_rate * 100).toFixed(0)}% (n=${r.observable})` },
    { key: 'repeat_rate', header: 'Repeat sellers', align: 'end', render: (r) => `${(r.repeat_rate * 100).toFixed(0)}%` },
    { key: 'gmv_brl', header: 'GMV signed', align: 'end', render: (r) => fmt(r.gmv_brl) },
    { key: 'median_days', header: 'Median days to 1st sale', align: 'end', render: (r) => r.median_days ?? '–' },
    { key: 'coach', header: 'Coaching note', sortable: false, value: () => '', render: (r) => <span className="small">{note(r)}</span> },
  ];
  const note = (r: RepStat) => r.deals < 15 ? 'Small sample: do not judge yet.' : `Strongest with ${lab(r.best_lead_type)} leads${r.worst_lead_type ? `; coach on ${lab(r.worst_lead_type)}` : ''}.`;
  return (
    <>
      <h1 className="h3">Reps</h1>
      <p className="text-body-secondary">Ranked by <Explain term="smoothing">smoothed</Explain> activation, so small samples don&apos;t dominate. Win rate per rep is not available: Olist records the rep only after a deal is won.</p>
      {routing && <CAlert color="info" className="small"><b>Routing what-if (counterfactual estimate):</b> re-assigning {routing.moved} of {routing.n} partners to the rep with the best smoothed record for their lead type would lift activation by about {(routing.uplift * 100).toFixed(1)} points. It is a model-based estimate that picks the best of several noisy rep rates, so it is optimistic, and when checked against what actually happened on later deals it was not supported (see Evals). Treat routing as a hypothesis to test with a proper experiment.</CAlert>}
      <CRow className="g-3 mb-4"><CCol><ChartCard title="Activation by rep" subtitle="Smoothed % of signed partners selling within 90 days" data={{ labels: reps.map((r) => r.name), datasets: [{ label: '% activated', data: reps.map((r) => +(r.smoothed * 100).toFixed(1)), backgroundColor: '#321fdb' }] }} /></CCol></CRow>
      <CCard><CCardBody><DataTable columns={cols} rows={reps} rowKey={(r) => r.sr_id} defaultSort={{ key: 'smoothed', dir: 'desc' }} /></CCardBody></CCard>
    </>
  );
}
