import { getServiceAccountAccessToken } from './googleAuth';
import { assertConfigured, type Connector, type DateRange, type MetricRow } from './types';

// ShoalCreek.org analytics via the Google Analytics 4 Data API. Assumes GA4
// is the site's analytics platform -- confirm that's actually what's
// installed on the site (vs. a host-native analytics tool) before wiring
// this up. Auth is a GA4 service account (create one in Google Cloud
// Console, then add its email as a Viewer on the GA4 property under
// Admin > Property Access Management) rather than interactive OAuth, since
// this runs unattended on a schedule.

const GA4_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

export const websiteConnector: Connector = {
  source: 'website',

  isConfigured() {
    return Boolean(process.env.GA4_PROPERTY_ID && process.env.GA4_SERVICE_ACCOUNT_KEY);
  },

  requiredEnvVars() {
    return ['GA4_PROPERTY_ID', 'GA4_SERVICE_ACCOUNT_KEY'];
  },

  async fetchMetrics(range: DateRange): Promise<MetricRow[]> {
    assertConfigured('website', this.requiredEnvVars());
    const accessToken = await getServiceAccountAccessToken(process.env.GA4_SERVICE_ACCOUNT_KEY!, GA4_SCOPE);

    const res = await fetch(
      `https://analyticsdata.googleapis.com/v1beta/properties/${process.env.GA4_PROPERTY_ID}:runReport`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateRanges: [{ startDate: range.start, endDate: range.end }],
          dimensions: [{ name: 'date' }],
          metrics: [
            { name: 'sessions' },
            { name: 'totalUsers' },
            { name: 'screenPageViews' },
            { name: 'userEngagementDuration' },
          ],
        }),
      },
    );
    if (!res.ok) {
      throw new Error(`GA4 Data API error ${res.status}: ${res.statusText}`);
    }
    const body = await res.json();

    const rows: MetricRow[] = [];
    for (const row of body.rows ?? []) {
      const raw = row.dimensionValues[0].value; // YYYYMMDD
      const date = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
      const [sessions, users, pageviews, engagementDurationSec] = row.metricValues.map((v: { value: string }) => Number(v.value));

      rows.push({ metric: 'sessions', date, value: sessions });
      rows.push({ metric: 'users', date, value: users });
      rows.push({ metric: 'pageviews', date, value: pageviews });
      rows.push({ metric: 'avg_engagement_time_sec', date, value: sessions > 0 ? engagementDurationSec / sessions : 0 });
    }
    return rows;
  },
};
