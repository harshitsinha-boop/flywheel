"""Flywheel offline pipeline: Olist marketing funnel + marketplace -> clean CSVs in data/processed.

Run: .venv/bin/python pipeline/flywheel_prep.py [--no-hf]
Leakage rule: Model A uses ONLY fields known at MQL time (origin, landing page, first-contact
date parts). Closed-deal fields exist only for won leads and are never used there.
"""
import argparse, json, re, sys
from pathlib import Path
import numpy as np, pandas as pd
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.cluster import KMeans

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "data" / "raw", ROOT / "data" / "processed"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(42)
AS_OF = pd.Timestamp("2018-10-17")          # last order in the dataset = demo "today"
ACT_DAYS = 90
ap = argparse.ArgumentParser(); ap.add_argument("--no-hf", action="store_true"); ap.add_argument("--max-reviews", type=int, default=4000)
ARGS = ap.parse_args()
metrics = {}

def rd(n, **k): return pd.read_csv(RAW / f"olist_{n}_dataset.csv", **k)

# ---------- load ----------
mql = rd("marketing_qualified_leads", parse_dates=["first_contact_date"])
deals = rd("closed_deals", parse_dates=["won_date"])
sellers, items = rd("sellers"), rd("order_items")
orders = rd("orders", parse_dates=["order_purchase_timestamp", "order_delivered_customer_date", "order_estimated_delivery_date"])
reviews = rd("order_reviews", parse_dates=["review_creation_date"])
prods = rd("products"); tr = pd.read_csv(RAW / "product_category_name_translation.csv")
mql["origin"] = mql["origin"].fillna("unknown")
mql["landing_page_id"] = mql["landing_page_id"].fillna("unknown")

# ---------- seller activity ----------
oi = items.merge(orders[["order_id", "order_purchase_timestamp", "order_status", "order_delivered_customer_date", "order_estimated_delivery_date"]], on="order_id")
oi = oi[oi.order_status != "canceled"]
oi["day"] = oi.order_purchase_timestamp.dt.normalize()
oi["late"] = (oi.order_delivered_customer_date > oi.order_estimated_delivery_date).astype(float)
oi.loc[oi.order_delivered_customer_date.isna(), "late"] = np.nan
first = oi.groupby("seller_id").day.min().rename("first_sale_date")
sell_ord = oi.groupby("seller_id").order_id.nunique().rename("orders")
sell_gmv = oi.groupby("seller_id").price.sum().rename("gmv_brl")
sell_late = oi.groupby("seller_id").late.mean().rename("late_rate")
first_prod = oi.groupby("seller_id").day.min().rename("catalogue_live_date")  # approximation (documented)

d = deals.merge(first, on="seller_id", how="left").merge(sell_ord, on="seller_id", how="left").merge(sell_gmv, on="seller_id", how="left").merge(sell_late, on="seller_id", how="left")
d["orders"] = d.orders.fillna(0).astype(int); d["gmv_brl"] = d.gmv_brl.fillna(0.0)
d["won_day"] = d.won_date.dt.normalize()
d["days_to_first_sale"] = (d.first_sale_date - d.won_day).dt.days
d["days_since_signing"] = (AS_OF - d.won_day).dt.days.clip(lower=0)
d["observable"] = d.days_since_signing >= ACT_DAYS
d["activated_90"] = ((d.days_to_first_sale <= ACT_DAYS) & d.days_to_first_sale.notna()).astype(int)
d["repeat"] = (d.orders >= 3).astype(int)
for c in ["business_segment", "lead_type", "lead_behaviour_profile", "business_type", "has_company", "has_gtin", "average_stock"]:
    d[c] = d[c].fillna("unknown").astype(str)
d["declared_product_catalog_size"] = d.declared_product_catalog_size.fillna(-1)
d["declared_monthly_revenue"] = d.declared_monthly_revenue.fillna(0)

