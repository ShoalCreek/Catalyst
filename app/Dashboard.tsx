'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Category, MetricDef } from '../lib/metricCatalog';
import type { Granularity, PeriodPoint } from '../lib/rollup';
import { formatPeriodLabel, formatValue } from '../lib/format';

type CatalogEntry = MetricDef & { hasData: boolean };

const GRANULARITIES: { value: Granularity; label: string }[] = [
  { value: 'week', label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
  { value: 'quarter', label: 'Quarterly' },
  { value: 'year', label: 'Yearly' },
];

const CATEGORY_LABELS: Record<Category, string> = {
  financial: 'Financial',
  people: 'People',
  engagement: 'Engagement',
  reach: 'Reach',
};

const DAYS_OF_HISTORY = 730;

function metricKey(source: string, metric: string): string {
  return `${source}:${metric}`;
}

function useDateRange() {
  return useMemo(() => {
    const end = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - DAYS_OF_HISTORY * 86400000).toISOString().slice(0, 10);
    return { start, end };
  }, []);
}

interface MetricResponse {
  def: MetricDef;
  granularity: Granularity;
  series: PeriodPoint[];
  rollingAverage: PeriodPoint[] | null;
}

function ChartTooltip({ active, payload, label, unit }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '8px 12px',
        fontSize: 12,
        boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
      }}
    >
      <div style={{ color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ color: p.color, display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span>{p.name}</span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatValue(p.value, unit)}</span>
        </div>
      ))}
    </div>
  );
}

function Highlight({ label, value, previous, unit }: { label: string; value: number | null; previous: number | null; unit: string }) {
  const delta = value !== null && previous !== null && previous !== 0 ? ((value - previous) / previous) * 100 : null;
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 10,
        padding: '14px 16px',
        minWidth: 160,
        flex: '1 1 160px',
      }}
    >
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4, color: 'var(--text-muted)' }}>{label}</div>
      {value === null ? (
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>No data yet</div>
      ) : (
        <>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{formatValue(value, unit)}</div>
          {delta !== null && (
            <div style={{ fontSize: 12, marginTop: 2, color: delta >= 0 ? 'var(--success)' : 'var(--series-8)' }}>
              {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}% vs prior period
            </div>
          )}
        </>
      )}
    </div>
  );
}

const HEADLINE_METRICS: { source: string; metric: string; label: string }[] = [
  { source: 'pco', metric: 'giving_total_usd', label: 'Giving' },
  { source: 'pco', metric: 'attendance_count', label: 'Attendance' },
  { source: 'website', metric: 'sessions', label: 'Website Sessions' },
  { source: 'mailchimp', metric: 'opens', label: 'Email Opens' },
];

