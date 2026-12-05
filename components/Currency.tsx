'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { CButton, CButtonGroup } from '@coreui/react';
import { compact, inr } from '@/lib/format';

type Cur = 'INR' | 'BRL';
interface Ctx { cur: Cur; setCur: (c: Cur) => void; rate: number; asOf: string; source: string; fmt: (brl: number) => string }
const C = createContext<Ctx>({ cur: 'INR', setCur: () => undefined, rate: 15.5, asOf: '', source: 'fallback', fmt: (n) => inr(n * 15.5) });
export const useMoney = () => useContext(C);

/** Olist amounts are R$. Default view is ₹ at a live Frankfurter rate; toggle back to R$. */
export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [cur, setCurState] = useState<Cur>('INR');
  const [fx, setFx] = useState({ rate: 15.5, asOf: '', source: 'fallback' });
  useEffect(() => {
    const saved = localStorage.getItem('fw-cur'); if (saved === 'BRL' || saved === 'INR') setCurState(saved);
    fetch('/api/fx').then((r) => r.json()).then((j) => j.rate && setFx({ rate: j.rate, asOf: j.date, source: j.source })).catch(() => undefined);
  }, []);
  const setCur = (c: Cur) => { setCurState(c); localStorage.setItem('fw-cur', c); };
  const fmt = (brl: number) => (cur === 'INR' ? inr(brl * fx.rate) : `R$${compact(brl)}`);
  return <C.Provider value={{ cur, setCur, ...fx, fmt }}>{children}</C.Provider>;
}

export function CurrencyToggle() {
  const { cur, setCur, rate, asOf, source } = useMoney();
  return (
    <CButtonGroup size="sm" role="group" aria-label="Currency" title={`R$1 = ₹${rate.toFixed(2)} (${source}${asOf ? ', ' + asOf : ''})`}>
      <CButton color="primary" variant={cur === 'INR' ? undefined : 'outline'} onClick={() => setCur('INR')}>₹</CButton>
      <CButton color="primary" variant={cur === 'BRL' ? undefined : 'outline'} onClick={() => setCur('BRL')}>R$</CButton>
    </CButtonGroup>
  );
}
