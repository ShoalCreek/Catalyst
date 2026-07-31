import { describe, expect, it } from 'vitest';
import { isoWeekKey, isoWeekStart, monthKey, quarterKey, yearKey } from '../dateUtils';
import { rollingAverage, rollup, type DailyPoint } from '../rollup';

describe('dateUtils', () => {
  it('computes ISO week keys correctly, including year-boundary weeks', () => {
    // 2025-12-29 is a Monday, and is ISO week 1 of 2026 (contains Jan 1, a Thursday).
    expect(isoWeekKey('2025-12-29')).toBe('2026-W01');
    expect(isoWeekKey('2026-01-01')).toBe('2026-W01');
    // 2026-01-05 is the following Monday -> week 2.
    expect(isoWeekKey('2026-01-05')).toBe('2026-W02');
  });

  it('finds the Monday that starts a date\'s week', () => {
    expect(isoWeekStart('2026-01-01')).toBe('2025-12-29'); // Thursday -> back to Monday
    expect(isoWeekStart('2026-01-05')).toBe('2026-01-05'); // already a Monday
  });

  it('derives month/quarter/year keys', () => {
    expect(monthKey('2026-03-15')).toBe('2026-03');
    expect(quarterKey('2026-01-01')).toBe('2026-Q1');
    expect(quarterKey('2026-04-01')).toBe('2026-Q2');
    expect(quarterKey('2026-12-31')).toBe('2026-Q4');
    expect(yearKey('2026-07-24')).toBe('2026');
  });
});

describe('rollup', () => {
  // Two full ISO weeks: W01 = Dec 29 - Jan 4, W02 = Jan 5 - Jan 11 (2026).
  const daily: DailyPoint[] = [
    { date: '2025-12-29', value: 10 },
    { date: '2025-12-30', value: 10 },
    { date: '2026-01-01', value: 10 },
    { date: '2026-01-05', value: 20 },
    { date: '2026-01-06', value: 20 },
  ];

  it('sums within each week', () => {
    const weekly = rollup(daily, 'week', 'sum');
    expect(weekly).toEqual([
      { period: '2026-W01', periodStart: '2025-12-29', value: 30 },
      { period: '2026-W02', periodStart: '2026-01-05', value: 40 },
    ]);
  });

  it('averages within each week', () => {
    const weekly = rollup(daily, 'week', 'avg');
    expect(weekly.find((p) => p.period === '2026-W01')!.value).toBe(10);
    expect(weekly.find((p) => p.period === '2026-W02')!.value).toBe(20);
  });

  it('takes the last value in period order regardless of input order', () => {
    const shuffled = [...daily].reverse();
    const weekly = rollup(shuffled, 'week', 'last');
    expect(weekly.find((p) => p.period === '2026-W01')!.value).toBe(10); // last chronologically = Jan 1
    expect(weekly.find((p) => p.period === '2026-W02')!.value).toBe(20); // last chronologically = Jan 6
  });

  it('rolls up to month/quarter/year', () => {
    const monthly = rollup(daily, 'month', 'sum');
    expect(monthly).toEqual([
      { period: '2025-12', periodStart: '2025-12-01', value: 20 },
      { period: '2026-01', periodStart: '2026-01-01', value: 50 },
    ]);

    const quarterly = rollup(daily, 'quarter', 'sum');
    expect(quarterly.find((p) => p.period === '2026-Q1')!.value).toBe(50);

    const yearly = rollup(daily, 'year', 'sum');
    expect(yearly.map((p) => [p.period, p.value])).toEqual([
      ['2025', 20],
      ['2026', 50],
    ]);
  });

  it('sorts output chronologically regardless of input order', () => {
    const shuffled = [daily[3], daily[0], daily[4], daily[1], daily[2]];
    const weekly = rollup(shuffled, 'week', 'sum');
    expect(weekly.map((p) => p.period)).toEqual(['2026-W01', '2026-W02']);
  });
});

describe('rollingAverage', () => {
  const series = Array.from({ length: 16 }, (_, i) => ({
    period: `W${i + 1}`,
    periodStart: `2026-01-${String(i + 1).padStart(2, '0')}`,
    value: i + 1, // 1, 2, 3, ... 16
  }));

  it('averages over a full window once enough history exists', () => {
    const avg = rollingAverage(series, 12);
    // Week 12 (value 12): average of weeks 1-12 = (1+...+12)/12 = 6.5
    expect(avg[11].value).toBeCloseTo(6.5);
    // Week 16 (value 16): average of weeks 5-16 = (5+...+16)/12 = 10.5
    expect(avg[15].value).toBeCloseTo(10.5);
  });

  it('averages over whatever history exists before a full window accrues', () => {
    const avg = rollingAverage(series, 12);
    // Week 1: only itself -> 1
    expect(avg[0].value).toBe(1);
    // Week 3: average of weeks 1-3 -> 2
    expect(avg[2].value).toBeCloseTo(2);
  });

  it('preserves period identity while replacing the value', () => {
    const avg = rollingAverage(series, 12);
    expect(avg.map((p) => p.period)).toEqual(series.map((p) => p.period));
  });

  it('defaults to a 12-period window', () => {
    const withDefault = rollingAverage(series);
    const withExplicit = rollingAverage(series, 12);
    expect(withDefault).toEqual(withExplicit);
  });
});
