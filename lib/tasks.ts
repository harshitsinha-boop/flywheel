/**
 * AI tasks. Each task = prompt builder + zod schema + fixture name.
 * `npm run ai:record` replays RECORD_CASES in live mode and rewrites fixtures/ai/*.json.
 * Rule for every prompt: use ONLY the facts passed in. No invented discounts, earnings or other leads' data.
 */
import { z } from 'zod';
import { generateJSON } from './ai';

export type Lang = 'en' | 'hi';
export const LANG_NAME: Record<Lang, string> = { en: 'English', hi: 'Hinglish (Hindi written in Latin letters, friendly and simple)' };

export const outreachSchema = z.object({
  whatsapp: z.string().describe('First WhatsApp message, max 55 words, 1 clear call to action'),
  email_subject: z.string(),
  email_body: z.string().describe('First email, 60-90 words'),
  followup_d3: z.string().describe('Day-3 WhatsApp follow-up, max 40 words'),
  followup_d7: z.string().describe('Day-7 WhatsApp follow-up, max 40 words'),
});
export type Outreach = z.infer<typeof outreachSchema>;

export const coachSchema = z.object({
  day3: z.object({ focus: z.string(), message: z.string().describe('WhatsApp nudge, max 45 words') }),
  day7: z.object({ focus: z.string(), message: z.string() }),
  day14: z.object({ focus: z.string(), message: z.string() }),
  escalate_to_sr: z.boolean(),
  escalation_reason: z.string(),
});
export type CoachPlan = z.infer<typeof coachSchema>;

export const reviewSchema = z.object({
  headline: z.string().describe('One sentence on the week'),
  highlights: z.array(z.string()).describe('3 short bullets: funnel, sources, reps'),
  decisions: z.array(z.string()).describe('Exactly 3 decisions for the Head of Partnerships'),
});
export type WeeklyReview = z.infer<typeof reviewSchema>;

export const judgeSchema = z.object({
  personalisation: z.number().min(1).max(5), clarity: z.number().min(1).max(5), cta: z.number().min(1).max(5), reason: z.string(),
});
export type Judge = z.infer<typeof judgeSchema>;

export interface LeadFacts {
  mql_id: string;
  origin: string;
  landing_page_id: string | null;
  first_contact_date: string;
}
export interface PartnerFacts {
  partner_id: string;
  business_segment: string;
  lead_type: string;
  lead_behaviour_profile: string;
  days_since_signing: number;
  orders: number;
  top_negative_theme: string | null;
  top_theme: string | null;
  stage: string;
}

const human = (s: string | null | undefined) => (s ?? 'unknown').replace(/_/g, ' ');

/** The facts the AI is allowed to use (also shown as "Based on:" in the UI and checked by the evals). */
export function leadFacts(l: LeadFacts): string[] {
  return [
    `came in via ${human(l.origin)}`,
    l.landing_page_id ? `landed on page ${l.landing_page_id.slice(0, 6)}` : 'landing page unknown',
    `first contact ${l.first_contact_date}`,
  ];
}
export function partnerFacts(p: PartnerFacts): string[] {
  const f = [`${human(p.business_segment)} seller (${human(p.lead_type)}, profile ${human(p.lead_behaviour_profile)})`, `signed ${p.days_since_signing} days ago`, `${p.orders} orders so far`];
  if (p.top_negative_theme) f.push(`buyers mention: ${p.top_negative_theme}`);
  return f;
}

export function outreachPrompt(l: LeadFacts, lang: Lang): string {
  return `You write outreach for a marketplace partnerships team signing new sellers.
Write in ${LANG_NAME[lang]}. Facts you may use (do NOT invent any others): ${leadFacts(l).join('; ')}.
Rules: no discounts, fees, earnings or revenue promises; no deadlines; never quote dates, years or any numbers (say "recently" instead of a date); do not mention scores or AI; no other lead's data; mention only the channel in the facts and never name or hint at any other channel (search, organic, ads, social, email, referral); do not include a booking link (it is added automatically). Be warm and specific to how they found us.`;
}
export function coachPrompt(p: PartnerFacts, lang: Lang): string {
  return `You coach new marketplace sellers who have not made their first sale. Write in ${LANG_NAME[lang]}.
Facts you may use (do NOT invent any others): ${partnerFacts(p).join('; ')}.
Plan a day 3 / day 7 / day 14 nudge sequence (catalogue fixes, pricing check, first-order promo ONLY if the team offers one, training call). If a buyer-feedback theme is given, reference it gently. Never promise earnings or specific discounts. Set escalate_to_sr when the partner is At risk or Dormant.`;
}

export const generateOutreach = (l: LeadFacts, lang: Lang = 'en', opts: { regenerate?: boolean } = {}) =>
  generateJSON(opts.regenerate ? `${outreachPrompt(l, lang)}\nUse a different angle than before. Seed: ${Date.now()}` : outreachPrompt(l, lang), outreachSchema, { task: 'outreach', key: `${l.origin}:${lang}`, tier: 'fast' });

export const generateCoachPlan = (p: PartnerFacts, lang: Lang = 'en', opts: { regenerate?: boolean } = {}) =>
  generateJSON(opts.regenerate ? `${coachPrompt(p, lang)}\nUse a different angle than before. Seed: ${Date.now()}` : coachPrompt(p, lang), coachSchema, { task: 'coach', key: `${p.top_negative_theme ?? 'none'}:${lang}`, tier: 'fast' });

export const generateWeeklyReview = (digest: string) =>
  generateJSON(`You are the analyst for a Head of Partnerships. From ONLY this digest write the weekly review and exactly 3 decisions.\n${digest}`, reviewSchema, { task: 'weekly_review', key: 'default', tier: 'smart' });

export const ORIGINS = ['organic_search', 'paid_search', 'social', 'unknown', 'direct_traffic', 'email', 'referral', 'other', 'display', 'other_publicities'] as const;
export const THEMES = ['late delivery', 'wrong or missing item', 'damaged or defective', 'great packaging / quality', 'fast and as described', 'seller never replied', 'none'] as const;

/** LLM judge for outreach drafts (live mode only in the evals; the mock fixture exists so the app never needs a key). */
export const generateJudge = (facts: string[], message: string) =>
  generateJSON(`You are a strict reviewer of outreach messages. Facts available about the lead: ${facts.join('; ')}.\nScore 1-5 for: personalisation (uses the facts without inventing), clarity, and call-to-action.\nMessage: \"\"\"${message}\"\"\"`, judgeSchema, { task: 'outreach_judge', key: 'default', tier: 'smart' });
