'use client';
import { useRouter } from 'next/navigation';
import { CButton, CCard, CCardBody, CCol, CRow } from '@coreui/react';
import { DataTable, type Column } from '@/components/DataTable';
import { KpiCard } from '@/components/KpiCard';
import { useSendToast } from '@/components/OutboxToast';
import { EmptyState } from '@/components/EmptyState';

const STATES = ['not_started', 'd0_sent', 'd3_sent', 'd7_sent', 'd14_sent', 'replied', 'booked', 'closed'];
const fmt = (s: string | null) => (s ? new Date(s).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '–');

export function SequencesClient({ data }: { data: any }) {
  const router = useRouter();
  const toast = useSendToast();
  if (!data) return <CCard><CCardBody><EmptyState title="No sequences" text="Load the demo data from the Home page." /></CCardBody></CCard>;
  const mark = async (r: any, state: string) => {
    await fetch('/api/sequences/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entity_type: r.entity_type, entity_id: r.entity_id, state }) });
    toast(`Marked ${state}`); router.refresh();
  };
  const cols: Column<any>[] = [
    { key: 'entity_type', header: 'Type' },
    { key: 'entity_id', header: 'ID', render: (r) => <code>{r.entity_id.slice(0, 8)}</code> },
    { key: 'state', header: 'Step', render: (r) => r.state.replace(/_/g, ' ') },
    { key: 'last_touch_at', header: 'Last touch', value: (r) => r.last_touch_at ?? '', render: (r) => fmt(r.last_touch_at) },
    { key: 'next_touch_at', header: 'Next touch', value: (r) => r.next_touch_at ?? '', render: (r) => fmt(r.next_touch_at) },
    { key: 'act', header: 'Outcome', sortable: false, value: () => '', render: (r) => <span className="d-flex gap-1"><CButton size="sm" color="secondary" variant="outline" onClick={() => mark(r, 'replied')}>Replied</CButton><CButton size="sm" color="success" variant="outline" onClick={() => mark(r, 'booked')}>Booked</CButton></span> },
  ];
  return (
    <>
      <h1 className="h3">Sequences</h1>
      <p className="text-body-secondary">Every lead and partner moves through <code>not started → day 0 → day 3 → day 7 → booked / replied / closed</code>. Send from the Lead inbox or the Onboarding board and the step updates here. Replies are marked by hand for now; inbound WhatsApp is the stretch goal.</p>
      <CRow className="g-3 mb-4">{STATES.filter((s) => data.counts[s]).map((s) => <CCol xs={6} md={3} key={s}><KpiCard label={s.replace(/_/g, ' ')} value={data.counts[s]} /></CCol>)}</CRow>
      <CCard className="mb-4"><CCardBody><DataTable columns={cols} rows={data.rows} rowKey={(r) => `${r.entity_type}:${r.entity_id}`} filter={{ label: 'steps', value: (r) => r.state }} defaultSort={{ key: 'last_touch_at', dir: 'desc' }} /></CCardBody></CCard>
      <CCard><CCardBody><h2 className="h6">Latest touches</h2>{data.touches.length ? <ul className="small mb-0">{data.touches.map((t: any, i: number) => <li key={i}>{fmt(t.created_at)} · {t.entity_type} <code>{t.entity_id.slice(0, 8)}</code> · day {t.step} · {t.channel} · {t.status}</li>)}</ul> : <span className="small text-body-secondary">Nothing sent yet.</span>}</CCardBody></CCard>
    </>
  );
}
