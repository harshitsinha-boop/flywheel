/** Read-side queries for every Flywheel screen. All values are plain JSON (no Dates/bigints). */
import { query } from './db';
import { getRate, type FxRate } from './integrations/fx';

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
export const repName = (id: string | null | undefined) => (id ? `Rep ${id.slice(0, 4).toUpperCase()}` : 'Unassigned');
export const AS_OF = '2018-10-17'; // last order in the Olist sample = the demo's "today"
export { STAGES } from './stages';

export async function fxBrlInr(): Promise<FxRate> {
  try { return await getRate('BRL', 'INR'); } catch { return { rate: 15.5, date: '2026-12-01', source: 'fallback' }; }
}

/* ------------------------------ funnel ------------------------------ */
export interface FunnelRow { dimension: string; key: string; mqls: number; won: number; activated: number; repeat: number; median_days: number | null }
export async function funnelRows(): Promise<FunnelRow[]> {
  const r = await query<any>('SELECT * FROM funnel_metrics ORDER BY dimension, key');
  return r.map((x) => ({ dimension: x.dimension, key: x.key, mqls: Number(x.mqls), won: Number(x.won), activated: Number(x.activated), repeat: Number(x.repeat), median_days: num(x.median_days_to_first_sale) }));
}

export interface Callout { tone: 'warning' | 'success' | 'info'; text: string }
/** Plain-English leaks, computed from the rows (never hardcoded numbers). */
export function funnelCallouts(rows: FunnelRow[]): Callout[] {
  const all = rows.find((r) => r.dimension === 'overall');
  if (!all) return [];
  const out: Callout[] = [];
  const winRate = all.won / all.mqls, actRate = all.activated / Math.max(1, all.won);
  const origins = rows.filter((r) => r.dimension === 'origin' && r.mqls >= 100 && r.key !== 'unknown');
  const withRates = origins.map((o) => ({ ...o, win: o.won / o.mqls, act: o.activated / Math.max(1, o.won) }));
  const best = [...withRates].sort((a, b) => b.win - a.win)[0];
  const worstAct = [...withRates.filter((o) => o.won >= 30)].sort((a, b) => a.act - b.act)[0];
  if (best) out.push({ tone: 'success', text: `${best.key.replace(/_/g, ' ')} leads sign at ${(best.win / winRate).toFixed(1)}× the average rate (${(best.win * 100).toFixed(1)}% vs ${(winRate * 100).toFixed(1)}%).` });
  if (worstAct) out.push({ tone: 'warning', text: `${worstAct.key.replace(/_/g, ' ')} partners activate least: ${(worstAct.act * 100).toFixed(0)}% sell within 90 days vs ${(actRate * 100).toFixed(0)}% overall. Fix onboarding for that source, not acquisition.` });
  out.push({ tone: 'info', text: `Only ${(actRate * 100).toFixed(0)}% of signed partners have a first sale in the data. Signing is not the bottleneck; activation is.` });
  return out;
}

/* ------------------------------ leads ------------------------------ */
const SMOOTH = 6;
export interface RepRate { sr_id: string; lead_type: string; n: number; activated: number; rate: number }
export async function repRates(): Promise<{ rates: RepRate[]; prior: Record<string, number>; overall: number }> {
  const rows = await query<any>(`SELECT sr_id, lead_type, count(*) n, sum(activated_90) a FROM deals WHERE observable = 1 GROUP BY 1,2`);
  const tot = await query<any>(`SELECT lead_type, count(*) n, sum(activated_90) a FROM deals WHERE observable = 1 GROUP BY 1`);
  const overall = rows.reduce((s, r) => s + Number(r.a), 0) / Math.max(1, rows.reduce((s, r) => s + Number(r.n), 0));
  const prior = Object.fromEntries(tot.map((t) => [t.lead_type, Number(t.a) / Number(t.n)]));
  const rates = rows.map((r) => {
    const p = prior[r.lead_type] ?? overall;
    return { sr_id: r.sr_id, lead_type: r.lead_type, n: Number(r.n), activated: Number(r.a), rate: (Number(r.a) + p * SMOOTH) / (Number(r.n) + SMOOTH) };
  });
  return { rates, prior, overall };
}

