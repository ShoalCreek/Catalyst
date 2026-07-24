import type Database from 'better-sqlite3';
import type { DailyPoint } from './rollup';
import type { MetricDef } from './metricCatalog';

export function getMetricCatalog(db: Database.Database): MetricDef[] {
  return db.prepare('SELECT source, metric, label, category, unit, agg FROM metric_catalog ORDER BY category, source, metric').all() as MetricDef[];
}

export function getDailySeries(db: Database.Database, source: string, metric: string, start: string, end: string): DailyPoint[] {
  return db
    .prepare('SELECT date, value FROM metrics_daily WHERE source = ? AND metric = ? AND date BETWEEN ? AND ? ORDER BY date')
    .all(source, metric, start, end) as DailyPoint[];
}

/** Which (source, metric) pairs have at least one row -- lets the UI hide/badge metrics with no data yet. */
export function getSourcesWithData(db: Database.Database): Set<string> {
  const rows = db.prepare('SELECT DISTINCT source, metric FROM metrics_daily').all() as { source: string; metric: string }[];
  return new Set(rows.map((r) => `${r.source}:${r.metric}`));
}
