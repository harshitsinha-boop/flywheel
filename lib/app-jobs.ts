/** Flywheel's scheduled jobs: daily partner rescue + weekly acquisition review. Vercel Hobby cron: daily at most. */
import { query } from './db';
import { notify } from './integrations/notify';
import { sendEmail } from './integrations/email';
import { sendWhatsApp } from './integrations/whatsapp';
import { generateCoachPlan } from './tasks';
import { loadPartner } from './outreach';
import { buildWeeklyReview } from './review';
import type { JobDef } from './jobs';

const appUrl = () => process.env.APP_URL || 'http://localhost:3000';
const tally = (o: { status: string }[]) => `${o.filter((x) => x.status === 'sent').length} sent, ${o.filter((x) => x.status === 'mocked').length} mocked, ${o.filter((x) => x.status === 'failed').length} failed`;

export const APP_JOBS: JobDef[] = [
  {
    id: 'daily-partner-rescue',
    title: 'Daily partner rescue',
    description: 'Finds signed partners at risk of never selling, drafts a nudge for each, and posts the list to Slack, email and WhatsApp.',
    scheduleHuman: 'Every day at 08:30 India time',
    cron: '0 3 * * *',
    async run() {
      const rows = await query<any>(`SELECT partner_id, business_segment, days_since_signing, top_negative_theme, stage, p_activate FROM partners p
        LEFT JOIN sequences s ON s.entity_type='partner' AND s.entity_id = p.partner_id
        WHERE p.orders = 0 AND p.days_since_signing BETWEEN 14 AND 120 AND p.stage IN ('At risk','Signed','Catalogue live') AND coalesce(s.state,'not_started') = 'not_started'
        ORDER BY p.p_activate DESC LIMIT 10`);
      if (!rows.length) return { summary: 'No partners need a rescue today.', outbox: [] };
      const lines: string[] = [];
      for (const r of rows.slice(0, 5)) {
        const p = await loadPartner(r.partner_id); if (!p) continue;
        const { data } = await generateCoachPlan(p, 'en');
        lines.push(`${p.partner_id} (${p.business_segment.replace(/_/g, ' ')}, day ${p.days_since_signing}${p.top_negative_theme ? `, buyers: ${p.top_negative_theme}` : ''}): "${data.day3.message}"`);
      }
      const text = `${rows.length} partners are at risk of never making a first sale. Nudge drafts ready for the top ${lines.length}.`;
      const outbox = [
        await notify({ title: 'Daily partner rescue', text: `${text}\n${lines.map((l) => `• ${l}`).join('\n')}`, level: 'warning', link: { label: 'Open onboarding board', url: `${appUrl()}/partners` }, source: 'daily-partner-rescue' }),
        await sendEmail({ subject: `Partner rescue: ${rows.length} partners need a nudge`, text: `${text}\n\n${lines.join('\n\n')}`, html: `<h2>Daily partner rescue</h2><p>${text}</p><ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>`, source: 'daily-partner-rescue' }),
        await sendWhatsApp({ text: `Partner rescue: ${text}`, source: 'daily-partner-rescue' }),
      ];
      return { summary: `${rows.length} partners flagged; ${tally(outbox)}.`, outbox };
    },
  },
  {
    id: 'weekly-review',
    title: 'Weekly partner-acquisition review',
    description: 'The smart model reads the funnel, sources and reps and recommends 3 decisions for the Head of Partnerships.',
    scheduleHuman: 'Every Monday at 09:00 India time',
    cron: '30 3 * * 1',
    async run() {
      const { facts, review } = await buildWeeklyReview();
      const text = `${review.headline}\n${review.highlights.map((h) => `• ${h}`).join('\n')}\nDecisions:\n${review.decisions.map((d, i) => `${i + 1}. ${d}`).join('\n')}`;
      const outbox = [
        await notify({ title: 'Weekly partner-acquisition review', text, level: 'info', link: { label: 'Open review', url: `${appUrl()}/review` }, source: 'weekly-review' }),
        await sendEmail({ subject: 'Weekly partner-acquisition review', text: `${text}\n\nBased on:\n${facts.join('\n')}`, html: `<h2>${review.headline}</h2><ul>${review.highlights.map((h) => `<li>${h}</li>`).join('')}</ul><h3>3 decisions</h3><ol>${review.decisions.map((d) => `<li>${d}</li>`).join('')}</ol><p><small>${facts.join('<br>')}</small></p>`, source: 'weekly-review' }),
      ];
      return { summary: `Review generated; ${tally(outbox)}.`, outbox };
    },
  },
];
