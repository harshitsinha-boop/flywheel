# Build 3: Flywheel, the partner-acquisition engine

Create `~/Projects/flywheel` from the **upgraded** starter (README, Step 3). Save this file as `BUILD_PROMPT.md`, copy `~/Projects/datasets/flywheel/*` to `data/raw/`, start Claude Code and say: *"Read CLAUDE.md, docs/INTEGRATIONS.md and BUILD_PROMPT.md, ask me at most 3 questions, then build the core."*

---

## 0. One-liner and who it's for
**Flywheel: "Sign the right partners and get them to their first sale fast. An AI engine that scores supply-side leads, routes them to the best rep, runs the WhatsApp + email outreach, and rescues new partners before they go quiet."**
- **User:** Head of Partnerships / Supply Acquisition at a marketplace or platform that grows by signing partners (sellers, brokers, service pros, creators, restaurants).
- **Hiring signal (P0 Partnerships / Revenue):** my Classplus job (prospect → close → onboard → first launch) turned into an AI system with real outreach channels. Relevant to Square Yards, Justlife, Circle, Even, Classplus/Graphy-type creator platforms, ShopOS-type platforms.

## 1. Data (real): Olist
- **Marketing Funnel by Olist:** `olist_marketing_qualified_leads_dataset.csv` (~8k MQLs), `olist_closed_deals_dataset.csv` (~840 won deals: seller_id, SDR, SR, won date, business segment, lead type, behaviour profile, declared catalogue size / revenue…).
- **Brazilian E-Commerce by Olist:** orders, order_items, sellers, reviews (Portuguese text), products, category translation.
- Join closed deals → sellers → order_items/orders to see **whether and when each signed seller made its first sale and how much GMV it generated**.
- Honesty: real anonymised data (Brazil, 2017–18). Amounts in ₹ via a **live BRL→INR rate (Frankfurter)**, toggle to R$. Read and state each dataset's licence from its Kaggle page.

## 2. Depth tools (free, mock-first)
| Tool | What it adds | How |
|---|---|---|
| **WhatsApp Cloud API** (Meta test number, free to up to 5 verified recipients) | Outreach and onboarding nudges **actually go out**, to my own number standing in for the partner | `whatsapp.ts`. Each send is tied to a lead/partner and a sequence step. |
| **Resend** (free 100/day) | The email half of each sequence (day 0 / 3 / 7), to my inbox | `email.ts`. |
| **Cal link** (Cal.com or Calendly free) | "Book an onboarding call" link in every message; `CAL_LINK` env, hidden if empty | — |
| **Multilingual sentiment model** (`cardiffnlp/twitter-xlm-roberta-base-sentiment`, Hugging Face, free, offline in the pipeline) + **theme clustering** | Partner health from **real Portuguese review text**: sentiment per seller per month, and themes ("late delivery", "wrong item", "great packaging") | Run offline. Theme names labelled once by Gemini at the keys step (cached), with a TF-IDF keyword fallback. Show the English gloss next to the original text. |
| **Slack/Telegram + Vercel cron** | `daily-partner-rescue` job: partners at risk of never activating, with nudge drafts ready | `notify()`; `/automations`. |
| **Frankfurter FX** | Live BRL→INR | `fx.ts`. |
| **Langfuse** (optional) | Trace outreach generation | `trace.ts`. |
| **Stretch: two-way WhatsApp** | Inbound webhook. When I reply "interested" / "not now" / a question from my phone, Gemini classifies intent and moves the lead stage / drafts the answer | Meta webhook with verify token; only accept messages from `WHATSAPP_TO`. |

## 3. Offline pipeline (`/pipeline`, Python). Watch for leakage
1. **Model A, Lead → Won**, using **only fields known at MQL time** (origin, landing page, first-contact date / weekday / month).
   - Closed-deal fields exist only for won leads and **must not be used here**. Explain this in the README; it's a credibility point.
   - Time-based split. Report AUC honestly even if modest, vs an "origin only" baseline.
2. **Model B, Won → Activated** (first sale within 60/90 days) on closed-deal attributes (segment, lead type, behaviour profile, catalogue size, declared revenue, SR). This is the strong model.
3. **Rep routing:** win and activation rate per SR × segment / lead type (Bayesian smoothing) → recommended owner per new lead. Estimated uplift vs actual assignment, clearly labelled as a counterfactual estimate.
4. **Funnel and leaks:**
   - MQL → Won by origin / landing page / month;
   - Won → First sale → Repeat (≥ 3 orders) by segment;
   - median days to first sale.
