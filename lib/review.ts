/** Weekly partner-acquisition review: facts computed from the data, narrative written by the SMART model. */
import { funnelCallouts, funnelRows, repStats, headline, partnersBoard } from './flywheel';
import { generateWeeklyReview, type WeeklyReview } from './tasks';
import type { AiMeta } from './ai';

export async function reviewDigest(): Promise<{ facts: string[]; digest: string }> {
  const [rows, reps, kpi, board] = await Promise.all([funnelRows(), repStats(), headline(), partnersBoard()]);
  const all = rows.find((r) => r.dimension === 'overall');
  const origins = rows.filter((r) => r.dimension === 'origin' && r.mqls >= 100).map((o) => ({ ...o, win: o.won / o.mqls, act: o.activated / Math.max(1, o.won) }));
  const bestSrc = [...origins].sort((a, b) => b.win - a.win)[0];
  const worstAct = [...origins.filter((o) => o.won >= 30)].sort((a, b) => a.act - b.act)[0];
  const rescue = board.filter((p) => ['At risk', 'Signed', 'Catalogue live'].includes(p.stage) && p.orders === 0 && p.days_since_signing >= 14 && p.days_since_signing <= 120);
  const nudged = board.filter((p) => p.state !== 'not_started').length;
  const facts: string[] = [];
  if (all && kpi) facts.push(`Funnel: ${all.mqls.toLocaleString()} leads → ${all.won} signed (${((all.won / all.mqls) * 100).toFixed(1)}%) → ${all.activated} sold within 90 days (${((all.activated / Math.max(1, all.won)) * 100).toFixed(0)}% of signed).`);
  if (bestSrc) facts.push(`Best source for signing: ${bestSrc.key.replace(/_/g, ' ')} (${(bestSrc.win * 100).toFixed(1)}% of leads sign).`);
  if (worstAct) facts.push(`Weakest activation: ${worstAct.key.replace(/_/g, ' ')} (${(worstAct.act * 100).toFixed(0)}% of signed partners sell).`);
  if (reps.length) facts.push(`Reps: ${reps[0].name} leads on smoothed activation (${(reps[0].smoothed * 100).toFixed(0)}%); ${reps[reps.length - 1].name} is lowest (${(reps[reps.length - 1].smoothed * 100).toFixed(0)}%).`);
  facts.push(`Rescue pool: ${rescue.length} partners with no first sale between day 14 and day 120; ${nudged} partners have been nudged so far.`);
  for (const c of funnelCallouts(rows)) facts.push(c.text);
  return { facts, digest: facts.map((f) => `- ${f}`).join('\n') };
}

export async function buildWeeklyReview(): Promise<{ facts: string[]; review: WeeklyReview; meta: AiMeta }> {
  const { facts, digest } = await reviewDigest();
  const { data, meta } = await generateWeeklyReview(digest);
  return { facts, review: data, meta };
}
