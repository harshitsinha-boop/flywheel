/**
 * Plain-English glossary. Every jargon term used in the UI should live here so
 * <Explain term="..."> always has a one-sentence answer. Add per-app terms below.
 */
export const GLOSSARY: Record<string, string> = {
  'risk score': 'A 0–100 number: the higher it is, the more likely this account is to leave soon.',
  churn: 'When a customer stops paying or using the product.',
  mrr: 'Monthly recurring revenue: what the customer pays us every month.',
  'safety stock': "Extra units kept so you don't run out if demand spikes.",
  llm: 'Large language model: the kind of AI that reads and writes text (e.g. Gemini).',
  fixture: 'A saved AI answer, replayed instead of calling the AI again, so the demo works offline.',
  cache: 'A saved copy of an earlier answer so repeat clicks are instant and free.',
  'free tier': 'The no-cost plan of a cloud service, with usage limits.',
  eval: 'A repeatable test that measures how well the agent does, in numbers.',
  grounding: 'Making the AI base its answer on real data or search results instead of guessing.',
  precision: 'Of everything the agent flagged, the share that was actually right.',
  recall: 'Of everything that really mattered, the share the agent caught.',
  mql: 'Marketing-qualified lead: someone who showed interest in selling with us, before a rep has spoken to them.',
  activation: 'A signed partner who makes their first sale within 90 days of signing.',
  'win score': 'A 0–100% estimate of how likely this lead is to sign, from how they found us. Modest by design: little is known about a lead at that point.',
  sr: 'Sales rep: the person who closes the deal and onboards the partner.',
  leakage: 'Using information the model could not have known at prediction time. We avoid it: lead scoring uses only fields known at first contact.',
  'smoothing': 'Shrinking a small sample toward the overall average so a rep with 3 deals is not ranked on luck.',
  cac: 'Customer acquisition cost: what it costs, on average, to sign one partner.',
  payback: 'How long a partner takes to earn back what it cost to sign them.',
  auc: 'A 0–100% score for how well a model ranks risky cases above safe ones (50% = coin flip).',
  'top-decile lift': 'How many times more likely the riskiest 10% are to be real problems than a random 10%.',
};

export function explain(term: string): string | undefined {
  return GLOSSARY[term.trim().toLowerCase()];
}
