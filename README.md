# Catalyst

A unified analytics dashboard for Shoal Creek Community Church, pulling data from
QuickBooks, Planning Center Online, Mailchimp, the church website, YouTube, Vimeo,
Facebook, Instagram, and Gloo into one place with weekly / monthly / quarterly /
yearly rollups and a 12-week rolling average.

## How it's built

Every source, no matter how different its native API, gets normalized down to one
shape before it touches the database:

```
connector.fetchMetrics({start, end}) -> [{ metric, date, value }, ...]
                                              |
                                              v
                              metrics_daily (source, metric, date, value)
                                              |
                                              v
                          lib/rollup.ts -- week / month / quarter / year
                          + 12-week rolling average (weekly grain only)
                                              |
                                              v
                                  dashboard UI (Next.js + recharts)
```

There's one daily-grain table (`db/schema.sql`). Every rollup is computed from it
at read time — there's no separate aggregate table to keep in sync, and adding a
new metric or a new granularity never requires a migration.

- **`connectors/`** — one file per data source, each implementing the same
  `Connector` interface (`connectors/types.ts`). A connector that isn't configured
  (missing env vars) is skipped, not treated as an error.
- **`lib/rollup.ts`** — the aggregation engine: buckets daily points into ISO
  weeks / months / quarters / years, and computes a trailing N-period rolling
  average. Unit tested in `lib/__tests__/rollup.test.ts` — run `npm test`.
- **`lib/metricCatalog.ts`** — single source of truth for every metric the
  dashboard knows about (label, category, unit, and how it aggregates: sum for
  additive counts, avg for rates, last for point-in-time gauges like follower
  counts).
- **`scripts/ingest.ts`** — the CLI that runs connectors and upserts into SQLite.
- **`app/`** — the Next.js dashboard: a metric picker, a granularity toggle, a
  chart (with the rolling average overlaid at weekly granularity), and a table
  view.

## Quick start

```bash
npm install
npm run seed:demo   # synthetic 2-year dataset across all 9 sources, in a SEPARATE demo.db
npm run dev:demo    # dashboard against the demo data, http://localhost:3000
```

`seed:demo` never touches `data/catalyst.db` (the real database) — it writes to
`data/demo.db` so there's no chance of demo numbers being mistaken for real ones.
Use this to see the dashboard fully populated before any real credentials exist.

For the real thing:

```bash
npm run db:init                        # creates data/catalyst.db + loads the metric catalog
npm run ingest -- --days=90            # pulls the last 90 days from every configured connector
npm run dev                            # dashboard against data/catalyst.db
```

`ingest` skips any source without credentials and tells you exactly which env vars
are missing — see `.env.example`. Run it for one source at a time while wiring
things up: `npm run ingest -- --source=pco --days=365`.

## Connector status

| Source | Status | Auth | Notes |
|---|---|---|---|
| QuickBooks | Implemented, unverified against a live report | OAuth2 (refresh token, auto-rotates) | Parses the P&L report's daily columns; **fails loudly** rather than guessing if the report shape doesn't match what's expected — validate against a real report before trusting the numbers. |
| Planning Center | Implemented | Basic (App ID + Secret) | Same auth pattern as the existing `pco-weekly-sync` skill — a working `PCO_APP_ID`/`PCO_SECRET` from that setup works here too. |
| Mailchimp | Implemented | Basic (API key) | Campaign stats bucket by send date, not true daily; "new subscribers" scans the full member list client-side (fine at Shoal Creek's scale). |
| Website (ShoalCreek.org) | Implemented, assumes GA4 | Service account JWT | **Confirm GA4 is actually the site's analytics platform** before wiring this up — if it's something else, this connector doesn't apply. |
| YouTube | Implemented, unverified | OAuth2 (refresh token) | Needs `youtube.readonly` + `yt-analytics.readonly` scopes when generating the refresh token. |
| Facebook + Instagram | Implemented, unverified | Meta Graph API (long-lived Page token) | Meta renames/deprecates Insights metrics across API versions — check the metric names in `connectors/meta.ts` still exist for `META_GRAPH_API_VERSION`. |
| Vimeo | **Stub — not implemented** | — | Vimeo's standard API exposes lifetime totals per video, not daily breakdowns; daily analytics need a paid plan tier that wasn't confirmed available. See the comment in `connectors/vimeo.ts` for what to check first. |
| Gloo | **Stub — not implemented** | — | No public reporting API was confirmed to exist. See `connectors/gloo.ts`. |

"Implemented, unverified" means: written against the platform's documented API
shape, type-checked, but never exercised against a live account (no sandbox/test
credentials were available while building this). Test each one against real data
before trusting the dashboard numbers, especially QuickBooks — its report-parsing
logic is the most likely to have an edge case.

## About the QuickBooks placeholder data

The QuickBooks MCP connection available while building this pointed at a company
called **"Mercy Alliance,"** not Shoal Creek's own books — Shoal Creek doesn't have
a QuickBooks account connected yet. Per Roy, that's fine as a stand-in: real
Mercy Alliance P&L data (pulled 2026-07-24) was seeded into `data/catalyst.db`
under `source="quickbooks"` via `npm run seed:quickbooks-placeholder`, so the
dashboard shows real numbers end-to-end rather than only synthetic ones.

**Swap it out** the moment Shoal Creek's own QuickBooks is connected: set the
`QBO_*` env vars in `.env.example` and run `npm run ingest -- --source=quickbooks`.
Real ingested rows overwrite the placeholder ones (same primary key), so nothing
extra needs to be cleaned up.

Note the placeholder is monthly totals stamped on each month's first day (that's
all a single report pull returns), not true daily data — so it rolls up correctly
by month/quarter/year, but the weekly view (and 12-week rolling average) will show
one spike per month rather than a smooth trend, until real daily-grain data
replaces it.

## The 12-week rolling average

Specifically a weekly-grain construct: at week *i*, it averages weeks
`max(0, i-11)` through `i`. Early weeks (before 12 weeks of history exist) average
over whatever's available rather than showing nothing, so the line is populated
from day one. It's only computed at weekly granularity — a "12-week average" isn't
a coherent thing to show on a monthly or yearly chart.

## Deployment

This currently reads/writes a local SQLite file (`data/catalyst.db`), which works
for local dev and for running ingestion as a scheduled job on a machine with a
persistent disk (e.g. a cron job on a small VM, or Roy's Mac). It will **not**
survive on a serverless platform with an ephemeral filesystem (e.g. Vercel
serverless functions) — the database would reset on every cold start. Before
deploying there, swap `db/client.ts`'s SQLite connection for a hosted Postgres
(e.g. Vercel Postgres/Neon) — the schema (`db/schema.sql`) and query layer
(`lib/dbQueries.ts`) are small and SQL is close enough to portable that this is a
config change, not a rewrite, but it hasn't been done yet.

## Testing

```bash
npm test        # rollup engine unit tests (date-key math, rolling average)
npx tsc --noEmit # type-check everything, including all connectors
```
