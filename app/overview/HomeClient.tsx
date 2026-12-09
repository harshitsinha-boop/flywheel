'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CButton, CCard, CCardBody, CCol, CRow } from '@coreui/react';
import { APP } from '@/app.config';
import type { EvalRow } from '@/lib/flywheel';
import { DataNoteBanner } from '@/components/DataNoteBanner';
import { startTour } from '@/components/GuidedTour';
import { KpiCard } from '@/components/KpiCard';
import { EmptyState } from '@/components/EmptyState';

const STEPS = [
  { href: '/funnel', t: '1 · Find the leak', d: 'Where leads and partners drop out, in plain English.' },
  { href: '/leads', t: '2 · Work the inbox', d: 'Ranked leads, best rep, AI first message, send on WhatsApp + email.' },
  { href: '/partners', t: '3 · Rescue stuck partners', d: 'Kanban by stage; buyer-review themes drive the nudge plan.' },
  { href: '/economics', t: '4 · Prove the payback', d: 'Cohort curves and an editable CAC / payback calculator.' },
];

export function HomeClient({ kpi, headline }: { kpi: { mqls: number; won: number; activated: number; at_risk: number } | null; headline: EvalRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const load = async () => { setBusy(true); await fetch('/api/demo/load', { method: 'POST' }); setBusy(false); router.refresh(); };
  return (
    <>
      <DataNoteBanner />
      <CCard className="hero-card mb-4" data-tour="hero">
        <CCardBody className="p-4">
          <h1 className="h3 mb-1">{APP.name}</h1>
          <p className="mb-3 opacity-75">{APP.tagline}</p>
          <CRow className="g-3 mb-3">
            <CCol md={6} className="hero-step"><small>The problem</small><div>{APP.problem}</div></CCol>
            <CCol md={6} className="hero-step"><small>What this engine does</small><div>{APP.agent}</div></CCol>
          </CRow>
          <div className="hero-step mb-2"><small>The result, in numbers</small></div>
          <CRow className="g-3 mb-4" data-tour="evals">
            {headline.length ? headline.slice(0, 3).map((h) => (
              <CCol sm={4} key={h.metric}><div className="hero-metric"><b>{h.value}{h.unit}</b><span className="small">{h.label}</span></div></CCol>
            )) : <CCol><div className="hero-metric small">No eval results yet: run <code>npm run eval</code>.</div></CCol>}
          </CRow>
          <div className="d-flex gap-2 flex-wrap">
            <CButton color="light" onClick={startTour}>▶ Take the 60-second tour</CButton>
            <Link className="btn btn-outline-light" href="/leads">Try it yourself</Link>
          </div>
        </CCardBody>
      </CCard>

      {!kpi || kpi.mqls === 0 ? (
        <CCard><CCardBody><EmptyState title="No data loaded yet" text="Load the Olist demo data to see the funnel, leads and partners." actionLabel="Load demo data" onAction={load} busy={busy} /></CCardBody></CCard>
      ) : (
        <>
          <CRow className="g-3 mb-4" data-tour="kpis">
            <CCol sm={6} lg={3}><KpiCard label="Leads (MQLs)" term="mql" value={kpi.mqls.toLocaleString()} sub="Jun 2017 – May 2018" /></CCol>
            <CCol sm={6} lg={3}><KpiCard label="Signed partners" value={kpi.won} sub={`${((kpi.won / kpi.mqls) * 100).toFixed(1)}% of leads`} tone="success" /></CCol>
            <CCol sm={6} lg={3}><KpiCard label="Sold within 90 days" term="activation" value={kpi.activated} sub={`${((kpi.activated / kpi.won) * 100).toFixed(0)}% of signed (in the orders sample)`} tone="warning" /></CCol>
            <CCol sm={6} lg={3}><KpiCard label="At risk or dormant" value={kpi.at_risk} sub="partners needing a rescue" tone="danger" /></CCol>
          </CRow>
          <CRow className="g-3 mb-4" data-tour="steps">
            {STEPS.map((s) => (
              <CCol md={6} lg={3} key={s.href}><Link href={s.href} className="text-decoration-none"><CCard className="h-100"><CCardBody><div className="fw-semibold mb-1">{s.t}</div><div className="small text-body-secondary">{s.d}</div></CCardBody></CCard></Link></CCol>
            ))}
          </CRow>
        </>
      )}
    </>
  );
}