# ---------- Model A: Lead -> Won (MQL-time fields only) ----------
L = mql.merge(deals[["mql_id"]].assign(won=1), on="mql_id", how="left"); L["won"] = L.won.fillna(0).astype(int)
L = L.sort_values("first_contact_date").reset_index(drop=True)
L["wd"] = L.first_contact_date.dt.day_of_week; L["mo"] = L.first_contact_date.dt.month
cut = int(len(L) * 0.7); tr_i, te_i = np.arange(cut), np.arange(cut, len(L))
def target_enc(col, fit_idx, k=20):
    g = L.iloc[fit_idx].groupby(col).won.agg(["sum", "count"]); p = L.won.iloc[fit_idx].mean()
    return L[col].map((g["sum"] + k * p) / (g["count"] + k)).fillna(p)
L["lp_rate"] = target_enc("landing_page_id", tr_i); L["lp_n"] = L.landing_page_id.map(L.iloc[tr_i].landing_page_id.value_counts()).fillna(0)
# honest: landing page enc is fit on train only (rows in train see own label; smoothing limits it; AUC reported on test only)
oh = pd.get_dummies(L.origin, prefix="o").astype(float)
XA = pd.concat([oh, L[["wd", "mo", "lp_rate", "lp_n"]]], axis=1)
mA = GradientBoostingClassifier(n_estimators=120, max_depth=3, learning_rate=0.05, subsample=0.8, random_state=0).fit(XA.iloc[tr_i], L.won.iloc[tr_i])
base = LogisticRegression(max_iter=500).fit(oh.iloc[tr_i], L.won.iloc[tr_i])
aucA = roc_auc_score(L.won.iloc[te_i], mA.predict_proba(XA.iloc[te_i])[:, 1]); aucA0 = roc_auc_score(L.won.iloc[te_i], base.predict_proba(oh.iloc[te_i])[:, 1])
metrics["model_a"] = {"auc": round(aucA, 3), "baseline_origin_only_auc": round(aucA0, 3), "test_n": int(len(te_i)), "test_won": int(L.won.iloc[te_i].sum()), "split": "time-based, first 70% of first_contact_date train / last 30% test", "features": ["origin", "landing_page (train-only target encoding)", "weekday", "month"]}
L["win_score"] = mA.predict_proba(XA)[:, 1]
# why drivers: simple origin lift + landing-page lift in plain words
orig_rate = L.groupby("origin").won.mean(); overall = L.won.mean()
def why_a(r):
    o = orig_rate.get(r.origin, overall) / overall
    lp = (r.lp_rate / overall) if r.lp_n >= 20 else 1
    return json.dumps([f"Origin '{r.origin}' converts {o:.1f}x the average", f"Landing page converts {lp:.1f}x the average" if r.lp_n >= 20 else "Landing page has too little history to judge", f"First contacted on a {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][int(r.wd)]}"])
L["why"] = L.apply(why_a, axis=1)