export default function Dashboard() {
  const { start, end } = useDateRange();
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>('pco:giving_total_usd');
  const [granularity, setGranularity] = useState<Granularity>('week');
  const [data, setData] = useState<MetricResponse | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [highlights, setHighlights] = useState<Record<string, MetricResponse | null>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => r.json())
      .then((body) => {
        const metrics: CatalogEntry[] = body.metrics;
        setCatalog(metrics);
        const withData = metrics.find((m) => m.hasData);
        if (withData) setSelectedKey(metricKey(withData.source, withData.metric));
      });
  }, []);

  useEffect(() => {
    const [source, metric] = selectedKey.split(':');
    if (!source || !metric) return;
    setLoading(true);
    fetch(`/api/metrics?source=${source}&metric=${metric}&granularity=${granularity}&start=${start}&end=${end}`)
      .then((r) => r.json())
      .then((body) => {
        setData(body);
        setLoading(false);
      });
  }, [selectedKey, granularity, start, end]);

  useEffect(() => {
    Promise.all(
      HEADLINE_METRICS.map(({ source, metric }) =>
        fetch(`/api/metrics?source=${source}&metric=${metric}&granularity=month&start=${start}&end=${end}`)
          .then((r) => r.json())
          .catch(() => null),
      ),
    ).then((results) => {
      const map: Record<string, MetricResponse | null> = {};
      HEADLINE_METRICS.forEach((h, i) => {
        map[metricKey(h.source, h.metric)] = results[i];
      });
      setHighlights(map);
    });
  }, [start, end]);

  const grouped = useMemo(() => {
    const byCategory: Record<string, CatalogEntry[]> = {};
    for (const entry of catalog) {
      byCategory[entry.category] ??= [];
      byCategory[entry.category].push(entry);
    }
    return byCategory;
  }, [catalog]);

  const chartData = useMemo(() => {
    if (!data) return [];
    const rollingByPeriod = new Map((data.rollingAverage ?? []).map((p) => [p.period, p.value]));
    return data.series.map((p) => ({
      periodLabel: formatPeriodLabel(p.period, data.granularity),
      value: p.value,
      rollingAverage: rollingByPeriod.get(p.period) ?? null,
    }));
  }, [data]);

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 20px 64px' }}>
      <header style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>Catalyst</h1>
        <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0', fontSize: 13 }}>
          Shoal Creek Community Church — unified analytics across giving, attendance, email, web, video, and social.
        </p>
      </header>

      <section style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
        {HEADLINE_METRICS.map((h) => {
          const key = metricKey(h.source, h.metric);
          const resp = highlights[key];
          const series = resp?.series ?? [];
          const value = series.length ? series[series.length - 1].value : null;
          const previous = series.length > 1 ? series[series.length - 2].value : null;
          const unit = catalog.find((c) => c.source === h.source && c.metric === h.metric)?.unit ?? 'count';
          return <Highlight key={key} label={h.label} value={value} previous={previous} unit={unit} />;
        })}
      </section>

      <section
        style={{
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          alignItems: 'center',
          marginBottom: 16,
          paddingBottom: 16,
          borderBottom: '1px solid var(--border)',
        }}
      >
        <select
          value={selectedKey}
          onChange={(e) => setSelectedKey(e.target.value)}
          style={{
            padding: '8px 10px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text-primary)',
            fontSize: 13,
            minWidth: 260,
          }}
        >
          {Object.entries(grouped).map(([category, entries]) => (
            <optgroup key={category} label={CATEGORY_LABELS[category as Category] ?? category}>
              {entries.map((entry) => (
                <option key={metricKey(entry.source, entry.metric)} value={metricKey(entry.source, entry.metric)}>
                  {entry.source} · {entry.label}
                  {!entry.hasData ? ' (no data yet)' : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        <div style={{ display: 'flex', gap: 4, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: 3 }}>
          {GRANULARITIES.map((g) => (
            <button
              key={g.value}
              onClick={() => setGranularity(g.value)}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: 'none',
                fontSize: 13,
                cursor: 'pointer',
                background: granularity === g.value ? 'var(--series-1)' : 'transparent',
                color: granularity === g.value ? '#fff' : 'var(--text-secondary)',
              }}
            >
              {g.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowTable((v) => !v)}
          style={{
            marginLeft: 'auto',
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text-secondary)',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          {showTable ? 'Show chart' : 'View as table'}
        </button>
      </section>

      {loading && <p style={{ color: 'var(--text-muted)' }}>Loading…</p>}

      {!loading && data && data.series.length === 0 && (
        <p style={{ color: 'var(--text-muted)' }}>
          No data for {data.def.label} yet. Once its connector is configured (see README) and <code>npm run ingest</code> has run, it'll show up here.
        </p>
      )}

      {!loading && data && data.series.length > 0 && !showTable && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '20px 12px 8px' }}>
          <h2 style={{ fontSize: 15, margin: '0 0 4px 20px' }}>{data.def.label}</h2>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '0 0 12px 20px' }}>
            {data.def.source} · {GRANULARITIES.find((g) => g.value === granularity)?.label}
            {data.rollingAverage ? ' · with 12-week rolling average' : ''}
          </p>
          <ResponsiveContainer width="100%" height={340}>
            <LineChart data={chartData} margin={{ top: 8, right: 24, left: 8, bottom: 8 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="periodLabel" stroke="var(--baseline)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} />
              <YAxis
                stroke="var(--baseline)"
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                tickLine={false}
                width={64}
                tickFormatter={(v) => formatValue(v, data.def.unit)}
              />
              <Tooltip content={<ChartTooltip unit={data.def.unit} />} />
              {data.rollingAverage && <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />}
              <Line type="monotone" dataKey="value" name={data.def.label} stroke="var(--series-1)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              {data.rollingAverage && (
                <Line
                  type="monotone"
                  dataKey="rollingAverage"
                  name="12-week rolling avg"
                  stroke="var(--rolling-avg)"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {!loading && data && data.series.length > 0 && showTable && (
        <div style={{ overflowX: 'auto', border: '1px solid var(--border)', borderRadius: 12 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'var(--surface)' }}>
                <th style={{ textAlign: 'left', padding: '10px 16px', borderBottom: '1px solid var(--border)' }}>Period</th>
                <th style={{ textAlign: 'right', padding: '10px 16px', borderBottom: '1px solid var(--border)' }}>{data.def.label}</th>
                {data.rollingAverage && (
                  <th style={{ textAlign: 'right', padding: '10px 16px', borderBottom: '1px solid var(--border)' }}>12-week avg</th>
                )}
              </tr>
            </thead>
            <tbody>
              {[...data.series].reverse().map((p) => {
                const avg = data.rollingAverage?.find((r) => r.period === p.period);
                return (
                  <tr key={p.period}>
                    <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--border)' }}>{formatPeriodLabel(p.period, granularity)}</td>
                    <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--border)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {formatValue(p.value, data.def.unit)}
                    </td>
                    {data.rollingAverage && (
                      <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--border)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {avg ? formatValue(avg.value, data.def.unit) : '—'}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
