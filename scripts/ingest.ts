#!/usr/bin/env tsx
import { getDb } from '../db/client';
import { CONNECTORS, ConnectorNotConfiguredError, type MetricRow } from '../connectors';
import type { SourceId } from '../lib/metricCatalog';

interface Args {
  source: SourceId | 'all';
  start: string;
  end: string;
}

function parseArgs(): Args {
  const args = Object.fromEntries(
    process.argv.slice(2).map((arg) => {
      const [key, value] = arg.replace(/^--/, '').split('=');
      return [key, value ?? 'true'];
    }),
  );

  const end = args.end || new Date().toISOString().slice(0, 10);
  const days = args.days ? Number(args.days) : 90;
  const start = args.start || new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

  return { source: (args.source as SourceId | 'all') || 'all', start, end };
}

function upsertRows(db: ReturnType<typeof getDb>, source: SourceId, rows: MetricRow[]): void {
  const stmt = db.prepare(`
    INSERT INTO metrics_daily (source, metric, date, value, fetched_at)
    VALUES (@source, @metric, @date, @value, @fetched_at)
    ON CONFLICT(source, metric, date) DO UPDATE SET
      value = excluded.value,
      fetched_at = excluded.fetched_at
  `);
  const fetchedAt = new Date().toISOString();
  const insertMany = db.transaction((items: MetricRow[]) => {
    for (const row of items) stmt.run({ source, metric: row.metric, date: row.date, value: row.value, fetched_at: fetchedAt });
  });
  insertMany(rows);
}

async function main() {
  const { source, start, end } = parseArgs();
  const db = getDb();

  const targets = source === 'all' ? CONNECTORS : CONNECTORS.filter((c) => c.source === source);
  if (targets.length === 0) {
    console.error(`No connector found for source "${source}".`);
    process.exit(1);
  }

  console.log(`Ingesting ${start} .. ${end} for: ${targets.map((c) => c.source).join(', ')}\n`);

  const summary: { source: SourceId; status: 'ok' | 'skipped' | 'error'; rows?: number; detail?: string }[] = [];

  for (const connector of targets) {
    if (!connector.isConfigured()) {
      const missing = connector.requiredEnvVars().filter((v) => !process.env[v]);
      console.log(`  [skip]  ${connector.source} -- not configured (missing: ${missing.join(', ') || 'unknown'})`);
      summary.push({ source: connector.source, status: 'skipped', detail: missing.join(', ') });
      continue;
    }

    try {
      const rows = await connector.fetchMetrics({ start, end });
      upsertRows(db, connector.source, rows);
      console.log(`  [ok]    ${connector.source} -- ${rows.length} rows`);
      summary.push({ source: connector.source, status: 'ok', rows: rows.length });
    } catch (err) {
      if (err instanceof ConnectorNotConfiguredError) {
        console.log(`  [skip]  ${connector.source} -- ${err.message}`);
        summary.push({ source: connector.source, status: 'skipped', detail: err.message });
      } else {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`  [error] ${connector.source} -- ${message}`);
        summary.push({ source: connector.source, status: 'error', detail: message });
      }
    }
  }

  console.log('\nSummary:', JSON.stringify(summary, null, 2));

  if (summary.some((s) => s.status === 'error')) {
    process.exitCode = 1;
  }
}

main();
