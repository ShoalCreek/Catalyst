#!/usr/bin/env tsx
// Populates a SEPARATE demo database (data/demo.db, not data/catalyst.db)
// with synthetic data shaped like real church metrics, so the dashboard UI
// can be built and reviewed before any real API credentials exist. Run the
// dev server against it with `npm run dev:demo` -- this never touches the
// production database, so there's no risk of demo numbers being mistaken
// for real ones.

import path from 'node:path';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import { METRIC_CATALOG } from '../lib/metricCatalog';

const DB_PATH = path.join(process.cwd(), 'data', 'demo.db');
const DAYS_OF_HISTORY = 730; // ~2 years, enough to see yearly rollups and a settled 12-week rolling average

// Small deterministic PRNG (mulberry32) so demo data is stable across runs
// instead of reshuffling every time someone regenerates it.
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dayOfWeek(date: Date): number {
  return date.getUTCDay(); // 0 = Sunday
}

function seriesFor(source: string, metric: string, agg: string, category: string, days: number, rand: () => number): { date: string; value: number }[] {
  const points: { date: string; value: number }[] = [];
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - days);
  start.setUTCHours(0, 0, 0, 0);

  // Base scale per category so numbers look plausible (e.g. giving in
  // hundreds/thousands, followers in the low thousands, sessions per day
  // in the dozens/hundreds for a mid-size church site).
  const baseByCategory: Record<string, number> = {
    financial: metric.includes('income') || metric.includes('giving') ? 1400 : 900,
    people: 60,
    engagement: 40,
    reach: 220,
  };
  const base = baseByCategory[category] ?? 50;

  let runningTotal = base * 20; // starting point for monotonic 'last' gauges (followers, subscribers)

  for (let i = 0; i <= days; i++) {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + i);
    const iso = date.toISOString().slice(0, 10);

    const weeklyPattern = dayOfWeek(date) === 0 ? 2.6 : dayOfWeek(date) === 3 ? 1.3 : 1; // Sunday spike, small midweek bump
    const trend = 1 + (i / days) * 0.35; // gentle growth over the window
    const noise = 0.85 + rand() * 0.3;

    if (agg === 'last') {
      // Monotonic-ish gauge: small daily increments, never decreasing much.
      runningTotal += base * 0.02 * trend * (0.5 + rand());
      points.push({ date: iso, value: Math.round(runningTotal) });
    } else if (agg === 'avg') {
      points.push({ date: iso, value: Math.round(base * trend * noise * 10) / 10 });
    } else {
      // 'sum' -- additive daily counts/amounts
      const value = base * weeklyPattern * trend * noise;
      points.push({ date: iso, value: metric.includes('usd') ? Math.round(value * 100) / 100 : Math.round(value) });
    }
  }

  return points;
}

function main() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.exec(fs.readFileSync(path.join(process.cwd(), 'db', 'schema.sql'), 'utf-8'));

  const upsertCatalog = db.prepare(`
    INSERT INTO metric_catalog (source, metric, label, category, unit, agg)
    VALUES (@source, @metric, @label, @category, @unit, @agg)
    ON CONFLICT(source, metric) DO UPDATE SET label=excluded.label, category=excluded.category, unit=excluded.unit, agg=excluded.agg
  `);
  const insertRow = db.prepare(`
    INSERT INTO metrics_daily (source, metric, date, value, fetched_at)
    VALUES (@source, @metric, @date, @value, @fetched_at)
    ON CONFLICT(source, metric, date) DO UPDATE SET value=excluded.value, fetched_at=excluded.fetched_at
  `);

  const fetchedAt = new Date().toISOString();
  let totalRows = 0;

  const seedAll = db.transaction(() => {
    for (const def of METRIC_CATALOG) {
      upsertCatalog.run(def);

      // Seed a fixed, distinct PRNG per (source, metric) so each series has its own shape.
      const seed = Array.from(`${def.source}:${def.metric}`).reduce((a, c) => a + c.charCodeAt(0), 0) * 7919;
      const rand = mulberry32(seed);
      const series = seriesFor(def.source, def.metric, def.agg, def.category, DAYS_OF_HISTORY, rand);

      for (const point of series) {
        insertRow.run({ source: def.source, metric: def.metric, date: point.date, value: point.value, fetched_at: fetchedAt });
        totalRows++;
      }
    }
  });
  seedAll();

  console.log(`Seeded ${totalRows} synthetic rows across ${METRIC_CATALOG.length} metrics into ${DB_PATH}`);
  console.log('This is demo data for UI development only -- run `npm run dev:demo` to view it.');
}

main();
