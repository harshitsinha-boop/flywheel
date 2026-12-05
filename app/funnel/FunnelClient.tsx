'use client';
import { CAlert, CCard, CCardBody, CCol, CRow } from '@coreui/react';
import type { Callout, FunnelRow } from '@/lib/flywheel';
import { ChartCard } from '@/components/ChartCard';
import { DataTable, type Column } from '@/components/DataTable';
import { Explain } from '@/components/ExplainTooltip';
import { EmptyState } from '@/components/EmptyState';

const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : '–');
const label = (s: string) => s.replace(/_/g, ' ');

export function FunnelClient({ rows, callouts }: { rows: FunnelRow[]; callouts: Callout[] }) {
  const all = rows.find((r) => r.dimension === 'overall');
  if (!all) return <CCard><CCardBody><EmptyState title="No funnel data" text="Load the demo data from the Home page." /></CCardBody></CCard>;
  const steps = [
    { name: 'Leads (MQLs)', n: all.mqls, base: all.mqls, of: 'leads' },
    { name: 'Signed (won)', n: all.won, base: all.mqls, of: 'leads' },
    { name: 'First sale ≤ 90 days', n: all.activated, base: all.won, of: 'signed' },
    { name: 'Repeat (3+ orders)', n: all.repeat, base: all.won, of: 'signed' },
  ];
  const origin = rows.filter((r) => r.dimension === 'origin' && r.mqls >= 60).sort((a, b) => b.mqls - a.mqls);
  const seg = rows.filter((r) => r.dimension === 'segment' && r.won >= 15).sort((a, b) => b.won - a.won);
  const month = rows.filter((r) => r.dimension === 'month').sort((a, b) => a.key.localeCompare(b.key));
  const pages = rows.filter((r) => r.dimension === 'landing_page').map((r) => ({ ...r, rate: r.won / r.mqls })).sort((a, b) => b.mqls - a.mqls);
  const cols: Column<FunnelRow>[] = [
    { key: 'key', header: 'Landing page', render: (r) => <code>{r.key.slice(0, 8)}</code> },
    { key: 'mqls', header: 'Leads', align: 'end' },
    { key: 'won', header: 'Signed', align: 'end' },
    { key: 'rate', header: 'Lead → signed', align: 'end', value: (r) => r.won / r.mqls, render: (r) => pct(r.won, r.mqls) },
    { key: 'act', header: 'Signed → sold', align: 'end', value: (r) => (r.won ? r.activated / r.won : 0), render: (r) => pct(r.activated, r.won) },
  ];
  return (
    <>
      <h1 className="h3">Funnel: where do we lose partners?</h1>
      <p className="text-body-secondary">Real Olist data. A <Explain term="mql">lead</Explain> becomes a signed partner, then ideally an activated one (<Explain term="activation">first sale within 90 days</Explain>).</p>
      {callouts.map((c, i) => <CAlert key={i} color={c.tone} className="py-2">{c.text}</CAlert>)}
      <CCard className="mb-4" data-tour="funnel-steps"><CCardBody>
        {steps.map((s) => (
          <div key={s.name} className="mb-3">
            <div className="d-flex justify-content-between small"><b>{s.name}</b><span>{s.n.toLocaleString()} · {pct(s.n, s.base)} of {s.of}</span></div>
            <div className="progress" style={{ height: 22 }} role="img" aria-label={`${s.name}: ${s.n}`}><div className="progress-bar" style={{ width: `${Math.max(1.5, (s.n / all.mqls) * 100)}%` }} /></div>
          </div>
        ))}
        <div className="small text-body-secondary">Median time from signing to first sale: <b>{all.median_days ?? '–'} days</b>. Bars are scaled to total leads.</div>
      </CCardBody></CCard>
      <CRow className="g-3 mb-4">
        <CCol lg={6}><ChartCard title="Lead → signed, by origin" subtitle="% of leads from each source that signed" data={{ labels: origin.map((o) => label(o.key)), datasets: [{ label: '% signed', data: origin.map((o) => +((o.won / o.mqls) * 100).toFixed(1)), backgroundColor: '#321fdb' }] }} /></CCol>
        <CCol lg={6}><ChartCard title="Signed → sold in 90 days, by origin" subtitle="% of signed partners with a first sale" data={{ labels: origin.map((o) => label(o.key)), datasets: [{ label: '% activated', data: origin.map((o) => +(o.won ? (o.activated / o.won) * 100 : 0).toFixed(1)), backgroundColor: '#f9b115' }] }} /></CCol>
        <CCol lg={6}><ChartCard type="line" title="Leads and signings by month" data={{ labels: month.map((m) => m.key), datasets: [{ label: 'Leads', data: month.map((m) => m.mqls), borderColor: '#321fdb' }, { label: 'Signed', data: month.map((m) => m.won), borderColor: '#2eb85c' }] }} /></CCol>
        <CCol lg={6}><ChartCard title="Sold in 90 days, by segment" subtitle="Segments with 15+ signed partners" data={{ labels: seg.map((s) => label(s.key)), datasets: [{ label: '% activated', data: seg.map((s) => +(s.won ? (s.activated / s.won) * 100 : 0).toFixed(1)), backgroundColor: '#e55353' }] }} options={{ indexAxis: 'y' }} /></CCol>
      </CRow>
      <CCard className="mb-4"><CCardBody><h2 className="h5">Landing pages (40+ leads)</h2><DataTable columns={cols} rows={pages} rowKey={(r) => r.key} defaultSort={{ key: 'rate', dir: 'desc' }} /></CCardBody></CCard>
      <p className="small text-body-secondary">Caveat: only 45% of signed partners appear in the public orders sample, so “signed → sold” is a floor, not a precise rate.</p>
    </>
  );
}
