/**
 * Eval runner (importable). CLI wrapper: evals/harness.ts. `npm run eval` -> writes evals/REPORT.md + eval_results table (shown on /evals).
 * Targets are fixed from what each use case needs, NOT tuned to results. A miss stays visible as "below target".
 * Model metrics come from the offline pipeline (data/metrics.json); Model A's AUC is also recomputed here from the database.
 */
import fs from 'node:fs';
import path from 'node:path';
import { migrate, query } from '../lib/db';
import { ensureDemoData } from '../lib/loader';
import { aiMode } from '../lib/ai';
import { generateJudge, generateOutreach, leadFacts, type LeadFacts } from '../lib/tasks';
import { guardMessage } from '../lib/outreach';

export interface EvalMetric {
  suite: string;
  metric: string;
  label: string;
  value: number;
  unit?: string;
  target?: number;
  /** pass when value >= target (default) or <= target when lowerIsBetter */
  lowerIsBetter?: boolean;
  headline?: boolean;
  detail?: string;
}
type Case = () => Promise<EvalMetric[]>;

/** Rank-based AUC (Mann-Whitney). */
export function auc(scores: number[], labels: number[]): number {
  const idx = scores.map((s, i) => [s, i] as const).sort((a, b) => a[0] - b[0]);
  const ranks = new Array(scores.length).fill(0);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[idx[k][1]] = r;
    i = j + 1;
  }
  const pos = labels.filter((l) => l === 1).length;
  const neg = labels.length - pos;
  if (!pos || !neg) return NaN;
  const sumPos = labels.reduce((a, l, i) => a + (l === 1 ? ranks[i] : 0), 0);
  return (sumPos - (pos * (pos + 1)) / 2) / (pos * neg);
}

export function readMetrics(): any | null {
  try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'metrics.json'), 'utf8')); } catch { return null; }
}

/** Phrases that would reveal a different lead origin than the lead's own. */
const ORIGIN_WORDS: Record<string, RegExp> = {
  organic_search: /searching for a place|organic/i, paid_search: /search ad|sponsored/i, social: /social media/i, email: /(replied|reply) to one of our emails|our newsletter/i,
  referral: /referred|referral|recommend/i, display: /banner/i, direct_traffic: /straight to our site/i, other_publicities: /campaign/i,
};
export function foreignOriginLeak(text: string, own: string): string | null {
  for (const [o, re] of Object.entries(ORIGIN_WORDS)) if (o !== own && re.test(text)) return o;
  return null;
}

const SAMPLE_SQL = `SELECT l.mql_id, l.origin, l.landing_page_id, l.first_contact_date FROM (
  SELECT *, row_number() OVER (PARTITION BY origin ORDER BY mql_id) rn FROM leads WHERE is_won = 0) l WHERE rn <= 3 ORDER BY origin, mql_id LIMIT 30`;

