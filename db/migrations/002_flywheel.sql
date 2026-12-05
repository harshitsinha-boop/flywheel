-- Flywheel tables. Loaded from data/processed/*.csv (written by pipeline/flywheel_prep.py).
-- Dates are ISO TEXT (YYYY-MM-DD) so they round-trip to JSON without timezone surprises.
CREATE TABLE IF NOT EXISTS leads (
  mql_id TEXT PRIMARY KEY, first_contact_date TEXT NOT NULL, landing_page_id TEXT, origin TEXT NOT NULL,
  is_won INTEGER NOT NULL DEFAULT 0, seller_id TEXT, win_score DOUBLE PRECISION, why TEXT, is_test_split INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS leads_origin_idx ON leads(origin);
CREATE TABLE IF NOT EXISTS deals (
  mql_id TEXT PRIMARY KEY, seller_id TEXT, sdr_id TEXT, sr_id TEXT, won_date TEXT, business_segment TEXT, lead_type TEXT,
  lead_behaviour_profile TEXT, has_company TEXT, has_gtin TEXT, average_stock TEXT, business_type TEXT,
  declared_product_catalog_size DOUBLE PRECISION, declared_monthly_revenue DOUBLE PRECISION, first_sale_date TEXT,
  days_to_first_sale DOUBLE PRECISION, orders INTEGER, gmv_brl DOUBLE PRECISION, activated_90 INTEGER, observable INTEGER
);
CREATE TABLE IF NOT EXISTS partners (
  partner_id TEXT PRIMARY KEY, mql_id TEXT, seller_id TEXT, sr_id TEXT, won_date TEXT, business_segment TEXT, lead_type TEXT,
  lead_behaviour_profile TEXT, days_since_signing INTEGER, orders INTEGER, gmv_brl DOUBLE PRECISION, days_to_first_sale DOUBLE PRECISION,
  review_score DOUBLE PRECISION, sentiment DOUBLE PRECISION, sentiment_trend DOUBLE PRECISION, top_theme TEXT, top_negative_theme TEXT,
  late_rate DOUBLE PRECISION, days_since_last_order DOUBLE PRECISION, orders_60d DOUBLE PRECISION, stage TEXT NOT NULL,
  p_activate DOUBLE PRECISION, why TEXT, activated_90 INTEGER, repeat INTEGER
);
CREATE INDEX IF NOT EXISTS partners_stage_idx ON partners(stage);
CREATE TABLE IF NOT EXISTS partner_orders_daily (seller_id TEXT NOT NULL, date TEXT NOT NULL, orders INTEGER, gmv_brl DOUBLE PRECISION);
CREATE INDEX IF NOT EXISTS pod_seller_idx ON partner_orders_daily(seller_id);
CREATE TABLE IF NOT EXISTS review_themes (
  review_id TEXT PRIMARY KEY, seller_id TEXT, month TEXT, stars INTEGER, review_text TEXT, sentiment TEXT,
  sentiment_score DOUBLE PRECISION, theme TEXT, cluster INTEGER, gloss TEXT
);
CREATE INDEX IF NOT EXISTS rt_seller_idx ON review_themes(seller_id);
CREATE TABLE IF NOT EXISTS scores_lead (mql_id TEXT PRIMARY KEY, score DOUBLE PRECISION, why TEXT);
CREATE TABLE IF NOT EXISTS scores_activation (partner_id TEXT PRIMARY KEY, score DOUBLE PRECISION, why TEXT, risk DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS routing (
  partner_id TEXT PRIMARY KEY, mql_id TEXT, actual_sr TEXT, recommended_sr TEXT, actual_rate DOUBLE PRECISION,
  recommended_rate DOUBLE PRECISION, uplift DOUBLE PRECISION, why TEXT
);
CREATE TABLE IF NOT EXISTS funnel_metrics (
  dimension TEXT NOT NULL, key TEXT NOT NULL, mqls INTEGER, won INTEGER, activated INTEGER, repeat INTEGER,
  median_days_to_first_sale DOUBLE PRECISION, PRIMARY KEY (dimension, key)
);
-- Live app state (never overwritten by a data reload once non-empty)
CREATE TABLE IF NOT EXISTS sequences (
  entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'not_started', step INTEGER NOT NULL DEFAULT 0,
  last_touch_at TEXT, next_touch_at TEXT, channel TEXT, PRIMARY KEY (entity_type, entity_id)
);
CREATE TABLE IF NOT EXISTS touches (
  id SERIAL PRIMARY KEY, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, channel TEXT NOT NULL, step INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lead_assignments (mql_id TEXT PRIMARY KEY, sr_id TEXT NOT NULL, assigned_at TIMESTAMPTZ NOT NULL DEFAULT now());