# ---------- Model B: Won -> Activated (deal attributes) ----------
cats = ["business_segment", "lead_type", "lead_behaviour_profile", "business_type", "has_company", "has_gtin", "average_stock"]
XB = pd.concat([pd.get_dummies(d[cats]).astype(float), d[["declared_product_catalog_size", "declared_monthly_revenue"]]], axis=1)
# SR as a feature is used in routing, not here (keeps Model B about the partner)
elig = d[d.observable].sort_values("won_date"); ei = elig.index
cutB = int(len(ei) * 0.7); trB, teB = ei[:cutB], ei[cutB:]
mB = GradientBoostingClassifier(n_estimators=150, max_depth=2, learning_rate=0.05, subsample=0.8, random_state=0).fit(XB.loc[trB], d.activated_90.loc[trB])
baseB = d.activated_90.loc[trB].mean()
pB = mB.predict_proba(XB.loc[teB])[:, 1]; y_te = d.activated_90.loc[teB]
aucB = roc_auc_score(y_te, pB) if y_te.nunique() > 1 else float("nan")
# precision@top-quartile for "won't activate in 90 days" = lowest-activation-probability quartile
k = max(1, len(teB) // 4); worst = np.argsort(pB)[:k]
p_at_q = float((1 - y_te.values[worst]).mean()); base_non = float(1 - y_te.mean())
metrics["model_b"] = {"auc": round(float(aucB), 3), "precision_at_top_quartile_non_activators": round(p_at_q, 3), "base_rate_non_activation": round(base_non, 3), "train_n": int(len(trB)), "test_n": int(len(teB)), "activation_base_rate_train": round(float(baseB), 3), "split": "time-based on won_date, deals with >=90 days of observation only", "caveat": "Only 45% of won deals map to sellers in the public Olist orders sample; a deal with no orders is labelled not activated, which may under-count real activation."}
d["p_activate"] = mB.predict_proba(XB)[:, 1]
imp = pd.Series(mB.feature_importances_, index=XB.columns).sort_values(ascending=False)
metrics["model_b"]["top_features"] = imp.head(6).round(3).to_dict()
seg_rate = d[d.observable].groupby("business_segment").activated_90.mean(); ov = d[d.observable].activated_90.mean()
def why_b(r):
    s = seg_rate.get(r.business_segment, ov)
    return json.dumps([f"Segment '{r.business_segment}': {s:.0%} activate within 90 days (avg {ov:.0%})", f"Lead type '{r.lead_type}', profile '{r.lead_behaviour_profile}'", "Declared catalogue size unknown" if r.declared_product_catalog_size < 0 else f"Declared catalogue size {int(r.declared_product_catalog_size)}"])
d["why"] = d.apply(why_b, axis=1)

# ---------- Routing (SR x lead_type, Bayesian smoothing) ----------
eo = d[d.observable]
def post(grp, a0=ov * 6, b0=(1 - ov) * 6):
    g = grp.activated_90.agg(["sum", "count"]); return (g["sum"] + a0) / (g["count"] + a0 + b0)
rate = eo.groupby(["sr_id", "lead_type"]).apply(post, include_groups=False) if False else None
tab = eo.groupby(["sr_id", "lead_type"]).activated_90.agg(["sum", "count"]).reset_index()
tab["rate"] = (tab["sum"] + ov * 6) / (tab["count"] + 6)
prior = {lt: (g_ov := eo[eo.lead_type == lt].activated_90.mean()) for lt in eo.lead_type.unique()}
srs = sorted(d.sr_id.unique()); lts = sorted(d.lead_type.unique())
def sm(sr, lt):
    t = tab[(tab.sr_id == sr) & (tab.lead_type == lt)]
    p = prior.get(lt, ov); n = 0 if t.empty else t["count"].iloc[0]; s = 0 if t.empty else t["sum"].iloc[0]
    return (s + p * 6) / (n + 6)
rt = []
for _, r in d.iterrows():
    best = max(srs, key=lambda s: sm(s, r.lead_type))
    rt.append({"mql_id": r.mql_id, "actual_sr": r.sr_id, "recommended_sr": best, "actual_rate": sm(r.sr_id, r.lead_type), "recommended_rate": sm(best, r.lead_type), "lead_type": r.lead_type})
R = pd.DataFrame(rt); R["uplift"] = R.recommended_rate - R.actual_rate
bs = [rng.choice(R.uplift.values, len(R)).mean() for _ in range(1000)]
metrics["routing"] = {"mean_uplift_pp": round(float(R.uplift.mean() * 100), 2), "ci95_pp": [round(float(np.percentile(bs, 2.5) * 100), 2), round(float(np.percentile(bs, 97.5) * 100), 2)], "label": "Counterfactual estimate (assumes SR skill transfers; in-sample smoothed rates). Not a causal result."}
# held-out routing: rates estimated on the first 70% of observable deals (by won_date), evaluated on the rest
eo_s = eo.sort_values("won_date"); k_ = int(len(eo_s) * 0.7); trn, tst = eo_s.iloc[:k_], eo_s.iloc[k_:]
ov_t = trn.activated_90.mean(); prior_t = {lt: g.activated_90.mean() for lt, g in trn.groupby("lead_type")}
tt = trn.groupby(["sr_id", "lead_type"]).activated_90.agg(["sum", "count"])
def sm_t(sr, lt):
    p = prior_t.get(lt, ov_t)
    if (sr, lt) in tt.index: sm_, n_ = tt.loc[(sr, lt)]
    else: sm_, n_ = 0, 0
    return (sm_ + p * 6) / (n_ + 6)
srs_t = sorted(trn.sr_id.unique())
hold = []
for _, r in tst.iterrows():
    best = max(srs_t, key=lambda x: sm_t(x, r.lead_type))
    hold.append({"actual": sm_t(r.sr_id, r.lead_type), "rec": sm_t(best, r.lead_type), "same": int(best == r.sr_id), "y": int(r.activated_90)})
H = pd.DataFrame(hold); H["u"] = H.rec - H.actual
bs_h = [rng.choice(H.u.values, len(H)).mean() for _ in range(2000)]
same, diff = H[H.same == 1], H[H.same == 0]
metrics["routing_holdout"] = {"mean_uplift_pp": round(float(H.u.mean() * 100), 2), "ci95_pp": [round(float(np.percentile(bs_h, 2.5) * 100), 2), round(float(np.percentile(bs_h, 97.5) * 100), 2)], "test_n": int(len(H)), "observed_activation_when_assigned_to_recommended": round(float(same.y.mean()), 3) if len(same) else None, "n_recommended": int(len(same)), "observed_activation_otherwise": round(float(diff.y.mean()), 3) if len(diff) else None, "n_otherwise": int(len(diff)), "label": "Counterfactual estimate. Rates are fitted on earlier deals and applied to later ones; assumes rep skill transfers and ignores that reps were not randomly assigned. The observed split is confounded."}
R["why"] = R.apply(lambda r: f"{r.recommended_sr[:6]} activates ~{r.recommended_rate:.0%} of '{r.lead_type}' partners vs ~{r.actual_rate:.0%} for the assigned SR (smoothed)", axis=1)

# ---------- Reviews: sentiment + themes for signed sellers ----------
sig = set(d.seller_id.dropna())
rv = reviews.merge(items[["order_id", "seller_id"]].drop_duplicates(), on="order_id")
rv = rv[rv.seller_id.isin(sig)].dropna(subset=["review_comment_message"]).copy()
rv["text"] = rv.review_comment_message.str.replace(r"\s+", " ", regex=True).str.strip()
rv = rv[rv.text.str.len() > 3].drop_duplicates("review_id")
if len(rv) > ARGS.max_reviews: rv = rv.sample(ARGS.max_reviews, random_state=1)
POS = ["ótimo", "otimo", "excelente", "recomendo", "perfeito", "rápid", "rapid", "bom", "adorei", "chegou antes", "parabéns", "satisfeit"]
NEG = ["não recebi", "nao recebi", "atraso", "atrasou", "péssimo", "pessimo", "errado", "defeito", "quebrado", "ruim", "demora", "não chegou", "nao chegou", "falta", "decepcion"]
def lex(t, stars):
    t = t.lower(); s = sum(w in t for w in POS) - sum(w in t for w in NEG) + (stars - 3) * 0.7
    return ("positive" if s > 0.5 else "negative" if s < -0.5 else "neutral"), float(np.tanh(s / 2))
mode = "lexicon+stars"
CACHE = ROOT / "data" / "sentiment_cache.csv"   # model outputs are cached so reruns of the pipeline take seconds
if not ARGS.no_hf:
    try:
        cache = pd.read_csv(CACHE).set_index("review_id") if CACHE.exists() else pd.DataFrame(columns=["sent", "sent_score"])
        todo = rv[~rv.review_id.isin(cache.index)]
        if len(todo):
            # score in a fresh process: torch + sklearn in one process can deadlock on macOS (duplicate OpenMP runtimes)
            import subprocess, tempfile
            tmp = Path(tempfile.mkdtemp()) / "todo.csv"; todo[["review_id", "text"]].to_csv(tmp, index=False)
            r_ = subprocess.run([sys.executable, "-I", str(ROOT / "pipeline" / "sentiment_score.py"), str(tmp), str(CACHE)], check=False)
            if r_.returncode != 0: raise RuntimeError("sentiment_score.py failed")
            cache = pd.read_csv(CACHE).set_index("review_id")
        rv["sent"] = rv.review_id.map(cache["sent"]); rv["sent_score"] = rv.review_id.map(cache["sent_score"].astype(float))
        mode = "cardiffnlp/twitter-xlm-roberta-base-sentiment"
    except Exception as e:
        print("HF sentiment unavailable, falling back:", repr(e)[:200], file=sys.stderr)
if mode == "lexicon+stars":
    z = [lex(t, s) for t, s in zip(rv.text, rv.review_score)]; rv["sent"] = [a for a, _ in z]; rv["sent_score"] = [b for _, b in z]
star = rv[rv.review_score != 3]; truth = np.where(star.review_score <= 2, "negative", "positive")
rv_pred = star.sent.where(star.sent != "neutral", "positive")  # neutral counted as non-negative
agree = float((rv_pred.values == truth).mean())
metrics["sentiment"] = {"model": mode, "n_reviews_scored": int(len(rv)), "agreement_with_stars_1to5": round(agree, 3), "eval_n": int(len(star)), "note": "Held-out = all scored non-3-star reviews (model is zero-shot, never trained on this data)."}
# themes: TF-IDF + KMeans on Portuguese text; labels are keyword fallbacks (Gemini relabels at keys step)
THEMES = {"late delivery": ["atras", "demor", "prazo", "ainda não", "não chegou", "nao chegou"], "wrong or missing item": ["errado", "faltou", "falta", "diferente", "só chegou", "veio apenas"], "damaged or defective": ["quebr", "defeit", "danific", "estrag", "amassad"], "great packaging / quality": ["embalag", "qualidade", "perfeit", "bem embalado"], "fast and as described": ["rápid", "antes do prazo", "conforme", "recomendo", "excelente", "ótimo"], "seller never replied": ["vendedor", "contato", "resposta", "não respond"]}
GLOSS = {"late delivery": "Buyers say it arrived late / slow dispatch", "wrong or missing item": "Buyers received the wrong or an incomplete item", "damaged or defective": "Buyers report broken or defective goods", "great packaging / quality": "Buyers praise packaging and quality", "fast and as described": "Buyers say fast delivery, as described", "seller never replied": "Buyers could not reach the seller"}
def theme(t):
    t = t.lower(); hit = [k for k, ws in THEMES.items() if any(w in t for w in ws)]
    return hit[0] if hit else "other"
rv["theme"] = rv.text.map(theme)
try:  # unsupervised view, stored for the Gemini labelling step
    v = TfidfVectorizer(max_features=3000, min_df=5, ngram_range=(1, 2)); Xt = v.fit_transform(rv.text)
    km = KMeans(8, n_init=5, random_state=0).fit(Xt); rv["cluster"] = km.labels_
    terms = np.array(v.get_feature_names_out()); cl_terms = {int(i): terms[np.argsort(-km.cluster_centers_[i])[:8]].tolist() for i in range(8)}
except Exception: rv["cluster"] = -1; cl_terms = {}
(OUT.parent / "cluster_terms.json").write_text(json.dumps(cl_terms, ensure_ascii=False, indent=1))
rv["month"] = rv.review_creation_date.dt.strftime("%Y-%m")
rt_out = rv[["review_id", "seller_id", "month", "review_score", "text", "sent", "sent_score", "theme", "cluster"]].rename(columns={"text": "review_text", "sent": "sentiment", "sent_score": "sentiment_score", "review_score": "stars"})
rt_out["gloss"] = rt_out.theme.map(GLOSS).fillna("General feedback")
rt_out.to_csv(OUT / "review_themes.csv", index=False)
all_rv = reviews.merge(items[["order_id", "seller_id"]].drop_duplicates(), on="order_id"); all_rv = all_rv[all_rv.seller_id.isin(sig)]
sv = all_rv.groupby("seller_id").review_score.mean().rename("review_score")
snt = rv.groupby("seller_id").sent_score.mean().rename("sentiment")
def trend(g):
    g = g.sort_values("month")
    if len(g) < 6: return 0.0
    h = len(g) // 2; return float(g.sent_score.iloc[h:].mean() - g.sent_score.iloc[:h].mean())
tre = rv.groupby("seller_id").apply(trend, include_groups=False).rename("sentiment_trend")
topt = rv[rv.theme != "other"].groupby("seller_id").theme.agg(lambda s: s.value_counts().index[0]).rename("top_theme")
# negative-theme preference for coaching
negt = rv[(rv.sent == "negative") & (rv.theme != "other")].groupby("seller_id").theme.agg(lambda s: s.value_counts().index[0]).rename("top_negative_theme")

# ---------- Partners (won deals) + stage ----------
P = d.merge(sv, on="seller_id", how="left").merge(snt, on="seller_id", how="left").merge(tre, on="seller_id", how="left").merge(topt, on="seller_id", how="left").merge(negt, on="seller_id", how="left").merge(first_prod, on="seller_id", how="left")
# last order day for dormancy
last = oi.groupby("seller_id").day.max().rename("last_order_date"); P = P.merge(last, on="seller_id", how="left")
P["days_since_last_order"] = (AS_OF - P.last_order_date).dt.days
orders_90 = oi[oi.day > AS_OF - pd.Timedelta(days=60)].groupby("seller_id").order_id.nunique().rename("orders_60d"); P = P.merge(orders_90, on="seller_id", how="left"); P["orders_60d"] = P.orders_60d.fillna(0)
def stage(r):
    if r.won_day > AS_OF: return "Signed"
    if r.orders == 0: return "At risk" if r.days_since_signing >= 30 else "Signed"
    if r.days_since_last_order > 90: return "Dormant"
    if r.orders_60d == 0 or (r.review_score is not np.nan and r.review_score < 3.3 and r.orders >= 5): return "At risk"
    if r.orders >= 3 and r.orders_60d >= 2: return "Growing"
    return "First sale"
P["stage"] = P.apply(stage, axis=1)
P.loc[(P.orders == 0) & (P.days_since_signing < 30), "stage"] = "Signed"
P.loc[(P.orders == 0) & (P.days_since_signing >= 90), "stage"] = "Dormant"
# synthetic-free "catalogue live" step: used only to split Signed vs Catalogue live when first order is soon
P.loc[(P.orders == 0) & (P.days_since_signing >= 7) & (P.days_since_signing < 30) & (P.p_activate >= 0.5), "stage"] = "Catalogue live"
P["gmv_brl"] = P.gmv_brl.round(2)
P.insert(0, "partner_id", [f"P{i:04d}" for i in range(1, len(P) + 1)])
# early warning eval: for never-activated, observable partners, fraction flagged by day 30 (no order by day 30 AND low p_activate)
ob = P[P.observable]; na = ob[ob.activated_90 == 0]
flag = (ob.days_to_first_sale.isna() | (ob.days_to_first_sale > 30)) & (ob.p_activate < ob.p_activate.median())
metrics["early_warning"] = {"recall_never_activated_flagged_by_day30": round(float(flag[na.index].mean()), 3) if len(na) else None, "false_alarm_rate": round(float(flag[ob.activated_90 == 1].mean()), 3), "n_never_activated": int(len(na)), "rule": "no first sale by day 30 AND activation score below median", "caveat": "In-sample score; ground truth shaped by the Olist sample coverage."}

# ---------- partner_orders_daily ----------
pod = oi[oi.seller_id.isin(sig)].groupby(["seller_id", "day"]).agg(orders=("order_id", "nunique"), gmv_brl=("price", "sum")).reset_index().rename(columns={"day": "date"})
pod["date"] = pod.date.dt.strftime("%Y-%m-%d"); pod["gmv_brl"] = pod.gmv_brl.round(2)
pod.to_csv(OUT / "partner_orders_daily.csv", index=False)

# ---------- leads table, deals, scores ----------
mq = L.merge(deals[["mql_id", "seller_id", "won_date", "business_segment", "lead_type", "lead_behaviour_profile"]], on="mql_id", how="left")
leads = mq[["mql_id", "first_contact_date", "landing_page_id", "origin", "won", "seller_id", "win_score", "why"]].copy()
leads["first_contact_date"] = leads.first_contact_date.dt.strftime("%Y-%m-%d"); leads["win_score"] = leads.win_score.round(4)
leads["is_test_split"] = (leads.index >= cut).astype(int)
# MQLs are all historical; the "inbox" uses the most recent un-won leads as today's queue
leads.rename(columns={"won": "is_won"}).to_csv(OUT / "leads.csv", index=False)
dd = d[["mql_id", "seller_id", "sdr_id", "sr_id", "won_date", "business_segment", "lead_type", "lead_behaviour_profile", "has_company", "has_gtin", "average_stock", "business_type", "declared_product_catalog_size", "declared_monthly_revenue", "first_sale_date", "days_to_first_sale", "orders", "gmv_brl", "activated_90", "observable"]].copy()
for c in ["won_date", "first_sale_date"]: dd[c] = pd.to_datetime(dd[c]).dt.strftime("%Y-%m-%d")
dd["observable"] = dd.observable.astype(int); dd.to_csv(OUT / "deals.csv", index=False)
pp = P[["partner_id", "mql_id", "seller_id", "sr_id", "won_date", "business_segment", "lead_type", "lead_behaviour_profile", "days_since_signing", "orders", "gmv_brl", "days_to_first_sale", "review_score", "sentiment", "sentiment_trend", "top_theme", "top_negative_theme", "late_rate", "days_since_last_order", "orders_60d", "stage", "p_activate", "why", "activated_90", "repeat"]].copy()
pp["won_date"] = pd.to_datetime(pp.won_date).dt.strftime("%Y-%m-%d")
for c in ["review_score", "sentiment", "sentiment_trend", "late_rate", "p_activate"]: pp[c] = pp[c].round(4)
pp.to_csv(OUT / "partners.csv", index=False)
sa = pp[["partner_id", "p_activate", "why"]].rename(columns={"p_activate": "score"}); sa["risk"] = (1 - sa.score).round(4); sa.to_csv(OUT / "scores_activation.csv", index=False)
sl = leads[["mql_id", "win_score", "why"]].rename(columns={"win_score": "score"}); sl.to_csv(OUT / "scores_lead.csv", index=False)
R.merge(pp[["mql_id", "partner_id"]], on="mql_id")[["partner_id", "mql_id", "actual_sr", "recommended_sr", "actual_rate", "recommended_rate", "uplift", "why"]].round(4).to_csv(OUT / "routing.csv", index=False)

# ---------- funnel metrics ----------
fm = []
def add(dim, key, mqls, won, act, rep, med):
    fm.append({"dimension": dim, "key": str(key), "mqls": int(mqls), "won": int(won), "activated": int(act), "repeat": int(rep), "median_days_to_first_sale": None if pd.isna(med) else float(med)})
L["month_c"] = L.first_contact_date.dt.strftime("%Y-%m")
LD = L.merge(d[["mql_id", "activated_90", "repeat", "days_to_first_sale", "observable", "business_segment"]], on="mql_id", how="left")
add("overall", "all", len(LD), LD.won.sum(), LD.activated_90.fillna(0).sum(), LD.repeat.fillna(0).sum(), LD.days_to_first_sale.median())
for dim, col in [("origin", "origin"), ("landing_page", "landing_page_id"), ("month", "month_c"), ("segment", "business_segment")]:
    for k, g in LD.groupby(col):
        if dim == "landing_page" and len(g) < 40: continue
        if dim == "segment": add(dim, k, g.shape[0], g.won.sum(), g.activated_90.fillna(0).sum(), g.repeat.fillna(0).sum(), g.days_to_first_sale.median())
        else: add(dim, k, len(g), g.won.sum(), g.activated_90.fillna(0).sum(), g.repeat.fillna(0).sum(), g.days_to_first_sale.median())
pd.DataFrame(fm).to_csv(OUT / "funnel_metrics.csv", index=False)

# ---------- sequences & touches (starting state; real sends appended by the app) ----------
seq = []
for _, r in pp.iterrows():
    st = "closed" if r.stage in ("Growing", "First sale") else "not_started"
    seq.append({"entity_type": "partner", "entity_id": r.partner_id, "state": st, "step": 0, "last_touch_at": None, "next_touch_at": None, "channel": "whatsapp"})
inbox = leads[(leads.won == 0)].sort_values("first_contact_date").tail(60)
for _, r in inbox.iterrows(): seq.append({"entity_type": "lead", "entity_id": r.mql_id, "state": "not_started", "step": 0, "last_touch_at": None, "next_touch_at": None, "channel": "whatsapp"})
pd.DataFrame(seq).to_csv(OUT / "sequences.csv", index=False)
# touches starts empty; header only
pd.DataFrame(columns=["entity_type", "entity_id", "channel", "step", "status", "body", "created_at"]).to_csv(OUT / "touches.csv", index=False)

metrics["data"] = {"mqls": int(len(mql)), "won": int(len(deals)), "won_with_orders": int((d.orders > 0).sum()), "as_of": str(AS_OF.date()), "activation_window_days": ACT_DAYS, "stage_counts": pp.stage.value_counts().to_dict()}
(OUT.parent / "metrics.json").write_text(json.dumps(metrics, indent=1, ensure_ascii=False))
print(json.dumps(metrics, indent=1, ensure_ascii=False))
