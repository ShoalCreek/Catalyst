#!/usr/bin/env tsx
import { getDb } from '../db/client';
import { METRIC_CATALOG } from '../lib/metricCatalog';

function main() {
  const db = getDb(); // schema.sql runs as part of getDb()

  const upsert = db.prepare(`
    INSERT INTO metric_catalog (source, metric, label, category, unit, agg)
    VALUES (@source, @metric, @label, @category, @unit, @agg)
    ON CONFLICT(source, metric) DO UPDATE SET
      label = excluded.label,
      category = excluded.category,
      unit = excluded.unit,
      agg = excluded.agg
  `);

  const insertMany = db.transaction((rows: typeof METRIC_CATALOG) => {
    for (const row of rows) upsert.run(row);
  });
  insertMany(METRIC_CATALOG);

  console.log(`Initialized database with ${METRIC_CATALOG.length} catalog metrics across ${new Set(METRIC_CATALOG.map((m) => m.source)).size} sources.`);
}

main();
