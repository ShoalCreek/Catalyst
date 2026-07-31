'use client';

import { useEffect, useMemo, useState } from 'react';
import { Line, LineChart, ResponsiveContainer } from 'recharts';
import { SCORECARD_METRICS, SCORECARD_NOT_CONNECTED, type Direction } from '../lib/scorecard';
import type { PeriodPoint } from '../lib/rollup';
import { formatValue } from '../lib/format';

// Enough weeks of raw data to plot a several-point momentum trend line
// (each momentum point needs a consecutive pair of weeks).
const WEEKS_OF_HISTORY = 17;
const DAYS_OF_HISTORY = WEEKS_OF_HISTORY * 7;

interface MetricSeriesResp {
  def: { unit: string };
  series: PeriodPoint[];
}

interface MetricState {
  label: string;
  unit: string;
  goodDirection: Direction;
  series: PeriodPoint[];
}

function useDateRange() {
  return useMemo(() => {
    const end = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - DAYS_OF_HISTORY * 86400000).toISOString().slice(0, 10);
    return { start, end };
  }, []);
}

function pctDelta(curr: number, prev: number): number | null {
  if (prev === 0) return null;
  return ((curr - prev) / prev) * 100;
}

/** null = flat (doesn't count toward momentum either way). */
function movedGood(curr: number, prev: number, goodDirection: Direction): boolean | null {
  if (curr === prev) return null;
  const wentUp = curr > prev;
  return goodDirection === 'up' ? wentUp : !wentUp;
}

function MetricTile({ state }: { state: MetricState }) {
  const series = state.series;
  const curr = series.length ? series[series.length - 1].value : null;
  const prev = series.length > 1 ? series[series.length - 2].value : null;
  const delta = curr !== null && prev !== null ? pctDelta(curr, prev) : null;
  const good = curr !== null && prev !== null ? movedGood(curr, prev, state.goodDirection) : null;
  const color = good === null ? 'var(--text-muted)' : good ? 'var(--success)' : 'var(--series-8)';

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px', minWidth: 160, flex: '1 1 160px' }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4, color: 'var(--text-muted)' }}>{state.label}</div>
      {curr === null ? (
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>No data yet</div>
      ) : (
        <>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{formatValue(curr, state.unit)}</div>
          {delta !== null ? (
            <div style={{ fontSize: 12, marginTop: 2, color }}>
              {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}% vs last week
            </div>
          ) : (
            <div style={{ fontSize: 12, marginTop: 2, color: 'var(--text-muted)' }}>No prior week to compare</div>
          )}
        </>
      )}
    </div>
  );
}

export default function Scorecard() {
  const { start, end } = useDateRange();
  const [metrics, setMetrics] = useState<Record<string, MetricState>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all(
      SCORECARD_METRICS.map((m) =>
        fetch(`/api/metrics?source=${m.source}&metric=${m.metric}&granularity=week&start=${start}&end=${end}`)
          .then((r) => r.json())
          .catch(() => null),
      ),
    ).then((results) => {
      if (cancelled) return;
      const next: Record<string, MetricState> = {};
      SCORECARD_METRICS.forEach((m, i) => {
        const body = results[i] as MetricSeriesResp | null;
        next[`${m.source}:${m.metric}`] = {
          label: m.label,
          unit: body?.def?.unit ?? 'count',
          goodDirection: m.goodDirection,
          series: body?.series ?? [],
        };
      });
      setMetrics(next);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [start, end]);

  // Momentum score per week: % of tracked metrics that moved in their "good"
  // direction vs. the prior week. Flat weeks (no change) don't count either way.
  const momentumSeries = useMemo(() => {
    const periodStart = new Map<string, string>();
    Object.values(metrics).forEach((m) => m.series.forEach((p) => periodStart.set(p.period, p.periodStart)));
    const sortedPeriods = Array.from(periodStart.keys()).sort((a, b) =>
      (periodStart.get(a) ?? '').localeCompare(periodStart.get(b) ?? ''),
    );

    const points: { period: string; score: number | null }[] = [];
    for (let i = 1; i < sortedPeriods.length; i++) {
      const period = sortedPeriods[i];
      const prevPeriod = sortedPeriods[i - 1];
      let good = 0;
      let compared = 0;
      Object.values(metrics).forEach((m) => {
        const curr = m.series.find((p) => p.period === period)?.value;
        const prev = m.series.find((p) => p.period === prevPeriod)?.value;
        if (curr === undefined || prev === undefined) return;
        const result = movedGood(curr, prev, m.goodDirection);
        if (result === null) return;
        compared++;
        if (result) good++;
      });
      points.push({ period, score: compared > 0 ? (good / compared) * 100 : null });
    }
    return points;
  }, [metrics]);

  const chartPoints = momentumSeries.filter((p): p is { period: string; score: number } => p.score !== null).slice(-8);
  const latest = chartPoints.length ? chartPoints[chartPoints.length - 1] : null;

  if (loading) {
    return <p style={{ color: 'var(--text-muted)' }}>Loading scorecard…</p>;
  }

  return (
    <section style={{ marginBottom: 28 }}>
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          padding: '18px 20px',
          marginBottom: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 24,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4, color: 'var(--text-muted)' }}>
            This Week's Momentum
          </div>
          <div style={{ fontSize: 36, fontWeight: 700, marginTop: 4 }}>{latest ? `${latest.score.toFixed(0)}%` : '—'}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, maxWidth: 320 }}>
            % of tracked stats below that moved the right direction vs. last week
          </div>
        </div>
        {chartPoints.length > 1 && (
          <div style={{ flex: '1 1 200px', height: 60, minWidth: 160 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartPoints}>
                <Line type="monotone" dataKey="score" stroke="var(--series-1)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {SCORECARD_METRICS.map((m) => (
          <MetricTile key={`${m.source}:${m.metric}`} state={metrics[`${m.source}:${m.metric}`]} />
        ))}
        {SCORECARD_NOT_CONNECTED.map((nc) => (
          <div
            key={nc.label}
            style={{ border: '1px dashed var(--border)', borderRadius: 10, padding: '14px 16px', minWidth: 160, flex: '1 1 160px', opacity: 0.65 }}
          >
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4, color: 'var(--text-muted)' }}>{nc.label}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>Not connected yet</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{nc.note}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