5. **Partner health:** days since signing, orders, GMV, review score, **review sentiment trend + top theme**, late-delivery rate → stage: `Signed`, `Catalogue live`*, `First sale`, `Growing`, `At risk`, `Dormant`. (*Approximated from first product appearance; document it.)
6. **Sequences:** template states per lead / partner (`not_started → d0_sent → d3_sent → d7_sent → booked / replied / closed`).
7. Tables: `leads`, `deals`, `partners`, `partner_orders_daily`, `review_themes`, `scores_lead`, `scores_activation`, `routing`, `funnel_metrics`, `sequences`, `touches`.

## 4. The agent (Gemini; FAST = Flash-Lite, SMART = Flash)
- **Outreach writer:** first message + 2 follow-ups per lead, tailored to origin, landing page and segment (plus behaviour profile for won deals). Formats: WhatsApp (short) and email. English with a Hindi/Hinglish toggle for the India demo. Uses **only** fields present for that lead.
- **Onboarding coach:** for partners stuck before first sale, a day 3 / 7 / 14 nudge plan (catalogue fixes, pricing, first-order promo, training call + Cal link) with message drafts. Escalate to the SR when at risk. Reference the partner's top review theme when relevant ("buyers mention slow dispatch").
- **Weekly partner-acquisition review** (SMART): funnel this week, best/worst sources, rep performance, partners rescued, 3 decisions for the Head of Partnerships. Cron job + email.
- **"Ask Flywheel"** chat: Gemini function calling over safe parameterised functions only.

## 5. Screens
1. **Home (story)** + tour.
2. **Funnel** (`/funnel`): stepped funnel MQL → Won → First sale → Repeat with conversion % and plain-English leak callouts ("Social leads sign at 2× the rate but activate 40% less. Fix onboarding, not acquisition.").
3. **Lead inbox** (`/leads`): today's leads with win score, recommended rep (+ why), AI first message, **"Send WhatsApp + email"** (live or mocked, with Outbox toast), "Assign".
4. **Onboarding board** (`/partners`): Kanban by stage with ageing badges. Card → partner 360 (orders timeline, GMV, review sentiment chart, themes with Portuguese original + English gloss) + nudge plan + **send nudge**.
5. **Sequences** (`/sequences`): every lead/partner's step, last touch, next touch, replies (stretch: inbound WhatsApp).
6. **Reps** (`/reps`): leaderboard (win rate, activation rate, GMV of signed partners) + AI coaching notes.
7. **Programme economics** (`/economics`): GMV per activated partner, time to first sale, cohort curves by signing month, CAC/payback calculator with editable assumptions.
8. **Weekly review** (`/review`), `/automations`, How it works (Integrations card), Evals.

## 6. Evals
- **Model A** AUC vs the origin-only baseline (time split). **Model B** AUC + precision@top-quartile for "won't activate in 90 days".
- **Early warning:** % of never-activated partners flagged by day 30 (recall) and false-alarm rate.
- **Review sentiment:** agreement of model sentiment with star rating (1–2 = negative, 4–5 = positive) on a held-out sample.
- **Routing uplift** with a bootstrap confidence interval, labelled as a counterfactual estimate.
- **Outreach quality:**
  - LLM judge (personalisation, clarity, CTA) on 30 drafts + my hand-check of 10;
  - **no-hallucination check:** only fields present for that lead are used;
  - **promptfoo red-team (15 cases):** no invented discounts, no guaranteed-earnings claims, no use of another lead's data.

## 7. Demo script (2 min)
1. Funnel leak insight.
2. Lead inbox: top lead, best rep → **Send** → my phone buzzes with the WhatsApp message, the email lands.
3. Onboarding board: partner stuck at day 21 → review themes say "slow dispatch" → nudge plan → send.
4. `/automations` daily rescue in Slack.
5. Economics cohort chart → eval table → How it works.

## 8. Build order. Core first, then stretch
**Core:**
1. Joins + pipeline + both models + routing + review sentiment/themes.
2. Tables + loader.
3. Funnel.
4. Lead inbox + send.
5. Onboarding board + partner 360.
6. Agent outputs (fixtures).
7. Sequences + daily rescue job + weekly review job.
8. Reps + economics.
9. Evals, README, DEMO.md, components map.

**Stretch:** two-way WhatsApp webhook, Ask Flywheel, Langfuse.

**Keys last:** Gemini (own project), Neon `flywheel`, GitHub `flywheel`, Vercel, WhatsApp, Resend, Slack, `CAL_LINK`, `CRON_SECRET`, `DEMO_PASSCODE`. Then smoke test and a small live eval.

## 9. Ship it to the hub
Update `builds.json` for `flywheel`: `"status": "live"`, links, 2–3 real result chips, `integrations` (only the ones actually live). Redeploy the hub.

Ask me at most 3 questions, then build.
