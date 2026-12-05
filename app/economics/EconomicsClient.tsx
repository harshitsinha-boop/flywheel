'use client';
import { useState } from 'react';
import { CAlert, CCard, CCardBody, CCol, CFormInput, CRow } from '@coreui/react';
import { ChartCard } from '@/components/ChartCard';
import { KpiCard } from '@/components/KpiCard';
import { Explain } from '@/components/ExplainTooltip';
import { useMoney } from '@/components/Currency';
import { EmptyState } from '@/components/EmptyState';

export function EconomicsClient({ data }: { data: any }) {
  const { fmt, rate } = useMoney();
  const [cac, setCac] = useState(20000);      // ₹ per signed partner: an ASSUMPTION, not in the data
  const [take, setTake] = useState(10);        // % of GMV the marketplace keeps: ASSUMPTION
  const [months, setMonths] = useState(6);     // months over which the observed GMV accrued: ASSUMPTION
  if (!data || !data.partners) return <CCard><CCardBody><EmptyState title="No data" text="Load the demo data from the Home page." /></CCardBody></CCard>;
  const actRate = data.activated / data.partners;
  const gmvInr = data.gmv_per_activated_brl * rate;
  const monthlyRevPerSigned = (actRate * gmvInr * (take / 100)) / months;
  const payback = monthlyRevPerSigned > 0 ? cac / monthlyRevPerSigned : Infinity;
  const cohorts = data.cohorts.filter((c: any) => c.n >= 5);
  return (
    <>
      <h1 className="h3">Programme economics</h1>
      <p className="text-body-secondary">What a signed partner is worth, and how fast. Cohort curves use real signing months; the calculator uses <b>your assumptions</b> (CAC and take rate are not in the data).</p>
      <CRow className="g-3 mb-4">
        <CCol sm={6} lg={3}><KpiCard label="GMV per activated partner" value={fmt(data.gmv_per_activated_brl)} sub="gross sales, observed period" tone="success" /></CCol>
        <CCol sm={6} lg={3}><KpiCard label="Median days to first sale" value={data.median_days ?? '–'} sub="signed partners who sold" tone="info" /></CCol>
        <CCol sm={6} lg={3}><KpiCard label="Activation rate" term="activation" value={`${(actRate * 100).toFixed(0)}%`} sub={`${data.activated} of ${data.partners} (90-day window)`} tone="warning" /></CCol>
        <CCol sm={6} lg={3}><KpiCard label="Signed partners (observable)" value={data.partners} sub="with 90+ days of history" /></CCol>
      </CRow>
      <CRow className="g-3 mb-4">
        <CCol lg={7}><ChartCard type="line" title="Cohort curves: % of each signing month that has sold" subtitle="By 30, 60 and 90 days after signing" data={{ labels: ['30 days', '60 days', '90 days'], datasets: cohorts.map((c: any, i: number) => ({ label: `${c.month} (n=${c.n})`, data: [c.d30, c.d60, c.d90].map((v: number) => +(v * 100).toFixed(1)), borderColor: `hsl(${(i * 47) % 360} 65% 45%)`, backgroundColor: 'transparent' })) }} height={300} options={{ plugins: { legend: { display: true, position: 'bottom' } } }} /></CCol>
        <CCol lg={5}><CCard className="h-100"><CCardBody>
          <h2 className="h5">CAC &amp; <Explain term="payback">payback</Explain> calculator</h2>
          <p className="small text-body-secondary">Edit the assumptions. Everything else is from the data.</p>
          <CFormInput className="mb-2" type="number" label={<Explain term="cac">CAC per signed partner (₹)</Explain>} value={cac} min={0} onChange={(e) => setCac(Number(e.target.value))} />
          <CFormInput className="mb-2" type="number" label="Take rate (% of GMV the marketplace keeps)" value={take} min={0} max={100} onChange={(e) => setTake(Number(e.target.value))} />
          <CFormInput className="mb-3" type="number" label="Months the observed GMV covers" value={months} min={1} onChange={(e) => setMonths(Math.max(1, Number(e.target.value)))} />
          <CAlert color={payback < 12 ? 'success' : 'warning'} className="mb-1">Revenue per signed partner ≈ <b>₹{Math.round(monthlyRevPerSigned).toLocaleString('en-IN')}</b>/month → payback in <b>{Number.isFinite(payback) ? `${payback.toFixed(1)} months` : 'never'}</b>.</CAlert>
          <div className="small text-body-secondary">Lifting activation by 10 points would cut payback to {Number.isFinite(payback) ? ((cac / ((Math.min(1, actRate + 0.1) * gmvInr * (take / 100)) / months))).toFixed(1) : '–'} months.</div>
        </CCardBody></CCard></CCol>
      </CRow>
      <p className="small text-body-secondary">Caveat: GMV only covers sellers present in the public orders sample, so activation and GMV per partner are floors.</p>
    </>
  );
}
