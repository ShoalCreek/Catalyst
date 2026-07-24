-- Catalyst metrics store.
-- Every connector normalizes its source's data down to this single daily grain.
-- All rollups (weekly/monthly/quarterly/yearly, 12-week rolling average) are
-- derived from this table at read time -- there is no separate aggregate table
-- to keep in sync.

CREATE TABLE IF NOT EXISTS metrics_daily (
  source     TEXT NOT NULL,   -- 'quickbooks' | 'pco' | 'mailchimp' | 'website' | 'youtube' | 'vimeo' | 'facebook' | 'instagram' | 'gloo'
  metric     TEXT NOT NULL,   -- e.g. 'giving_total_usd', 'attendance_count', 'email_opens', 'sessions'
  date       TEXT NOT NULL,   -- ISO date, YYYY-MM-DD (daily grain; connectors that only report weekly/monthly should spread or stamp on the period start date -- see connectors/types.ts)
  value      REAL NOT NULL,
  unit       TEXT,            -- 'usd' | 'count' | 'percent' | 'minutes' | ... (informational, for display)
  fetched_at TEXT NOT NULL,   -- ISO timestamp this row was last written, for audit/debugging
  PRIMARY KEY (source, metric, date)
);

CREATE INDEX IF NOT EXISTS idx_metrics_daily_date ON metrics_daily (date);
CREATE INDEX IF NOT EXISTS idx_metrics_daily_source_metric ON metrics_daily (source, metric);

-- Catalog of known metrics, used to drive dashboard labels/units/grouping
-- without hardcoding strings in the UI layer.
CREATE TABLE IF NOT EXISTS metric_catalog (
  source      TEXT NOT NULL,
  metric      TEXT NOT NULL,
  label       TEXT NOT NULL,  -- human-readable, e.g. "Total Giving"
  category    TEXT NOT NULL,  -- 'financial' | 'engagement' | 'reach' | 'people'
  unit        TEXT NOT NULL,
  agg         TEXT NOT NULL DEFAULT 'sum', -- 'sum' | 'avg' | 'last' -- how daily values roll up into a period
  PRIMARY KEY (source, metric)
);
