'use client';
import Link from 'next/link';
import { CBadge, CCard, CCardBody } from '@coreui/react';
import { EmptyState } from '@/components/EmptyState';

export function ReviewClient({ data }: { data: any }) {
  if (!data || data.error) return <CCard><CCardBody><EmptyState title="No review yet" text={data?.error ?? 'Load the demo data from the Home page.'} /></CCardBody></CCard>;
  const { facts, review, meta } = data;
  const modeNote = meta.mode === 'mock' ? 'Saved demo response (AI_MODE=mock)' : meta.mode === 'cache' ? `Cached ${meta.model} answer` : `Live ${meta.model}`;
  return (
    <>
      <h1 className="h3">Weekly partner-acquisition review</h1>
      <p className="text-body-secondary">Also sent every Monday by the <Link href="/automations">weekly-review job</Link> to Slack and email.</p>
      <CCard className="mb-3"><CCardBody>
        <div className="mb-2"><CBadge className="ai-badge" shape="rounded-pill">✨ AI-written</CBadge> <span className="small text-body-secondary ms-2">{modeNote}</span></div>
        <h2 className="h5">{review.headline}</h2>
        <ul>{review.highlights.map((h: string) => <li key={h}>{h}</li>)}</ul>
        <h3 className="h6">3 decisions for the Head of Partnerships</h3>
        <ol className="mb-0">{review.decisions.map((d: string) => <li key={d} className="fw-semibold">{d}</li>)}</ol>
      </CCardBody></CCard>
      <CCard><CCardBody>
        <h3 className="h6">Based on (computed from the data, passed to the model)</h3>
        <ul className="small mb-0">{facts.map((f: string) => <li key={f}>{f}</li>)}</ul>
        {meta.mode === 'mock' && <p className="small text-body-secondary mt-2 mb-0">In mock mode the narrative above is a recorded response and may not match today&apos;s numbers; the facts list is always live from the database.</p>}
      </CCardBody></CCard>
    </>
  );
}