export interface LeadRow {
  mql_id: string; origin: string; landing_page_id: string | null; first_contact_date: string; win_score: number; why: string[];
  sr_id: string; sr_name: string; rep_why: string; assigned: boolean; state: string; step: number; last_touch_at: string | null;
}
/** Today's inbox: the 60 most recent un-won leads in the data, ranked by win score. */
export async function leadInbox(limit = 60): Promise<LeadRow[]> {
  const leads = await query<any>(
    `SELECT l.mql_id, l.origin, l.landing_page_id, l.first_contact_date, l.win_score, l.why, s.state, s.step, s.last_touch_at, a.sr_id AS assigned_sr
     FROM sequences s JOIN leads l ON l.mql_id = s.entity_id AND s.entity_type = 'lead'
     LEFT JOIN lead_assignments a ON a.mql_id = l.mql_id
     ORDER BY l.win_score DESC LIMIT $1`, [limit]);
  // origin -> lead_type mix from signed deals (origin is known at MQL time; lead_type only after qualification)
  const mix = await query<any>(`SELECT l.origin, d.lead_type, count(*) n FROM deals d JOIN leads l ON l.mql_id = d.mql_id GROUP BY 1,2`);
  const { rates } = await repRates();
  const mixBy: Record<string, Record<string, number>> = {};
  for (const m of mix) (mixBy[m.origin] ??= {})[m.lead_type] = Number(m.n);
  // Capacity-aware: leads are processed best-first and each goes to the best-scoring rep who still has room
  // (an equal share of today's inbox among reps with a real track record). Otherwise one star rep would get everything.
  const eligible = repsWithHistory(rates);
  const cap = Math.ceil(leads.length / Math.max(1, eligible.length));
  const load: Record<string, number> = Object.fromEntries(eligible.map((r) => [r, 0]));
  const out: LeadRow[] = [];
  for (const l of leads) {
    const m = mixBy[l.origin] ?? {}; const total = Object.values(m).reduce((a, b) => a + b, 0) || 1;
    const score = (sr: string) => Object.entries(m).reduce((s, [lt, n]) => s + (n / total) * (rates.find((r) => r.sr_id === sr && r.lead_type === lt)?.rate ?? 0), 0);
    const ranked = [...eligible].sort((a, b) => score(b) - score(a));
    const top = ranked[0];
    const pick = ranked.find((r) => load[r] < cap) ?? top;
    load[pick]++;
    const mostly = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
    out.push({
      mql_id: l.mql_id, origin: l.origin, landing_page_id: l.landing_page_id, first_contact_date: l.first_contact_date, win_score: Number(l.win_score), why: safeJson(l.why),
      sr_id: l.assigned_sr ?? pick, sr_name: repName(l.assigned_sr ?? pick), assigned: !!l.assigned_sr,
      rep_why: `${repName(pick)} has an expected activation of ${(score(pick) * 100).toFixed(0)}% for '${l.origin.replace(/_/g, ' ')}' leads${mostly ? `, which mostly qualify as ${mostly[0].replace(/_/g, ' ')}` : ''}.${pick !== top ? ` ${repName(top)} scores highest (${(score(top) * 100).toFixed(0)}%) but already has a full share of today's inbox.` : ' Best record of all reps.'}`,
      state: l.state, step: Number(l.step), last_touch_at: l.last_touch_at,
    });
  }
  return out;
}
/** Reps with at least 15 signed deals (smaller samples are too noisy to route on). */
function repsWithHistory(rates: RepRate[]): string[] {
  const n: Record<string, number> = {};
  for (const r of rates) n[r.sr_id] = (n[r.sr_id] ?? 0) + r.n;
  const ok = Object.keys(n).filter((k) => n[k] >= 15);
  return ok.length ? ok : Object.keys(n);
}
export const safeJson = (s: string | null): string[] => { try { const v = JSON.parse(s ?? '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };

/* ----------------------------- partners ----------------------------- */
export interface PartnerRow {
  partner_id: string; seller_id: string | null; sr_id: string; sr_name: string; won_date: string; business_segment: string; lead_type: string; lead_behaviour_profile: string;
  days_since_signing: number; orders: number; gmv_brl: number; days_to_first_sale: number | null; review_score: number | null; sentiment: number | null;
  sentiment_trend: number | null; top_theme: string | null; top_negative_theme: string | null; late_rate: number | null; days_since_last_order: number | null;
  stage: string; p_activate: number; why: string[]; state: string; step: number;
}
const mapPartner = (r: any): PartnerRow => ({
  partner_id: r.partner_id, seller_id: r.seller_id, sr_id: r.sr_id, sr_name: repName(r.sr_id), won_date: r.won_date, business_segment: r.business_segment, lead_type: r.lead_type,
  lead_behaviour_profile: r.lead_behaviour_profile, days_since_signing: Number(r.days_since_signing), orders: Number(r.orders), gmv_brl: Number(r.gmv_brl), days_to_first_sale: num(r.days_to_first_sale),
  review_score: num(r.review_score), sentiment: num(r.sentiment), sentiment_trend: num(r.sentiment_trend), top_theme: r.top_theme, top_negative_theme: r.top_negative_theme, late_rate: num(r.late_rate),
  days_since_last_order: num(r.days_since_last_order), stage: r.stage, p_activate: Number(r.p_activate), why: safeJson(r.why), state: r.state ?? 'not_started', step: Number(r.step ?? 0),
});
export async function partnersBoard(): Promise<PartnerRow[]> {
  const r = await query<any>(`SELECT p.*, s.state, s.step FROM partners p LEFT JOIN sequences s ON s.entity_type='partner' AND s.entity_id = p.partner_id ORDER BY p.p_activate ASC, p.days_since_signing DESC`);
  return r.map(mapPartner);
}
export async function partner360(id: string) {
  const r = await query<any>(`SELECT p.*, s.state, s.step FROM partners p LEFT JOIN sequences s ON s.entity_type='partner' AND s.entity_id = p.partner_id WHERE p.partner_id = $1`, [id]);
  if (!r[0]) return null;
  const p = mapPartner(r[0]);
  const daily = p.seller_id ? await query<any>('SELECT date, orders, gmv_brl FROM partner_orders_daily WHERE seller_id = $1 ORDER BY date', [p.seller_id]) : [];
  const sentiment = p.seller_id ? await query<any>(`SELECT month, avg(sentiment_score) s, count(*) n FROM review_themes WHERE seller_id = $1 GROUP BY month ORDER BY month`, [p.seller_id]) : [];
  const reviews = p.seller_id ? await query<any>(`SELECT review_text, sentiment, theme, gloss, stars, month FROM review_themes WHERE seller_id = $1 ORDER BY (theme = 'other'), month DESC LIMIT 6`, [p.seller_id]) : [];
  const themes = p.seller_id ? await query<any>(`SELECT theme, count(*) n FROM review_themes WHERE seller_id = $1 AND theme <> 'other' GROUP BY 1 ORDER BY 2 DESC`, [p.seller_id]) : [];
  const touches = await query<any>(`SELECT channel, step, status, body, created_at FROM touches WHERE entity_type='partner' AND entity_id = $1 ORDER BY id DESC LIMIT 10`, [id]);
  return {
    partner: p,
    daily: daily.map((d) => ({ date: d.date, orders: Number(d.orders), gmv_brl: Number(d.gmv_brl) })),
    sentiment: sentiment.map((s) => ({ month: s.month, score: Number(s.s), n: Number(s.n) })),
    reviews: reviews.map((x) => ({ text: String(x.review_text), sentiment: x.sentiment, theme: x.theme, gloss: x.gloss, stars: Number(x.stars), month: x.month })),
    themes: themes.map((t) => ({ theme: t.theme, n: Number(t.n) })),
    touches: touches.map((t) => ({ ...t, step: Number(t.step), created_at: new Date(t.created_at).toISOString() })),
  };
}

/* ------------------------------- reps ------------------------------- */
export interface RepStat { sr_id: string; name: string; deals: number; observable: number; activated: number; act_rate: number; smoothed: number; repeat_rate: number; gmv_brl: number; median_days: number | null; best_lead_type: string | null; worst_lead_type: string | null }
export async function repStats(): Promise<RepStat[]> {
  const rows = await query<any>(`SELECT sr_id, count(*) deals, sum(observable) obs, sum(CASE WHEN observable=1 THEN activated_90 ELSE 0 END) act, sum(CASE WHEN orders >= 3 THEN 1 ELSE 0 END) rep, sum(gmv_brl) gmv, percentile_cont(0.5) WITHIN GROUP (ORDER BY days_to_first_sale) med FROM deals GROUP BY sr_id`);
  const { rates, overall } = await repRates();
  return rows.map((r) => {
    const mine = rates.filter((x) => x.sr_id === r.sr_id && x.n >= 5).sort((a, b) => b.rate - a.rate);
    const obs = Number(r.obs), act = Number(r.act);
    return { sr_id: r.sr_id, name: repName(r.sr_id), deals: Number(r.deals), observable: obs, activated: act, act_rate: obs ? act / obs : 0, smoothed: (act + overall * SMOOTH) / (obs + SMOOTH), repeat_rate: Number(r.rep) / Number(r.deals), gmv_brl: Number(r.gmv), median_days: num(r.med), best_lead_type: mine[0]?.lead_type ?? null, worst_lead_type: mine.length > 1 ? mine[mine.length - 1].lead_type : null };
  }).sort((a, b) => b.smoothed - a.smoothed);
}

/* ---------------------------- economics ---------------------------- */
export async function economics() {
  const cohorts = await query<any>(`
    SELECT substr(won_date,1,7) m, count(*) n,
      sum(CASE WHEN days_to_first_sale <= 30 THEN 1 ELSE 0 END) d30, sum(CASE WHEN days_to_first_sale <= 60 THEN 1 ELSE 0 END) d60, sum(CASE WHEN days_to_first_sale <= 90 THEN 1 ELSE 0 END) d90,
      sum(gmv_brl) gmv
    FROM deals WHERE observable = 1 GROUP BY 1 ORDER BY 1`);
  const t = await query<any>(`SELECT count(*) n, sum(activated_90) a, sum(CASE WHEN observable=1 THEN gmv_brl ELSE 0 END) gmv, sum(CASE WHEN activated_90=1 THEN gmv_brl ELSE 0 END) agmv, percentile_cont(0.5) WITHIN GROUP (ORDER BY days_to_first_sale) med FROM deals WHERE observable = 1`);
  const x = t[0];
  return {
    cohorts: cohorts.map((c) => ({ month: c.m, n: Number(c.n), d30: Number(c.d30) / Number(c.n), d60: Number(c.d60) / Number(c.n), d90: Number(c.d90) / Number(c.n), gmv_brl: Number(c.gmv) })),
    partners: Number(x.n), activated: Number(x.a), gmv_per_activated_brl: Number(x.agmv) / Math.max(1, Number(x.a)), median_days: num(x.med),
  };
}

/* ---------------------------- sequences ---------------------------- */
export async function sequencesList(limit = 200) {
  const r = await query<any>(`SELECT s.entity_type, s.entity_id, s.state, s.step, s.last_touch_at, s.next_touch_at, s.channel FROM sequences s WHERE s.state <> 'not_started' OR s.entity_type = 'lead' ORDER BY (s.last_touch_at IS NULL), s.last_touch_at DESC, s.entity_id LIMIT $1`, [limit]);
  const counts = await query<any>(`SELECT state, count(*) n FROM sequences GROUP BY 1`);
  const touches = await query<any>(`SELECT entity_type, entity_id, channel, step, status, created_at FROM touches ORDER BY id DESC LIMIT 30`);
  return { rows: r.map((x) => ({ ...x, step: Number(x.step) })), counts: Object.fromEntries(counts.map((c) => [c.state, Number(c.n)])), touches: touches.map((t) => ({ ...t, step: Number(t.step), created_at: new Date(t.created_at).toISOString() })) };
}

/* ------------------------------ headline ------------------------------ */
export async function headline() {
  const [o] = await query<any>(`SELECT (SELECT count(*) FROM leads) mqls, (SELECT count(*) FROM deals) won, (SELECT count(*) FROM deals WHERE activated_90 = 1) act, (SELECT count(*) FROM partners WHERE stage IN ('At risk','Dormant')) risk`);
  return o ? { mqls: Number(o.mqls), won: Number(o.won), activated: Number(o.act), at_risk: Number(o.risk) } : null;
}

export interface EvalRow { suite: string; metric: string; label: string; value: number; unit: string; target: number | null; passed: boolean; headline: boolean; detail: string; run_at: string }
export async function listEvals(): Promise<EvalRow[]> {
  const rows = await query<any>('SELECT * FROM eval_results ORDER BY id');
  return rows.map((r) => ({ ...r, value: Number(r.value), target: r.target === null ? null : Number(r.target), run_at: String(r.run_at) }));
}
