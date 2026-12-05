'use client';
import { useCallback, useEffect, useState } from 'react';
import { CAlert, CButton, CButtonGroup, CFormInput, CFormTextarea } from '@coreui/react';
import { AiDraftCard, type AiMetaInfo } from './AiDraftCard';
import { useSendToast } from './OutboxToast';

interface D { whatsapp: string; email_subject: string; email_body: string; basedOn: string[]; meta: AiMetaInfo; escalate?: { escalate: boolean; reason: string } }

/** Draft (✨ AI) → edit → "Send WhatsApp + email". Live or mocked; toasts show which. */
export function SendPanel({ type, id, steps, defaultStep, title, extra }: { type: 'lead' | 'partner'; id: string; steps: number[]; defaultStep: number; title: string; extra?: React.ReactNode }) {
  const toast = useSendToast();
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [step, setStep] = useState(defaultStep);
  const [d, setD] = useState<D | null>(null);
  const [text, setText] = useState('');
  const [subject, setSubject] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [pass, setPass] = useState('');
  const [needPass, setNeedPass] = useState(false);

  const load = useCallback(async (regenerate = false) => {
    setLoading(true); setErr('');
    try {
      const r = await fetch('/api/outreach/draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, id, lang, step, regenerate }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error ?? 'Draft failed');
      setD(j); setText(j.whatsapp); setSubject(j.email_subject);
    } catch (e) { setErr((e as Error).message); } finally { setLoading(false); }
  }, [type, id, lang, step]);
  useEffect(() => { load(); }, [load]);

  const send = async () => {
    setBusy(true);
    try {
      const r = await fetch('/api/outreach/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, id, step, whatsapp: text, subject, body: d?.email_body === d?.whatsapp ? text : d?.email_body, passcode: pass || undefined }) });
      const j = await r.json();
      if (r.status === 401 || j.needPasscode) { setNeedPass(true); toast('Enter the demo passcode to send live messages.'); }
      else if (!r.ok) toast(j.error ?? 'Send failed');
      else { toast(j.results); window.dispatchEvent(new Event('fw-sent')); }
    } finally { setBusy(false); }
  };

  return (
    <div>
      <div className="d-flex gap-2 flex-wrap mb-2 align-items-center">
        <CButtonGroup size="sm" role="group" aria-label="Language">
          <CButton color="secondary" variant={lang === 'en' ? undefined : 'outline'} onClick={() => setLang('en')}>English</CButton>
          <CButton color="secondary" variant={lang === 'hi' ? undefined : 'outline'} onClick={() => setLang('hi')}>हिन्दी / Hinglish</CButton>
        </CButtonGroup>
        {steps.length > 1 && (
          <CButtonGroup size="sm" role="group" aria-label="Sequence step">
            {steps.map((s) => <CButton key={s} color="secondary" variant={step === s ? undefined : 'outline'} onClick={() => setStep(s)}>Day {s}</CButton>)}
          </CButtonGroup>
        )}
      </div>
      {d?.escalate?.escalate && <CAlert color="warning" className="py-2 small"><b>Escalate to the rep:</b> {d.escalate.reason}</CAlert>}
      <AiDraftCard title={title} subject={subject} body={text} basedOn={d?.basedOn} meta={d?.meta} loading={loading} error={err} onRegenerate={() => load(true)} />
      {d && !loading && (
        <div className="mt-2 d-flex gap-2 flex-wrap align-items-center">
          <CFormTextarea rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="WhatsApp message (editable)" className="mb-1" />
          <CFormInput value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Email subject" placeholder="Email subject" size="sm" />
          {needPass && <CFormInput type="password" size="sm" placeholder="Demo passcode" value={pass} onChange={(e) => setPass(e.target.value)} style={{ maxWidth: 180 }} />}
          <CButton color="success" onClick={send} disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send WhatsApp + email'}</CButton>
          {extra}
        </div>
      )}
    </div>
  );
}
