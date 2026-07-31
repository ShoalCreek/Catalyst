import { assertConfigured, type Connector, type DateRange, type MetricRow } from './types';

// Meta Graph API covers both the Facebook Page and the linked Instagram
// Business account under one app + long-lived access token
// (developers.facebook.com/docs/graph-api). Get a long-lived Page access
// token via Graph API Explorer or the standard OAuth exchange, and the
// Instagram Business Account ID via GET /{page-id}?fields=instagram_business_account.
//
// Caveat: Meta periodically renames/deprecates Page & IG Insights metrics
// across Graph API versions -- the metric names below (page_impressions,
// page_engaged_users, impressions, reach) are current as of recent API
// versions but should be checked against META_GRAPH_API_VERSION's supported
// metrics list (Graph API Explorer will show a clear error naming any
// metric that's been retired) before trusting the numbers.

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || 'v21.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

interface InsightValue {
  value: number;
  end_time: string; // ISO datetime
}
interface InsightMetric {
  name: string;
  values: InsightValue[];
}

async function getInsights(objectId: string, metrics: string[], range: DateRange, token: string): Promise<InsightMetric[]> {
  const url =
    `${GRAPH_BASE}/${objectId}/insights?metric=${metrics.join(',')}&period=day` +
    `&since=${range.start}&until=${range.end}&access_token=${token}`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Meta Graph API insights error ${res.status}: ${body}`);
  }
  const body = await res.json();
  return body.data ?? [];
}

function insightsToRows(insights: InsightMetric[], metricNameMap: Record<string, string>): MetricRow[] {
  const rows: MetricRow[] = [];
  for (const insight of insights) {
    const metric = metricNameMap[insight.name];
    if (!metric) continue;
    for (const point of insight.values) {
      rows.push({ metric, date: point.end_time.slice(0, 10), value: Number(point.value) || 0 });
    }
  }
  return rows;
}

export const facebookConnector: Connector = {
  source: 'facebook',

  isConfigured() {
    return Boolean(process.env.META_PAGE_ID && process.env.META_PAGE_ACCESS_TOKEN);
  },

  requiredEnvVars() {
    return ['META_PAGE_ID', 'META_PAGE_ACCESS_TOKEN'];
  },

  async fetchMetrics(range: DateRange): Promise<MetricRow[]> {
    assertConfigured('facebook', this.requiredEnvVars());
    const token = process.env.META_PAGE_ACCESS_TOKEN!;
    const pageId = process.env.META_PAGE_ID!;

    const insights = await getInsights(pageId, ['page_impressions', 'page_engaged_users'], range, token);
    const rows = insightsToRows(insights, {
      page_impressions: 'page_impressions',
      page_engaged_users: 'page_engagements',
    });

    const pageRes = await fetch(`${GRAPH_BASE}/${pageId}?fields=followers_count&access_token=${token}`);
    if (pageRes.ok) {
      const page = await pageRes.json();
      if (page.followers_count !== undefined) {
        rows.push({ metric: 'followers_total', date: range.end, value: Number(page.followers_count) });
      }
    }

    return rows;
  },
};

export const instagramConnector: Connector = {
  source: 'instagram',

  isConfigured() {
    return Boolean(process.env.META_IG_USER_ID && process.env.META_PAGE_ACCESS_TOKEN);
  },

  requiredEnvVars() {
    return ['META_IG_USER_ID', 'META_PAGE_ACCESS_TOKEN'];
  },

  async fetchMetrics(range: DateRange): Promise<MetricRow[]> {
    assertConfigured('instagram', this.requiredEnvVars());
    const token = process.env.META_PAGE_ACCESS_TOKEN!;
    const igUserId = process.env.META_IG_USER_ID!;

    const insights = await getInsights(igUserId, ['impressions', 'reach'], range, token);
    const rows = insightsToRows(insights, {
      impressions: 'impressions',
      reach: 'reach',
    });

    const userRes = await fetch(`${GRAPH_BASE}/${igUserId}?fields=followers_count&access_token=${token}`);
    if (userRes.ok) {
      const user = await userRes.json();
      if (user.followers_count !== undefined) {
        rows.push({ metric: 'followers_total', date: range.end, value: Number(user.followers_count) });
      }
    }

    // "engagement" (likes + comments + saves) isn't a first-class daily
    // Insights metric for IG the way impressions/reach are -- left
    // unpopulated here rather than approximated; revisit once real account
    // access makes it possible to check what the API actually returns.

    return rows;
  },
};
