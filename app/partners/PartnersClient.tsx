'use client';
import { useEffect, useState } from 'react';
import { CBadge, CCard, CCardBody, CCloseButton, CCol, CFormSelect, COffcanvas, COffcanvasBody, COffcanvasHeader, COffcanvasTitle, CRow } from '@coreui/react';
import { STAGES } from '@/lib/stages';
import type { PartnerRow } from '@/lib/flywheel';
import { ChartCard } from '@/components/ChartCard';
import { Explain } from '@/components/ExplainTooltip';
import { SendPanel } from '@/components/SendPanel';
import { StatusPill } from '@/components/StatusPill';
import { useMoney } from '@/components/Currency';
import { EmptyState } from '@/components/EmptyState';

const STAGE_TONE: Record<string, string> = { Signed: 'secondary', 'Catalogue live': 'info', 'First sale': 'primary', Growing: 'success', 'At risk': 'warning', Dormant: 'danger' };
const age = (d: number) => (d >= 90 ? 'danger' : d >= 30 ? 'warning' : 'success');
const lab = (s: string | null) => (s ?? '').replace(/_/g, ' ');

function Detail({ id }: { id: string }) {
  const { fmt } = useMoney();
  const [d, setD] = useState<any>(null);
  useEffect(() => { setD(null); fetch(`/api/partners/${id}`).then((r) => r.json()).then(setD); }, [id]);
  if (!d) return <div className="text-body-secondary">Loading…</div>;
  const p: PartnerRow = d.partner;
  const weekly: Record<string, number> = {};
  for (const x of d.daily) { const m = x.date.slice(0, 7); weekly[m] = (weekly[m] ?? 0) + x.gmv_brl; }
  const months = Object.keys(weekly).sort();
  return (
    <>
      <div className="d-flex gap-2 flex-wrap mb-2"><CBadge color={STAGE_TONE[p.stage]}>{p.stage}</CBadge><span className="small text-body-secondary">{lab(p.business_segment)} · {lab(p.lead_type)} · {p.sr_name}</span></div>
      <CRow className="g-2 mb-3 text-center">
        {[['Days signed', p.days_since_signing], ['Orders', p.orders], ['GMV', fmt(p.gmv_brl)], ['Review ★', p.review_score?.toFixed(1) ?? '–'], ['Late %', p.late_rate === null ? '–' : `${(p.late_rate * 100).toFixed(0)}%`]].map(([k, v]) => (
          <CCol xs={4} key={String(k)}><div className="border rounded p-2"><div className="fw-semibold">{v}</div><div className="small text-body-secondary">{k}</div></div></CCol>
        ))}
      </CRow>
      <div className="small mb-2"><b>Why this stage / score</b><ul className="mb-1">{p.why.map((w) => <li key={w}>{w}</li>)}</ul><span className="text-body-secondary"><Explain term="activation">Activation</Explain> chance: {(p.p_activate * 100).toFixed(0)}%</span></div>
      {months.length > 0 && <div className="mb-3"><ChartCard title="Monthly sales (GMV)" height={140} type="bar" data={{ labels: months, datasets: [{ label: 'GMV', data: months.map((m) => Math.round(weekly[m])), backgroundColor: '#321fdb' }] }} /></div>}
      {d.sentiment.length > 1 && <div className="mb-3"><ChartCard title="Review sentiment by month" subtitle="-1 negative … +1 positive (xlm-roberta, real reviews)" height={140} type="line" data={{ labels: d.sentiment.map((s: any) => s.month), datasets: [{ label: 'Sentiment', data: d.sentiment.map((s: any) => +s.score.toFixed(2)), borderColor: '#2eb85c' }] }} options={{ scales: { y: { min: -1, max: 1 } } }} /></div>}
      {d.themes.length > 0 && <div className="mb-3"><b className="small">Buyer themes</b><div className="d-flex gap-1 flex-wrap mt-1">{d.themes.map((t: any) => <StatusPill key={t.theme} tone={/late|wrong|damaged|never/.test(t.theme) ? 'bad' : 'good'}>{t.theme} ×{t.n}</StatusPill>)}</div></div>}
      {d.reviews.length > 0 && <div className="mb-3"><b className="small">Reviews: Portuguese original → English gloss</b>{d.reviews.slice(0, 4).map((r: any, i: number) => <div key={i} className="border-start ps-2 my-2 small"><div>“{r.text}”</div><div className="text-body-secondary">→ {r.gloss} · {r.stars}★ · {r.sentiment}</div></div>)}<div className="small text-body-secondary">Gloss is the theme description; a full translation arrives with the live Gemini step.</div></div>}
      <hr />
      <SendPanel key={id} type="partner" id={id} steps={[3, 7, 14]} defaultStep={p.days_since_signing >= 14 ? 14 : p.days_since_signing >= 7 ? 7 : 3} title={`Nudge for ${p.partner_id}`} />
      {d.touches.length > 0 && <div className="small mt-3"><b>Recent touches</b><ul>{d.touches.map((t: any, i: number) => <li key={i}>Day {t.step} · {t.channel} · {t.status}</li>)}</ul></div>}
    </>
  );
}