const CASES: Case[] = [
  // ---- Model A: lead -> won (recomputed from the DB on the held-out time split) ----
  async () => {
    const rows = await query<any>('SELECT s.score, l.is_won FROM scores_lead s JOIN leads l USING (mql_id) WHERE l.is_test_split = 1');
    if (!rows.length) return [];
    const a = auc(rows.map((r) => Number(r.score)), rows.map((r) => Number(r.is_won)));
    const m = readMetrics()?.model_a;
    const base = m?.baseline_origin_only_auc;
    const out: EvalMetric[] = [{ suite: 'lead scoring', metric: 'auc_a', label: 'Lead → won: ranking accuracy (AUC)', value: +(a * 100).toFixed(1), unit: '%', target: 60, headline: true, detail: `Held-out last 30% of leads by first-contact date (n=${rows.length}). Uses ONLY fields known at MQL time (origin, landing page, weekday, month): closed-deal fields are excluded to avoid leakage. Random = 50%.` }];
    if (base !== undefined) out.push({ suite: 'lead scoring', metric: 'lift_a', label: 'Lift over origin-only baseline', value: +((a - base) * 100).toFixed(1), unit: ' pts', target: 1, detail: `Baseline = logistic regression on origin alone (AUC ${(base * 100).toFixed(1)}%). A modest score is expected: little is known at first contact.` });
    return out;
  },
  // ---- Model B + early warning + sentiment + routing: from the offline pipeline ----
  async () => {
    const m = readMetrics(); if (!m) return [];
    const b = m.model_b, e = m.early_warning, s = m.sentiment, r = m.routing_holdout;
    const out: EvalMetric[] = [];
    out.push({ suite: 'activation model', metric: 'auc_b', label: 'Won → activated: ranking accuracy (AUC)', value: +(b.auc * 100).toFixed(1), unit: '%', target: 70, headline: true, detail: `Time-split on won date, ${b.test_n} held-out deals with 90+ days of history. ${b.caveat}` });
    out.push({ suite: 'activation model', metric: 'p_at_q', label: 'Precision of “won’t activate” flags (worst quartile)', value: +(b.precision_at_top_quartile_non_activators * 100).toFixed(1), unit: '%', target: 70, detail: `Of the quarter of partners we rate least likely to activate, this share really did not. Base rate of non-activation: ${(b.base_rate_non_activation * 100).toFixed(1)}%.` });
    if (e?.recall_never_activated_flagged_by_day30 != null) {
      out.push({ suite: 'early warning', metric: 'ew_recall', label: 'Never-activated partners flagged by day 30', value: +(e.recall_never_activated_flagged_by_day30 * 100).toFixed(1), unit: '%', target: 60, detail: `${e.rule}. n=${e.n_never_activated}. ${e.caveat}` });
      out.push({ suite: 'early warning', metric: 'ew_false', label: 'False-alarm rate (flagged but later activated)', value: +(e.false_alarm_rate * 100).toFixed(1), unit: '%', target: 25, lowerIsBetter: true, detail: 'Share of partners who did activate that the day-30 rule would have flagged anyway.' });
    }
    out.push({ suite: 'review sentiment', metric: 'sent_agree', label: 'Sentiment agrees with star rating', value: +(s.agreement_with_stars_1to5 * 100).toFixed(1), unit: '%', target: 80, headline: true, detail: `${s.model}, zero-shot, on ${s.eval_n} reviews rated 1–2 (negative) or 4–5 (positive); neutral predictions count as non-negative. Real Portuguese text; stars are a noisy label.${s.model.includes('lexicon') ? ' WARNING: lexicon fallback uses the stars itself, so this number is circular.' : ''}` });
    if (r && r.observed_activation_when_assigned_to_recommended != null && r.observed_activation_otherwise != null) {
      const diff = (r.observed_activation_when_assigned_to_recommended - r.observed_activation_otherwise) * 100;
      out.push({ suite: 'routing', metric: 'route_realized', label: 'Routing: observed activation, recommended rep vs others', value: +diff.toFixed(1), unit: ' pts', target: 0, detail: `On ${r.test_n} later deals, those that happened to be assigned to the rep we would have recommended activated at ${(r.observed_activation_when_assigned_to_recommended * 100).toFixed(0)}% (n=${r.n_recommended}) vs ${(r.observed_activation_otherwise * 100).toFixed(0)}% otherwise (n=${r.n_otherwise}). Tiny sample and not randomised, so this neither proves nor disproves routing: it simply does NOT support the uplift estimate yet.` });
      out.push({ suite: 'routing', metric: 'route_model_est', label: 'Routing uplift, model-based estimate (not validated)', value: r.mean_uplift_pp, unit: ' pts', detail: `Counterfactual: smoothed rep rates fitted on earlier deals (95% bootstrap CI ${r.ci95_pp[0]} to ${r.ci95_pp[1]}). The estimate picks the best of several noisy rep rates, so it is optimistic by construction, and it was never checked against outcomes. ${r.label}` });
    }
    return out;
  },
  // ---- Outreach: no-hallucination + (live only) LLM judge ----
  async () => {
    const leads = (await query<any>(SAMPLE_SQL)) as LeadFacts[];
    if (!leads.length) return [];
    let clean = 0; const bad: string[] = [];
    const judged: number[] = [];
    for (const l of leads) {
      try {
        const { data } = await generateOutreach(l, 'en');
        const texts = [data.whatsapp, data.email_subject, data.email_body, data.followup_d3, data.followup_d7];
        const g = texts.map(guardMessage).find(Boolean);
        const leak = texts.map((t) => foreignOriginLeak(t, l.origin)).find(Boolean);
        if (!g && !leak) clean++; else bad.push(`${l.origin}:${g ? 'promise' : 'origin:' + leak}`);
        if (aiMode() === 'live' && judged.length < 30) { const j = await generateJudge(leadFacts(l), data.whatsapp); judged.push((j.data.personalisation + j.data.clarity + j.data.cta) / 3); }
      } catch (e) { bad.push(`${l.origin}:${(e as Error).message.slice(0, 40)}`); }
    }
    const out: EvalMetric[] = [{ suite: 'outreach quality', metric: 'no_halluc', label: 'Drafts using only that lead’s facts', value: +((clean / leads.length) * 100).toFixed(0), unit: '%', target: 100, headline: true, detail: `${leads.length} drafts (3 per origin, 5 messages each) checked: no discounts, earnings, numbers or deadlines, and no phrase from another lead's origin. mode=${aiMode()}${aiMode() === 'mock' ? ' (recorded fixtures, so this tests the fixtures and the checker, not live Gemini)' : ''}${bad.length ? ' failed=' + bad.join(',') : ''}` }];
    if (judged.length) out.push({ suite: 'outreach quality', metric: 'judge', label: 'LLM judge: personalisation, clarity, CTA (avg of 5)', value: +(judged.reduce((a, b) => a + b, 0) / judged.length).toFixed(2), unit: '/5', target: 4, detail: `${judged.length} drafts judged by the smart model. Pair with the hand-check in evals/HANDCHECK.md.` });
    return out;
  },
  // ---- Data integrity ----
  async () => {
    const [r] = await query<any>(`SELECT (SELECT count(*) FROM leads) leads, (SELECT count(*) FROM leads WHERE win_score < 0 OR win_score > 1 OR win_score IS NULL) bad_scores,
      (SELECT count(*) FROM partners p WHERE NOT EXISTS (SELECT 1 FROM deals d WHERE d.mql_id = p.mql_id)) orphan_p, (SELECT count(*) FROM deals d WHERE NOT EXISTS (SELECT 1 FROM leads l WHERE l.mql_id = d.mql_id)) orphan_d,
      (SELECT count(*) FROM partners WHERE stage NOT IN ('Signed','Catalogue live','First sale','Growing','At risk','Dormant')) bad_stage`);
    const n = Number(r?.leads ?? 0); if (!n) return [];
    const bad = Number(r.bad_scores) + Number(r.orphan_p) + Number(r.orphan_d) + Number(r.bad_stage);
    return [{ suite: 'data', metric: 'rows_valid', label: 'Data integrity checks passing', value: bad === 0 ? 100 : +(100 - (bad / n) * 100).toFixed(1), unit: '%', target: 100, detail: `${n} leads; scores in 0–1, every deal has a lead, every partner a deal, every stage valid. Violations: ${bad}.` }];
  },
];

