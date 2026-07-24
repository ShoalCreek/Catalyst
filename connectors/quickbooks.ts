import fs from 'node:fs';
import path from 'node:path';
import { assertConfigured, type Connector, type DateRange, type MetricRow } from './types';

// QuickBooks Online Accounting API (developer.intuit.com). Auth is OAuth2:
// QBO refresh tokens rotate on every use and expire after ~100 days idle, so
// the refreshed token is persisted to disk and reused on the next run rather
// than re-reading the (now stale) env var every time.
//
// IMPORTANT: the report-parsing logic below (parseDailyReport) is written
// against Intuit's documented ProfitAndLoss report shape but has not been
// exercised against a live company file -- there was no QBO sandbox
// available while building this. It fails loudly (throws) rather than
// silently returning wrong numbers if the response shape doesn't match what
// it expects. Validate it against a real report once QBO credentials are
// available, before trusting the numbers on the dashboard.

const TOKEN_STORE_PATH = process.env.QBO_TOKEN_STORE_PATH || path.join(process.cwd(), 'data', 'qbo_token.json');
const TOKEN_ENDPOINT = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
const API_BASE = process.env.QBO_ENVIRONMENT === 'sandbox'
  ? 'https://sandbox-quickbooks.api.intuit.com'
  : 'https://quickbooks.api.intuit.com';

interface TokenStore {
  access_token: string;
  refresh_token: string;
  obtained_at: string;
}

function loadStoredRefreshToken(): string {
  try {
    const stored: TokenStore = JSON.parse(fs.readFileSync(TOKEN_STORE_PATH, 'utf-8'));
    return stored.refresh_token;
  } catch {
    return process.env.QBO_REFRESH_TOKEN!;
  }
}

async function refreshAccessToken(): Promise<string> {
  const refreshToken = loadStoredRefreshToken();
  const basicAuth = Buffer.from(`${process.env.QBO_CLIENT_ID}:${process.env.QBO_CLIENT_SECRET}`).toString('base64');

  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
  });

  if (!res.ok) {
    throw new Error(
      `QuickBooks token refresh failed (${res.status}). The refresh token may have expired -- ` +
        're-authorize the app in the Intuit developer dashboard and update QBO_REFRESH_TOKEN.',
    );
  }

  const body = await res.json();
  fs.mkdirSync(path.dirname(TOKEN_STORE_PATH), { recursive: true });
  fs.writeFileSync(
    TOKEN_STORE_PATH,
    JSON.stringify(
      { access_token: body.access_token, refresh_token: body.refresh_token, obtained_at: new Date().toISOString() } satisfies TokenStore,
      null,
      2,
    ),
  );
  return body.access_token;
}

interface ColData {
  value?: string;
}
interface ReportRow {
  type?: string;
  group?: string;
  Summary?: { ColData: ColData[] };
  Rows?: { Row: ReportRow[] };
  ColData?: ColData[];
}
interface ReportResponse {
  Columns: { Column: { ColTitle: string; ColType: string }[] };
  Rows: { Row: ReportRow[] };
}

function findRowByGroup(rows: ReportRow[], group: string): ReportRow | undefined {
  for (const row of rows) {
    if (row.group === group) return row;
    if (row.Rows?.Row) {
      const found = findRowByGroup(row.Rows.Row, group);
      if (found) return found;
    }
  }
  return undefined;
}

/** Extracts one metric's per-day values from a P&L report grouped by day. */
function extractDailySeries(report: ReportResponse, group: string): Map<string, number> {
  const row = findRowByGroup(report.Rows.Row, group);
  const colData = row?.Summary?.ColData ?? row?.ColData;
  if (!colData) {
    throw new Error(
      `QuickBooks P&L report is missing the expected "${group}" row -- the report shape may have ` +
        'changed. Inspect a raw report response and update connectors/quickbooks.ts before trusting this data.',
    );
  }

  const columns = report.Columns.Column;
  if (colData.length !== columns.length) {
    throw new Error(
      `QuickBooks P&L "${group}" row has ${colData.length} columns but the report header has ${columns.length} -- ` +
        'refusing to guess the alignment. Inspect the raw response before trusting this data.',
    );
  }

  const series = new Map<string, number>();
  // Column 0 is the row-label column; data columns start at index 1.
  for (let i = 1; i < columns.length; i++) {
    const title = columns[i].ColTitle;
    const parsed = new Date(title);
    if (Number.isNaN(parsed.getTime())) continue; // e.g. a trailing "Total" column
    const date = parsed.toISOString().slice(0, 10);
    const raw = colData[i]?.value;
    const value = raw ? Number(raw) : 0;
    if (Number.isNaN(value)) {
      throw new Error(`QuickBooks P&L "${group}" column "${title}" has a non-numeric value "${raw}".`);
    }
    series.set(date, value);
  }
  return series;
}

export const quickbooksConnector: Connector = {
  source: 'quickbooks',

  isConfigured() {
    return Boolean(
      process.env.QBO_CLIENT_ID &&
        process.env.QBO_CLIENT_SECRET &&
        process.env.QBO_REALM_ID &&
        (process.env.QBO_REFRESH_TOKEN || fs.existsSync(TOKEN_STORE_PATH)),
    );
  },

  requiredEnvVars() {
    return ['QBO_CLIENT_ID', 'QBO_CLIENT_SECRET', 'QBO_REALM_ID', 'QBO_REFRESH_TOKEN'];
  },

  async fetchMetrics(range: DateRange): Promise<MetricRow[]> {
    assertConfigured('quickbooks', this.requiredEnvVars());
    const accessToken = await refreshAccessToken();

    const url =
      `${API_BASE}/v3/company/${process.env.QBO_REALM_ID}/reports/ProfitAndLoss` +
      `?start_date=${range.start}&end_date=${range.end}&summarize_column_by=Days&minorversion=65`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`QuickBooks reports API error ${res.status}: ${res.statusText}`);
    }
    const report: ReportResponse = await res.json();

    const income = extractDailySeries(report, 'Income');
    const expenses = extractDailySeries(report, 'Expenses');
    const netIncome = extractDailySeries(report, 'NetIncome');

    const rows: MetricRow[] = [];
    for (const [date, value] of income) rows.push({ metric: 'total_income_usd', date, value });
    for (const [date, value] of expenses) rows.push({ metric: 'total_expenses_usd', date, value });
    for (const [date, value] of netIncome) rows.push({ metric: 'net_income_usd', date, value });
    return rows;
  },
};
