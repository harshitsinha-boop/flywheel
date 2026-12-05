'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CAlert, CButton, CCard, CCardBody, CFormSelect, COffcanvas, COffcanvasBody, COffcanvasHeader, COffcanvasTitle, CCloseButton } from '@coreui/react';
import type { LeadRow } from '@/lib/flywheel';
import { DataTable, type Column } from '@/components/DataTable';
import { Explain } from '@/components/ExplainTooltip';
import { StatusPill } from '@/components/StatusPill';
import { WhyPanel } from '@/components/WhyPanel';
import { SendPanel } from '@/components/SendPanel';
import { useSendToast } from '@/components/OutboxToast';
import { EmptyState } from '@/components/EmptyState';

const tone = (s: number) => (s >= 0.15 ? 'good' : s >= 0.08 ? 'warn' : 'neutral') as 'good' | 'warn' | 'neutral';
const STATE_LABEL: Record<string, string> = { not_started: 'Not started', d0_sent: 'Day 0 sent', d3_sent: 'Day 3 sent', d7_sent: 'Day 7 sent', booked: 'Booked', replied: 'Replied', closed: 'Closed' };

export function LeadsClient({ leads, reps, hasCal }: { leads: LeadRow[]; reps: { sr_id: string; name: string }[]; hasCal: boolean }) {
  const router = useRouter();
  const toast = useSendToast();
  const [why, setWhy] = useState<LeadRow | null>(null);
  const [sel, setSel] = useState<LeadRow | null>(null);
  const [sr, setSr] = useState('');

  if (!leads.length) return <CCard><CCardBody><EmptyState title="No leads in the inbox" text="Load the demo data from the Home page." /></CCardBody></CCard>;

  const assign = async (l: LeadRow, id: string) => {
    await fetch('/api/leads/assign', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mql_id: l.mql_id, sr_id: id }) });
    toast(`Assigned to ${reps.find((r) => r.sr_id === id)?.name ?? 'rep'}`); router.refresh();
  };
  const cols: Column<LeadRow>[] = [
    { key: 'win_score', header: <Explain term="win score">Win score</Explain>, align: 'center', render: (l) => <StatusPill tone={tone(l.win_score)}>{(l.win_score * 100).toFixed(0)}%</StatusPill> },
    { key: 'origin', header: 'Origin', render: (l) => l.origin.replace(/_/g, ' ') },
    { key: 'first_contact_date', header: 'First contact' },
    { key: 'sr_name', header: 'Recommended rep', render: (l) => <span title={l.rep_why}>{l.sr_name}{l.assigned && <span className="ms-1 badge bg-success">assigned</span>}</span> },
    { key: 'state', header: 'Sequence', render: (l) => STATE_LABEL[l.state] ?? l.state },
    { key: 'act', header: '', sortable: false, value: () => '', render: (l) => (
      <span className="d-flex gap-1">
        <CButton size="sm" color="primary" variant="outline" onClick={() => setWhy(l)} aria-label="Why this win score?">Why?</CButton>
        <CButton size="sm" color="success" onClick={() => { setSel(l); setSr(l.sr_id); }}>✨ Message</CButton>
      </span>
    ) },
  ];
  return (
    <>
      <h1 className="h3">Lead inbox</h1>
      <p className="text-body-secondary">The 60 newest leads that have not signed, ranked by <Explain term="win score">win score</Explain>. The score is modest on purpose: at first contact we only know where the lead came from. {!hasCal && <span className="small">(Set <code>CAL_LINK</code> to add a booking link to every message.)</span>}</p>
      <CAlert color="secondary" className="py-2 small">Messages go to <b>my own WhatsApp and inbox</b>, standing in for the partner. In mock mode they land in the Outbox on /automations.</CAlert>
      <CCard><CCardBody><DataTable columns={cols} rows={leads} rowKey={(l) => l.mql_id} defaultSort={{ key: 'win_score', dir: 'desc' }} /></CCardBody></CCard>
      <WhyPanel open={!!why} onClose={() => setWhy(null)} title={why ? `lead ${why.mql_id.slice(0, 6)}` : ''} value={why ? `Win score ${(why.win_score * 100).toFixed(0)}%` : undefined} drivers={why ? [...why.why, why.rep_why] : []} basedOn={why ? ['origin', 'landing page', 'first-contact date (known at MQL time only)'] : undefined} />
      <COffcanvas placement="end" visible={!!sel} onHide={() => setSel(null)} style={{ width: 'min(560px,100vw)' }} aria-label="Outreach">
        <COffcanvasHeader><COffcanvasTitle>Outreach · {sel?.origin.replace(/_/g, ' ')}</COffcanvasTitle><CCloseButton className="text-reset" onClick={() => setSel(null)} /></COffcanvasHeader>
        <COffcanvasBody>
          {sel && (
            <>
              <div className="small text-body-secondary mb-2">{sel.rep_why}</div>
              <div className="d-flex gap-2 mb-3"><CFormSelect size="sm" value={sr} onChange={(e) => setSr(e.target.value)} aria-label="Rep">{reps.map((r) => <option key={r.sr_id} value={r.sr_id}>{r.name}</option>)}</CFormSelect><CButton size="sm" color="primary" onClick={() => assign(sel, sr)}>Assign</CButton></div>
              <SendPanel key={sel.mql_id} type="lead" id={sel.mql_id} steps={[0, 3, 7]} defaultStep={0} title={`First message to lead ${sel.mql_id.slice(0, 6)}`} />
            </>
          )}
        </COffcanvasBody>
      </COffcanvas>
    </>
  );
}
