#!/usr/bin/env tsx
// One-time seed of REAL QuickBooks P&L data pulled from "Mercy Alliance" --
// the org connected to this Claude session's QuickBooks connector at build
// time. Shoal Creek Community Church doesn't have its own QuickBooks
// account connected yet, so per Roy (2026-07-24) this stands in as a
// placeholder to prove the pipeline end-to-end with real numbers instead of
// synthetic ones. Swap it out the moment Shoal Creek's own QBO credentials
// are available: set QBO_CLIENT_ID/QBO_CLIENT_SECRET/QBO_REALM_ID/
// QBO_REFRESH_TOKEN and run `npm run ingest -- --source=quickbooks`, which
// overwrites these rows (same source="quickbooks", same PK) with real data.
//
// Only monthly totals are available from this pull (QBO Reports API's
// per-day report wasn't exercised here), so each month's total is stamped
// on that month's first day. That's fine for month/quarter/year rollups
// (each period sums to the right total) but the *weekly* view -- and so the
// 12-week rolling average -- will show one spike at the start of the month
// rather than a smooth week-by-week trend. The real connector
// (connectors/quickbooks.ts) pulls true daily granularity and won't have
// this artifact.

import path from 'node:path';
import Database from 'better-sqlite3';
import fs from 'node:fs';

const DB_PATH = process.env.CATALYST_DB_PATH || path.join(process.cwd(), 'data', 'catalyst.db');

// Pulled 2026-07-24 via profit_loss_quickbooks_account (periodStart=2024-07-01, periodEnd=2026-07-24).
// company: Mercy Alliance, realmId 9341456158199484. Months with no transactions are omitted.
const MONTHLY_BREAKDOWN: Record<string, { totalIncome: number; totalExpenses: number; netIncome: number }> = {
  '2026-01-01': { totalIncome: 0, totalExpenses: 0, netIncome: 0 },
  '2026-02-01': { totalIncome: 0, totalExpenses: 5, netIncome: -5 },
  '2026-03-01': { totalIncome: 0, totalExpenses: 4532.5, netIncome: -4532.5 },
  '2026-04-01': { totalIncome: 25000, totalExpenses: 5000, netIncome: 20000 },
  '2026-05-01': { totalIncome: 0, totalExpenses: 6234.77, netIncome: -6234.77 },
  '2026-06-01': { totalIncome: 0, totalExpenses: 9268.09, netIncome: -9268.09 },
  '2026-07-01': { totalIncome: 0, totalExpenses: 2915.51, netIncome: -2915.51 },
};

function main() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.exec(fs.readFileSync(path.join(process.cwd(), 'db', 'schema.sql'), 'utf-8'));

  const insertRow = db.prepare(`
    INSERT INTO metrics_daily (source, metric, date, value, fetched_at)
    VALUES ('quickbooks', @metric, @date, @value, @fetched_at)
    ON CONFLICT(source, metric, date) DO UPDATE SET value = excluded.value, fetched_at = excluded.fetched_at
  `);

  const fetchedAt = new Date().toISOString();
  let rows = 0;
  const seed = db.transaction(() => {
    for (const [date, month] of Object.entries(MONTHLY_BREAKDOWN)) {
      insertRow.run({ metric: 'total_income_usd', date, value: month.totalIncome, fetched_at: fetchedAt });
      insertRow.run({ metric: 'total_expenses_usd', date, value: month.totalExpenses, fetched_at: fetchedAt });
      insertRow.run({ metric: 'net_income_usd', date, value: month.netIncome, fetched_at: fetchedAt });
      rows += 3;
    }
  });
  seed();

  console.log(`Seeded ${rows} real QuickBooks rows (Mercy Alliance placeholder) into ${DB_PATH}`);
}

main();
