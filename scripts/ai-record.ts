import './_env';
import { closeDb, migrate } from '../lib/db';
import { ensureDemoData } from '../lib/loader';
import { writeFixture, aiMode, generateJSON } from '../lib/ai';
import { guardMessage } from '../lib/outreach';
import { foreignOriginLeak } from '../evals/run';
import { coachPrompt, coachSchema, outreachPrompt, outreachSchema, ORIGINS, THEMES, type Lang } from '../lib/tasks';

/** Regenerates fixtures/ai/outreach.json + coach.json from LIVE Gemini so mock mode mirrors real output. ~(10 origins + 7 themes) x 2 languages calls. */
if (aiMode() !== 'live') {
  console.error('Set AI_MODE=live (plus GEMINI_API_KEY and model ids) before recording.');
  process.exit(1);
}
await migrate();
await ensureDemoData();
const langs: Lang[] = (process.env.RECORD_LANGS?.split(',') as Lang[]) ?? ['en', 'hi'];
for (const lang of langs) {
  for (const origin of ORIGINS) {
    // Record only drafts that pass the same guard the app enforces before sending (no promises, no other lead's origin). Retry with a new angle if not.
    const base = outreachPrompt({ mql_id: 'x', origin, landing_page_id: null, first_contact_date: '2018-03-01' }, lang);
    let data: any;
    for (let attempt = 0; attempt < 5; attempt++) {
      ({ data } = await generateJSON(attempt ? `${base}\nUse a different angle than before. Seed: ${attempt}-${Date.now()}` : base, outreachSchema, { task: 'outreach', key: `${origin}:${lang}` }));
      const texts = [data.whatsapp, data.email_body, data.followup_d3, data.followup_d7];
      if (!texts.some((t: string) => guardMessage(t) || foreignOriginLeak(t, origin))) break;
      console.log(`  retry outreach/${origin}:${lang} (draft failed the guard)`);
    }
    writeFixture('outreach', `${origin}:${lang}`, data);
    if (origin === 'organic_search' && lang === 'en') writeFixture('outreach', 'default', data);
    console.log(`  recorded outreach/${origin}:${lang}`);
  }
  for (const theme of THEMES) {
    const { data } = await generateJSON(coachPrompt({ partner_id: 'x', business_segment: 'home_decor', lead_type: 'online_medium', lead_behaviour_profile: 'cat', days_since_signing: 21, orders: 0, top_negative_theme: theme === 'none' ? null : theme, top_theme: null, stage: 'At risk' }, lang), coachSchema, { task: 'coach', key: `${theme}:${lang}` });
    writeFixture('coach', `${theme}:${lang}`, data);
    if (theme === 'none' && lang === 'en') writeFixture('coach', 'default', data);
    console.log(`  recorded coach/${theme}:${lang}`);
  }
}
await closeDb();
