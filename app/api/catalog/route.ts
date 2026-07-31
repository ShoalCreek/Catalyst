import { NextResponse } from 'next/server';
import { getDb } from '../../../db/client';
import { getMetricCatalog, getSourcesWithData } from '../../../lib/dbQueries';

export async function GET() {
  const db = getDb();
  const catalog = getMetricCatalog(db);
  const withData = getSourcesWithData(db);

  const enriched = catalog.map((def) => ({
    ...def,
    hasData: withData.has(`${def.source}:${def.metric}`),
  }));

  return NextResponse.json({ metrics: enriched });
}
