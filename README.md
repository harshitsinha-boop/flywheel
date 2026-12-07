# Flywheel
[![CI](https://github.com/harshitsinha-boop/flywheel/actions/workflows/ci.yml/badge.svg)](https://github.com/harshitsinha-boop/flywheel/actions/workflows/ci.yml)
> Sign the right partners and get them to their first sale fast. An AI engine that scores supply-side leads, routes them to a rep, runs WhatsApp + email outreach, and rescues new partners before they go quiet.

**Live demo:** https://flywheel-lovat-theta.vercel.app · **Demo video:** _add_ · Script: [`docs/DEMO.md`](docs/DEMO.md)

## The problem
Marketplaces pay to sign sellers, then lose most of them before a first sale. In the Olist data, **842 of 8,000 leads signed (10.5%) and only about 39% of signed partners have a first sale within 90 days** (in the public orders sample). Signing isn't the bottleneck; activation is.

## What it does
- **Funnel** (`/funnel`): leads → signed → first sale → repeat, by source, landing page, month and segment, with leaks written in plain English from the numbers.
- **Lead inbox** (`/leads`): ranks un-signed leads by win score, recommends a rep (with a capacity limit so one star rep doesn't get everything), drafts WhatsApp + email in English or Hinglish, and **sends** them.
- **Onboarding board** (`/partners`): Kanban by stage with ageing badges. A partner card shows orders, sentiment trend, buyer-review themes (Portuguese original + gloss) and a day 3 / 7 / 14 nudge plan with **send**.
- **Sequences**, **Reps** (smoothed leaderboard + coaching notes), **Programme economics** (cohort curves, editable CAC / payback), **Weekly review**, **Automations** (daily partner rescue, weekly review).
- Every AI text is labelled ✨, shows the facts it used, can be edited or regenerated, and passes a content guard (no invented discounts or earnings) before it is sent.

## Results (real numbers: `npm run eval`, [`evals/REPORT.md`](evals/REPORT.md), in-app `/evals`)
| Metric | Result | Baseline | Target |
|---|---|---|---|
| Lead → won AUC (time split, n=2,400, MQL-time fields only) | 65.8% | origin-only 61.9% | ≥ 60% ✅ |
| Won → activated AUC (time split, n=225) | 61.1% | 50% | ≥ 70% ❌ below target |
| Precision of “won’t activate” flags, worst quartile | 69.6% | 55.6% base rate | ≥ 70% ❌ below target |
| Never-activated partners flagged by day 30 (recall) | 64% | – | ≥ 60% ✅ |
| False-alarm rate of that rule | 20.6% | – | ≤ 25% ✅ |
| Review sentiment agrees with stars (xlm-roberta, 1,534 reviews) | 84.4% | – | ≥ 80% ✅ |
| Routing: observed activation, recommended rep vs others | −4.8 pts (n=15 vs 210) | – | ≥ 0 ❌ below target |
| Drafts using only that lead’s facts (30 live Gemini drafts, checked by the send guard) | 97% (1 failed: a promise-like phrase) | – | 100% ❌ below target |
| LLM judge: personalisation, clarity, CTA (30 drafts, Gemini smart model) | 3.23 / 5 | – | ≥ 4 / 5 ❌ below target |

What these mean, honestly:
- **The activation model (Model B) is weak** (AUC 0.61) and misses its target; it is only a modest improvement over the base rate. The README, UI and evals say so.
- **Lead scoring is modest by design**: at first contact only origin, landing page and date are known. Closed-deal fields (segment, lead type, rep, …) exist only for won leads and are **excluded** to avoid leakage; a unit test enforces this.
- **Routing is a hypothesis, not a result.** A model-based counterfactual says +13.5 points (CI 12.2–14.7), but it picks the best of many noisy rep rates and was never validated; the one outcome check we can run goes the other way on a tiny sample. Treat it as something to A/B test.
- The early-warning numbers use an in-sample score. The LLM judge (30 drafts) only runs with `AI_MODE=live` and is a model grading a model, so treat 3.23/5 as a rough signal; the 10-draft hand-check in [`evals/HANDCHECK.md`](evals/HANDCHECK.md) is **left for the author to fill in**.
- Targets were fixed from what each use case needs and not tuned after seeing results. The author did see the pipeline output before writing the eval file, so treat them as defensible defaults, not pre-registered thresholds.

## How it works
```mermaid
flowchart LR
  O[(Olist data)] --> P[Python pipeline<br/>models · routing · sentiment]
  P -->|CSVs| DB[(Postgres: PGlite local / Neon prod)]
  U([Browser]) --> UI[Next.js 15 + CoreUI] --> API[API routes]
  API --> DB
  API --> AI{{lib/ai.ts: queue + cache}}
  AI -->|AI_MODE=mock| FX[fixtures/ai/*.json]
  AI -->|AI_MODE=live| G[Gemini]
  API --> OUT[WhatsApp · Resend · Slack] --> OB[(Outbox)]
  CR[Vercel cron] --> API
```
More: the in-app **How it works** page and [`docs/COMPONENTS_MAP.md`](docs/COMPONENTS_MAP.md).

**Pipeline** (`pipeline/flywheel_prep.py`): Model A (lead → won) and Model B (won → activated) are scikit-learn gradient boosting with time-based splits; rep routing uses Beta-smoothed activation per rep × lead type; sentiment is `cardiffnlp/twitter-xlm-roberta-base-sentiment` on real Portuguese reviews (run offline in `pipeline/sentiment_score.py`, cached in `data/sentiment_cache.csv`); themes are keyword-based with a TF-IDF/KMeans view saved for Gemini labelling at the keys step.

**Partner stages:** `Signed` (no order yet, < 30 days) · `Catalogue live`* (no order, 7–30 days, activation score ≥ 0.5) · `First sale` · `Growing` (3+ orders and 2+ in the last 60 days) · `At risk` (no order after 30 days, or no orders in 60 days, or poor reviews) · `Dormant` (no order for 90 days). *Approximated: Olist has no catalogue event, so this is a proxy and is documented as one.

**Time:** the data ends 2018-10-17, which the app treats as “today”.

## Integrations
Mock-first: each is live only when all its env vars are set; otherwise actions land in the Outbox on `/automations` as “would have sent…”. Messages only ever go to the owner (`WHATSAPP_TO`, `RESEND_TO`), standing in for the partner. Details: [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md). Table generated by `npm run docs:integrations`. Also: `CAL_LINK` (Cal.com / Calendly) adds a booking link to every message; hidden if empty.

<!-- INTEGRATIONS:START -->
| Tool | What it does in this app | Env vars | Free tier | Docs |
|---|---|---|---|---|
| Slack alerts | Posts the daily partner-rescue list and the weekly review to a team channel. | `SLACK_WEBHOOK_URL` | Incoming webhooks are free | [docs](https://api.slack.com/messaging/webhooks) |
| Telegram alerts | Same alerts, to a personal Telegram chat (alternative to Slack). | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Bots are free | [docs](https://core.telegram.org/bots/api#sendmessage) |
| Email (Resend) | Sends the email half of every outreach sequence and the weekly review to the owner’s inbox. | `RESEND_API_KEY`, `RESEND_TO`, `RESEND_FROM (optional)` | 100/day, 3,000/month. Until a domain is verified, the test sender only delivers to your own Resend account email | [docs](https://resend.com/docs/api-reference/emails/send-email) |
| WhatsApp (Cloud API) | Sends outreach and onboarding nudges to the owner’s own number, standing in for the partner. | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TO` | Meta’s free test number can message up to 5 verified recipients | [docs](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages) |
| Langfuse tracing | Records every AI call (task, model, time, tokens, cache hit) so outreach generation can be inspected. | `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL` | Hobby plan: free, 50k units/month | [docs](https://langfuse.com/docs/observability/sdk/instrumentation) |
| FX rates (Frankfurter) | Converts Olist’s Brazilian reais to rupees at the latest central-bank rate. | none | Free, no key | [docs](https://frankfurter.dev) |
| Calendar invites (.ics) | Builds a calendar invite for the onboarding call. | none | No API | [docs](https://datatracker.ietf.org/doc/html/rfc5545) |
| WhatsApp share links | Adds a “share on WhatsApp” link to drafts, opened on the viewer’s own phone. | none | No API (wa.me link) | [docs](https://faq.whatsapp.com/5913398998672934) |
<!-- INTEGRATIONS:END -->

## Dataset & honesty note
- **Source:** Olist Marketing Funnel (8,000 MQLs, 842 closed deals) and Brazilian E-Commerce (orders, items, sellers, reviews) on Kaggle. Real, anonymised, Brazil 2017–18.
- **Licence:** both Kaggle datasets were listed as **CC BY-NC-SA 4.0** when I last saw them (non-commercial, share-alike). **Re-check each Kaggle page before reuse**: I could not fetch them from the build environment. The raw CSVs are not committed (`data/raw/` is git-ignored); derived tables in `data/processed/` are.
- **Real:** leads, deals, orders, reviews, and the models trained on them. Amounts are R$ converted to ₹ at a live Frankfurter rate (toggle to R$; fixed fallback if the API is down).
- **Caveats:** only 45% of won deals appear in the public orders sample, so “no orders” may mean “not in the sample”. That is why many partners show as Dormant, and why activation is a floor. Outreach goes to my own phone and inbox. AI text is a recorded demo response unless `AI_MODE=live`. The English “gloss” beside a Portuguese review is the theme description, not a translation, until Gemini is connected.

## Free-tier stack
Vercel Hobby · Neon Free · Gemini API free tier · GitHub public repos · Meta WhatsApp test number · Resend free · Frankfurter. No credit card.

**With a paid tier I would…** connect the real CRM and WhatsApp Business templates, retrain weekly on live data, run a proper randomised test of rep routing, and add live catalogue and order feeds.

## Run locally (no keys, no accounts)
```bash
npm install
npm run dev          # migrates + loads data/processed + runs evals, then http://localhost:3000
npm test && npm run lint && npm run typecheck
```
Uses embedded Postgres (PGlite, `.data/`) and recorded AI responses. To regenerate the data (needs the Olist CSVs in `data/raw/`):
```bash
python3 -m venv .venv && .venv/bin/pip install -r pipeline/requirements.txt
npm run data:prep    # add --no-hf via `.venv/bin/python pipeline/flywheel_prep.py --no-hf` to skip the sentiment model
```

## Deploy (keys come last)
```bash
npm run setup:keys   # Gemini key → models → Neon → GitHub → Vercel → smoke test
```
Then set `WHATSAPP_*`, `RESEND_*`, `SLACK_WEBHOOK_URL`, `CAL_LINK`, `CRON_SECRET` and `DEMO_PASSCODE` in Vercel. Once any channel is live, sending and “Run now” require `DEMO_PASSCODE`. `npm run ai:record` replaces the demo fixtures with real Gemini output; `npm run eval:redteam` runs the 15-case promptfoo red-team (via `npx`; 12 attacks + 3 controls).

| Script | What it does |
|---|---|
| `db:migrate` / `db:load` | Apply `db/migrations/*.sql` / bulk-load `data/processed/*.csv` |
| `data:prep` | Run the offline pipeline |
| `ai:models` / `ai:record` | Pick Gemini models / regenerate fixtures from live Gemini |
| `eval` / `eval:redteam` | Evals → `evals/REPORT.md` + `/evals`; promptfoo red-team |
| `send:test` | Send one live test message to yourself (`slack`, `telegram`, `email`, `whatsapp`, `langfuse`) |
| `smoke` | Check pages, data and an AI action on any URL |

## Not built yet
Stretch items from the brief: two-way WhatsApp webhook (replies are marked by hand on `/sequences`), the “Ask Flywheel” function-calling chat, and Langfuse wiring beyond the starter's tracer.

## Credits
UI built with [CoreUI](https://coreui.io) (`@coreui/coreui`, `@coreui/react`, `@coreui/icons-react`, `@coreui/react-chartjs`) — MIT, © creativeLabs Łukasz Holeczek; layout modelled on the [CoreUI Free Bootstrap Admin Template](https://github.com/coreui/coreui-free-bootstrap-admin-template). Charts: Chart.js (MIT). Tour: driver.js (MIT). Diagrams: Mermaid (MIT). Database: PGlite, Neon. AI: Google Gemini. Sentiment: CardiffNLP XLM-T. Data: Olist (Kaggle).

MIT licensed (code) – see [LICENSE](LICENSE).