export function PartnersClient({ partners }: { partners: PartnerRow[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [rep, setRep] = useState('');
  if (!partners.length) return <CCard><CCardBody><EmptyState title="No partners" text="Load the demo data from the Home page." /></CCardBody></CCard>;
  const reps = Array.from(new Set(partners.map((p) => p.sr_id)));
  const view = rep ? partners.filter((p) => p.sr_id === rep) : partners;
  return (
    <>
      <h1 className="h3">Onboarding board</h1>
      <p className="text-body-secondary">Every signed partner by stage. Badges show ageing since signing. Stage rules are documented in the README; “Catalogue live” is approximated from the first order. Many <b>Dormant</b> partners may simply be absent from the public orders sample.</p>
      <div className="mb-3 d-flex gap-2 align-items-center"><CFormSelect size="sm" style={{ maxWidth: 220 }} value={rep} onChange={(e) => setRep(e.target.value)} aria-label="Filter by rep"><option value="">All reps</option>{reps.map((r) => <option key={r} value={r}>Rep {r.slice(0, 4).toUpperCase()}</option>)}</CFormSelect></div>
      <div className="d-flex gap-3 pb-3" style={{ overflowX: 'auto' }}>
        {STAGES.map((st) => {
          const col = view.filter((p) => p.stage === st);
          return (
            <div key={st} style={{ minWidth: 250, flex: '0 0 250px' }} data-tour={st === 'At risk' ? 'board' : undefined}>
              <div className="d-flex justify-content-between mb-2"><b><CBadge color={STAGE_TONE[st]}>{st}</CBadge></b><span className="small text-body-secondary">{col.length}</span></div>
              <div style={{ maxHeight: 560, overflowY: 'auto' }}>
                {col.slice(0, 40).map((p) => (
                  <CCard key={p.partner_id} className="mb-2" role="button" tabIndex={0} onClick={() => setOpen(p.partner_id)} onKeyDown={(e) => e.key === 'Enter' && setOpen(p.partner_id)} style={{ cursor: 'pointer' }}>
                    <CCardBody className="p-2 small">
                      <div className="d-flex justify-content-between"><b>{p.partner_id}</b><CBadge color={age(p.days_since_signing)}>{p.days_since_signing}d</CBadge></div>
                      <div className="text-body-secondary">{lab(p.business_segment)} · {lab(p.lead_type)}</div>
                      <div>{p.orders} orders{p.top_negative_theme ? ` · ${p.top_negative_theme}` : ''}</div>
                    </CCardBody>
                  </CCard>
                ))}
                {col.length > 40 && <div className="small text-body-secondary text-center">+{col.length - 40} more</div>}
                {!col.length && <div className="small text-body-secondary">No partners</div>}
              </div>
            </div>
          );
        })}
      </div>
      <COffcanvas placement="end" visible={!!open} onHide={() => setOpen(null)} style={{ width: 'min(620px,100vw)' }} aria-label="Partner 360">
        <COffcanvasHeader><COffcanvasTitle>Partner {open}</COffcanvasTitle><CCloseButton className="text-reset" onClick={() => setOpen(null)} /></COffcanvasHeader>
        <COffcanvasBody>{open && <Detail id={open} />}</COffcanvasBody>
      </COffcanvas>
    </>
  );
}
