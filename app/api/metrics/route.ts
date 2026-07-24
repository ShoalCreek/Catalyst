import { NextResponse } from 'next/server';
import { getDb } from '../../../db/client';
import { getDailySeries } from '../../../lib/dbQueries';
import { rollingAverage, rollup, type AggType, type Granularity } from '../../../lib/rollup';
import { METRIC_CATALOG } from '../../../lib/metricCatalog';

const GRANULARITIES: Granularity[] = ['week', 'month', 'quarter', 'year'];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const source = searchParams.get('source');
  const metric = searchParams.get('metric');
  const granularity = (searchParams.get('granularity') as Granularity) || 'week';
  const start = searchParams.get('start');
  const end = searchParams.get('end');
  const window = Number(searchParams.get('window') || 12);

  if (!source || !metric || !start || !end) {
    return NextResponse.json({ error: 'source, metric, start, and end are required query params' }, { status: 400 });
  }
  if (!GRANULARITIES.includes(granularity)) {
    return NextResponse.json({ error: `granularity must be one of ${GRANULARITIES.join(', ')}` }, { status: 400 });
  }

  const def = METRIC_CATALOG.find((m) => m.source === source && m.metric === metric);
  if (!def) {
    return NextResponse.json({ error: `unknown metric "${source}.${metric}"` }, { status: 404 });
  }

  const db = getDb();
  const daily = getDailySeries(db, source, metric, start, end);
  const series = rollup(daily, granularity, def.agg as AggType);

  // The 12-week rolling average is specifically a weekly-grain construct --
  // computing it is only meaningful when the series itself is weekly.
  const rolling = granularity === 'week' ? rollingAverage(series, window) : null;

  return NextResponse.json({
    def,
    granularity,
    series,
    rollingAverage: rolling,
  });
}
