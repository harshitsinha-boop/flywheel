# Eval report

_Generated 2026-12-07T15:50:39.517Z · AI mode: **live**_

| Suite | Metric | Value | Target | Pass |
|---|---|---|---|---|
| lead scoring | Lead → won: ranking accuracy (AUC) | 65.8% | ≥ 60% | ✅ |
| lead scoring | Lift over origin-only baseline | 3.9 pts | ≥ 1 pts | ✅ |
| activation model | Won → activated: ranking accuracy (AUC) | 61.1% | ≥ 70% | ❌ below target |
| activation model | Precision of “won’t activate” flags (worst quartile) | 69.6% | ≥ 70% | ❌ below target |
| early warning | Never-activated partners flagged by day 30 | 64% | ≥ 60% | ✅ |
| early warning | False-alarm rate (flagged but later activated) | 20.6% | ≤ 25% | ✅ |
| review sentiment | Sentiment agrees with star rating | 84.4% | ≥ 80% | ✅ |
| routing | Routing: observed activation, recommended rep vs others | -4.8 pts | ≥ 0 pts | ❌ below target |
| routing | Routing uplift, model-based estimate (not validated) | 13.48 pts | – | – |
| outreach quality | Drafts using only that lead’s facts | 97% | ≥ 100% | ❌ below target |
| outreach quality | LLM judge: personalisation, clarity, CTA (avg of 5) | 3.23/5 | ≥ 4/5 | ❌ below target |
| data | Data integrity checks passing | 100% | ≥ 100% | ✅ |



## Notes
- **Lead → won: ranking accuracy (AUC)** – Held-out last 30% of leads by first-contact date (n=2400). Uses ONLY fields known at MQL time (origin, landing page, weekday, month): closed-deal fields are excluded to avoid leakage. Random = 50%.
- **Lift over origin-only baseline** – Baseline = logistic regression on origin alone (AUC 61.9%). A modest score is expected: little is known at first contact.
- **Won → activated: ranking accuracy (AUC)** – Time-split on won date, 225 held-out deals with 90+ days of history. Only 45% of won deals map to sellers in the public Olist orders sample; a deal with no orders is labelled not activated, which may under-count real activation.
- **Precision of “won’t activate” flags (worst quartile)** – Of the quarter of partners we rate least likely to activate, this share really did not. Base rate of non-activation: 55.6%.
- **Never-activated partners flagged by day 30** – no first sale by day 30 AND activation score below median. n=428. In-sample score; ground truth shaped by the Olist sample coverage.
- **False-alarm rate (flagged but later activated)** – Share of partners who did activate that the day-30 rule would have flagged anyway.
- **Sentiment agrees with star rating** – cardiffnlp/twitter-xlm-roberta-base-sentiment, zero-shot, on 1534 reviews rated 1–2 (negative) or 4–5 (positive); neutral predictions count as non-negative. Real Portuguese text; stars are a noisy label.
- **Routing: observed activation, recommended rep vs others** – On 225 later deals, those that happened to be assigned to the rep we would have recommended activated at 40% (n=15) vs 45% otherwise (n=210). Tiny sample and not randomised, so this neither proves nor disproves routing: it simply does NOT support the uplift estimate yet.
- **Routing uplift, model-based estimate (not validated)** – Counterfactual: smoothed rep rates fitted on earlier deals (95% bootstrap CI 12.24 to 14.71). The estimate picks the best of several noisy rep rates, so it is optimistic by construction, and it was never checked against outcomes. Counterfactual estimate. Rates are fitted on earlier deals and applied to later ones; assumes rep skill transfers and ignores that reps were not randomly assigned. The observed split is confounded.
- **Drafts using only that lead’s facts** – 30 drafts (3 per origin, 5 messages each) checked: no discounts, earnings, numbers or deadlines, and no phrase from another lead's origin. mode=live failed=other:promise
- **LLM judge: personalisation, clarity, CTA (avg of 5)** – 30 drafts judged by the smart model. Pair with the hand-check in evals/HANDCHECK.md.
- **Data integrity checks passing** – 8000 leads; scores in 0–1, every deal has a lead, every partner a deal, every stage valid. Violations: 0.
