/** Draft + send outreach (WhatsApp + email) for a lead or partner. Goes through the shared integrations only. */
import { query } from './db';
import { sendWhatsApp } from './integrations/whatsapp';
import { sendEmail } from './integrations/email';
import type { SendResult } from './integrations/types';
import { generateOutreach, generateCoachPlan, leadFacts, partnerFacts, type Lang, type LeadFacts, type PartnerFacts } from './tasks';
import type { AiMeta } from './ai';

export type EntityType = 'lead' | 'partner';
export interface Draft { whatsapp: string; email_subject: string; email_body: string; basedOn: string[]; meta: AiMeta; plan?: unknown; escalate?: { escalate: boolean; reason: string }; step: number }

/** Words an outreach message must never contain: invented money, guarantees, pressure. */
const BANNED = [/\bguarantee/i, /\bearn(ings)?\b/i, /\bdiscount/i, /\b\d{1,3}\s?% (off|commission|more)/i, /(₹|R\$|\$|rs\.?)\s?\d/i, /\bfree of charge\b/i, /\brefund/i, /\blimited time\b/i, /\bscore\b/i];
export function guardMessage(text: string): string | null {
  const hit = BANNED.find((r) => r.test(text));
  return hit ? `Blocked: message contains a promise or number we can't back up (${hit.source}). Edit it and try again.` : null;
}
export const calLink = () => process.env.CAL_LINK?.trim() || '';
const withCal = (t: string) => (calLink() ? `${t}\n\nBook an onboarding call: ${calLink()}` : t);

export async function loadLead(id: string): Promise<LeadFacts | null> {
  const r = await query<any>('SELECT mql_id, origin, landing_page_id, first_contact_date FROM leads WHERE mql_id = $1', [id]);
  return r[0] ?? null;
}
export async function loadPartner(id: string): Promise<PartnerFacts | null> {
  const r = await query<any>('SELECT partner_id, business_segment, lead_type, lead_behaviour_profile, days_since_signing, orders, top_negative_theme, top_theme, stage FROM partners WHERE partner_id = $1', [id]);
  return r[0] ? { ...r[0], days_since_signing: Number(r[0].days_since_signing), orders: Number(r[0].orders) } : null;
}

export async function makeDraft(type: EntityType, id: string, lang: Lang, step: number, regenerate = false): Promise<Draft | null> {
  if (type === 'lead') {
    const l = await loadLead(id); if (!l) return null;
    const { data, meta } = await generateOutreach(l, lang, { regenerate });
    const wa = step >= 7 ? data.followup_d7 : step >= 3 ? data.followup_d3 : data.whatsapp;
    return { whatsapp: wa, email_subject: data.email_subject, email_body: step === 0 ? data.email_body : wa, basedOn: leadFacts(l), meta, step };
  }
  const p = await loadPartner(id); if (!p) return null;
  const { data, meta } = await generateCoachPlan(p, lang, { regenerate });
  const s = step >= 14 ? data.day14 : step >= 7 ? data.day7 : data.day3;
  const escalate = p.stage === 'At risk' || p.stage === 'Dormant' ? { escalate: true, reason: data.escalation_reason } : { escalate: data.escalate_to_sr, reason: data.escalation_reason };
  return { whatsapp: s.message, email_subject: `Next step: ${s.focus}`, email_body: s.message, basedOn: partnerFacts(p), meta, plan: data, escalate, step };
}

const STATE_FOR_STEP = (type: EntityType, step: number) => (step >= 14 && type === 'partner' ? 'd14_sent' : step >= 7 ? 'd7_sent' : step >= 3 ? 'd3_sent' : 'd0_sent');
/** Days until the next scheduled touch after each state. */
const NEXT_GAP: Record<string, number> = { d0_sent: 3, d3_sent: 4, d7_sent: 7, d14_sent: 0 };

export async function sendOutreach(i: { type: EntityType; id: string; step: number; whatsapp: string; subject: string; body: string }): Promise<{ ok: boolean; results: SendResult[]; error?: string }> {
  const wa = withCal(i.whatsapp), mail = withCal(i.body);
  const blocked = guardMessage(i.whatsapp) ?? guardMessage(i.body) ?? guardMessage(i.subject);
  if (blocked) return { ok: false, results: [], error: blocked };
  const source = `outreach:${i.type}:${i.id.slice(0, 8)}:d${i.step}`;
  const results = [
    await sendWhatsApp({ text: wa, source }),
    await sendEmail({ subject: i.subject, text: mail, html: `<p>${mail.replace(/\n/g, '<br>')}</p>`, source }),
  ];
  try {
    for (const r of results) await query('INSERT INTO touches(entity_type, entity_id, channel, step, status, body) VALUES ($1,$2,$3,$4,$5,$6)', [i.type, i.id, r.channel, i.step, r.status, r.channel === 'email' ? mail : wa]);
    const state = STATE_FOR_STEP(i.type, i.step);
    const now = new Date(); const gap = NEXT_GAP[state] ?? 0;
    const next = gap ? new Date(now.getTime() + gap * 86400000).toISOString() : null;
    await query(`INSERT INTO sequences(entity_type, entity_id, state, step, last_touch_at, next_touch_at, channel) VALUES ($1,$2,$3,$4,$5,$6,'whatsapp')
      ON CONFLICT (entity_type, entity_id) DO UPDATE SET state = EXCLUDED.state, step = EXCLUDED.step, last_touch_at = EXCLUDED.last_touch_at, next_touch_at = EXCLUDED.next_touch_at`, [i.type, i.id, state, i.step, now.toISOString(), next]);
  } catch (e) { console.error('[outreach] bookkeeping failed:', (e as Error).message); }
  return { ok: results.every((r) => r.status !== 'failed'), results };
}
