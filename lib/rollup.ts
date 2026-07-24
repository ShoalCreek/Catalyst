import { isoWeekKey, isoWeekStart, monthKey, quarterKey, yearKey } from './dateUtils';

export type Granularity = 'week' | 'month' | 'quarter' | 'year';

/** How a metric's daily values combine into a period: additive counts sum,
 *  rates/durations average, and point-in-time gauges (e.g. total followers)
 *  take the most recent value in the period. */
export type AggType = 'sum' | 'avg' | 'last';

export interface DailyPoint {
  date: string; // YYYY-MM-DD
  value: number;
}

export interface PeriodPoint {
  period: string; // machine key, e.g. "2026-W07" | "2026-03" | "2026-Q1" | "2026"
  periodStart: string; // ISO date of the period's first day, for sorting/charting
  value: number;
}

function periodKeyFn(granularity: Granularity): (dateStr: string) => string {
  switch (granularity) {
    case 'week':
      return isoWeekKey;
    case 'month':
      return monthKey;
    case 'quarter':
      return quarterKey;
    case 'year':
      return yearKey;
  }
}

function periodStartFn(granularity: Granularity): (dateStr: string) => string {
  switch (granularity) {
    case 'week':
      return isoWeekStart;
    case 'month':
      return (d) => `${monthKey(d)}-01`;
    case 'quarter':
      return (d) => {
        const [y, m] = d.split('-').map(Number);
        const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
        return `${y}-${String(qStartMonth).padStart(2, '0')}-01`;
      };
    case 'year':
      return (d) => `${yearKey(d)}-01-01`;
  }
}

/** Buckets daily points into weekly/monthly/quarterly/yearly periods. */
export function rollup(daily: DailyPoint[], granularity: Granularity, agg: AggType = 'sum'): PeriodPoint[] {
  const keyFn = periodKeyFn(granularity);
  const startFn = periodStartFn(granularity);

  // Sort ascending first so 'last' picks the period's most recent value
  // regardless of the input's original order.
  const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date));

  const buckets = new Map<string, { start: string; values: number[] }>();
  for (const point of sorted) {
    const key = keyFn(point.date);
    const start = startFn(point.date);
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { start, values: [] };
      buckets.set(key, bucket);
    }
    bucket.values.push(point.value);
  }

  const results: PeriodPoint[] = [];
  for (const [period, { start, values }] of buckets) {
    let value: number;
    if (agg === 'sum') value = values.reduce((a, b) => a + b, 0);
    else if (agg === 'avg') value = values.reduce((a, b) => a + b, 0) / values.length;
    else value = values[values.length - 1];
    results.push({ period, periodStart: start, value });
  }

  return results.sort((a, b) => a.periodStart.localeCompare(b.periodStart));
}

/**
 * Trailing N-period rolling average over an already-rolled-up, ascending
 * series. Point i averages periods [max(0, i-window+1) .. i]. Early points
 * with less than a full window of history average over whatever exists,
 * rather than returning null -- so the line is populated from day one
 * instead of starting 12 weeks blank.
 */
export function rollingAverage(series: PeriodPoint[], window = 12): PeriodPoint[] {
  return series.map((point, i) => {
    const windowSlice = series.slice(Math.max(0, i - window + 1), i + 1);
    const value = windowSlice.reduce((a, p) => a + p.value, 0) / windowSlice.length;
    return { period: point.period, periodStart: point.periodStart, value };
  });
}