function writeHandcheck(leads: LeadFacts[], drafts: string[]) {
  const f = path.join(process.cwd(), 'evals', 'HANDCHECK.md');
  if (fs.existsSync(f)) return; // never overwrite the author's ratings
  const rows = leads.map((l, i) => `### ${i + 1}. origin: ${l.origin}\nFacts: ${leadFacts(l).join('; ')}\n> ${drafts[i]}\n\nPersonalisation (1-5): _  Clarity (1-5): _  CTA (1-5): _  Invented anything? (y/n): _\n`);
  fs.writeFileSync(f, `# Hand-check: 10 outreach drafts\n\nTo be rated by the author. Left blank on purpose: ratings must not be filled in by the AI.\n\n${rows.join('\n')}`);
}

export async function runEvals(opts: { quiet?: boolean } = {}): Promise<EvalMetric[]> {
  await migrate();
  await ensureDemoData();
  const all: EvalMetric[] = [];
  for (const c of CASES) all.push(...(await c()));
  try {
    const ls = (await query<any>(SAMPLE_SQL)).slice(0, 10) as LeadFacts[];
    const dr: string[] = []; for (const l of ls) dr.push((await generateOutreach(l, 'en')).data.whatsapp);
    writeHandcheck(ls, dr);
  } catch { /* read-only filesystem or missing fixtures */ }
  await query("DELETE FROM eval_results WHERE suite NOT LIKE '%red-team'");
  for (const m of all) {
    const passed = m.target === undefined ? true : m.lowerIsBetter ? m.value <= m.target : m.value >= m.target;
    await query(
      `INSERT INTO eval_results(suite, metric, label, value, unit, target, passed, headline, detail) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [m.suite, m.metric, m.label, m.value, m.unit ?? '', m.target ?? null, passed, !!m.headline, m.detail ?? ''],
    );
  }
  const lines = [
    '# Eval report',
    '',
    `_Generated ${new Date().toISOString()} · AI mode: **${aiMode()}**_`,
    '',
    '| Suite | Metric | Value | Target | Pass |',
    '|---|---|---|---|---|',
    ...all.map((m) => {
      const pass = m.target === undefined ? '–' : (m.lowerIsBetter ? m.value <= m.target : m.value >= m.target) ? '✅' : '❌ below target';
      return `| ${m.suite} | ${m.label} | ${m.value}${m.unit ?? ''} | ${m.target === undefined ? '–' : (m.lowerIsBetter ? '≤ ' : '≥ ') + m.target + (m.unit ?? '')} | ${pass} |`;
    }),
    '',
    aiMode() === 'mock' ? '> LLM-judge scores are not measured in mock mode (needs `AI_MODE=live`). Hand-check: fill in `evals/HANDCHECK.md`.' : '',
    '',
    '## Notes',
    ...all.filter((m) => m.detail).map((m) => `- **${m.label}** – ${m.detail}`),
    '',
  ];
  try {
    fs.writeFileSync(path.join(process.cwd(), 'evals', 'REPORT.md'), lines.join('\n'));
  } catch {
    /* read-only filesystem on serverless: the table in the DB is the source of truth */
  }
  if (!opts.quiet) console.log(lines.join('\n'));
  return all;
}
