/**
 * The ONE file you edit to turn the starter into a new app.
 * Everything on Home / How-it-works / footer reads from here.
 */
export const APP = {
  name: 'Flywheel',
  tagline: 'Sign the right partners and get them to their first sale fast.',
  repoUrl: 'https://github.com/harshitsinha-boop/flywheel',
  problem: 'Marketplaces pay to sign sellers, then lose most of them before a first sale: reps chase the wrong leads and new partners go quiet.',
  agent: 'An AI engine scores supply-side leads, routes each to the best rep, runs WhatsApp + email outreach, and rescues new partners before they go quiet.',
  dataNote: {
    source: 'Olist Marketing Funnel (8,000 MQLs, 842 won deals) and Brazilian E-Commerce public datasets, Kaggle, Brazil 2017–18.',
    license: 'Both Kaggle datasets are listed as CC BY-NC-SA 4.0 (non-commercial, share-alike): confirm on the Kaggle pages before reusing. Code is MIT.',
    real: 'Leads, deals, orders and Portuguese reviews are real and anonymised. Models are trained offline on them. Amounts are R$ converted to ₹ at a live Frankfurter rate (toggle to R$).',
    simulated: 'Only 45% of won deals appear in the public orders sample, so “no orders” may mean “not in the sample”. Outreach goes to the owner’s own phone and inbox, standing in for the partner. AI text is a saved demo response unless AI_MODE=live. “Catalogue live” is approximated from first order.',
  },
  /** The full-viewport landing hero at `/` (copy for the hero; the lede is `agent` above). */
  landing: {
    badge: 'Partner acquisition engine',
    line1: 'Sign the right partners,',
    muted: 'then get them to a',
    accent: 'first sale.',
    primaryCta: 'Take the 60-second tour',
    secondaryCta: 'Try it yourself',
    navCta: 'How it works',
    navLinks: [
      { href: '/funnel', label: 'Funnel' },
      { href: '/leads', label: 'Lead inbox' },
      { href: '/partners', label: 'Onboarding board' },
      { href: '/economics', label: 'Economics' },
    ],
    video: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260808_075824_7c8a2ef3-826c-43ca-81a1-162429faa306.mp4',
  },
  nav: [
    { href: '/overview', label: 'Overview', icon: 'cilHome' },
    { href: '/funnel', label: 'Funnel', icon: 'cilFilter' },
    { href: '/leads', label: 'Lead inbox', icon: 'cilInbox' },
    { href: '/partners', label: 'Onboarding board', icon: 'cilPeople' },
    { href: '/sequences', label: 'Sequences', icon: 'cilLoopCircular' },
    { href: '/reps', label: 'Reps', icon: 'cilUser' },
    { href: '/economics', label: 'Economics', icon: 'cilCalculator' },
    { href: '/review', label: 'Weekly review', icon: 'cilNotes' },
    { href: '/automations', label: 'Automations', icon: 'cilBolt' },
    { href: '/how-it-works', label: 'How it works', icon: 'cilLightbulb' },
    { href: '/evals', label: 'Evals', icon: 'cilChartLine' },
  ],
  tour: [
    { selector: '[data-tour="hero"]', title: 'The story in 3 lines', text: 'The problem, what the engine does, and how well it works, measured and not just claimed.' },
    { selector: '[data-tour="kpis"]', title: 'The leak in numbers', text: 'Thousands of leads in, hundreds signed, and well under half sell. The gap between “signed” and “first sale” is the money.' },
    { selector: '[data-tour="steps"]', title: 'Follow the flywheel', text: 'Funnel shows the leaks, Lead inbox ranks leads and sends outreach, the Onboarding board rescues stuck partners.' },
    { selector: '[data-tour="evals"]', title: 'Honest evals', text: 'Model accuracy against simple baselines, including the numbers that are modest.' },
    { selector: '[data-tour="nav-how"]', title: 'Want the engineering?', text: 'How it works shows the architecture, models, integrations and eval results.' },
  ],
  models: [
    { role: 'Fast model (outreach, nudges)', env: 'GEMINI_FAST_MODEL', why: 'Short WhatsApp and email drafts, per lead.' },
    { role: 'Smart model (weekly review)', env: 'GEMINI_SMART_MODEL', why: 'Reads the whole funnel and recommends 3 decisions.' },
    { role: 'Lead and activation models', env: 'scikit-learn (pipeline/)', why: 'Gradient boosting trained offline; scores are stored as tables.' },
    { role: 'Review sentiment', env: 'cardiffnlp/twitter-xlm-roberta-base-sentiment', why: 'Multilingual model run offline on real Portuguese reviews.' },
  ],
  agentSteps: [
    'Score every new lead for win chance using only what is known when it arrives (origin, landing page, contact date).',
    'Recommend the rep with the best smoothed activation record for that kind of lead.',
    'Write a first WhatsApp + email and two follow-ups using only facts present for that lead.',
    'After signing, score the chance the partner makes a first sale within 90 days and track their stage.',
    'For stuck partners, read buyer-review themes, draft a day 3 / 7 / 14 nudge plan and escalate to the rep if at risk.',
    'Every send passes a content guard (no invented discounts or earnings) and is logged in the Outbox.',
  ],
  paidTier: [
    'Connect the real CRM and WhatsApp Business templates so outreach reaches actual partners.',
    'Retrain weekly on live signing and activation data, with proper holdout experiments for routing.',
    'Add live order and catalogue feeds to replace the first-order approximation.',
    'Use larger models for call summaries and negotiation coaching.',
  ],
  /** What each integration does IN THIS APP (shown on /how-it-works and in the README). */
  integrations: {
    slack: 'Posts the daily partner-rescue list and the weekly review to a team channel.',
    telegram: 'Same alerts, to a personal Telegram chat (alternative to Slack).',
    email: 'Sends the email half of every outreach sequence and the weekly review to the owner’s inbox.',
    whatsapp: 'Sends outreach and onboarding nudges to the owner’s own number, standing in for the partner.',
    langfuse: 'Records every AI call (task, model, time, tokens, cache hit) so outreach generation can be inspected.',
    fx: 'Converts Olist’s Brazilian reais to rupees at the latest central-bank rate.',
    ics: 'Builds a calendar invite for the onboarding call.',
    walink: 'Adds a “share on WhatsApp” link to drafts, opened on the viewer’s own phone.',
  },
  currency: 'INR' as 'INR' | 'AED' | 'USD',
};
export type AppConfig = typeof APP;
