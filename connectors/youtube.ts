import { refreshGoogleAccessToken } from './googleAuth';
import { assertConfigured, type Connector, type DateRange, type MetricRow } from './types';

// YouTube Analytics + Data APIs. Auth is standard OAuth2 with a refresh
// token obtained once by the channel owner granting access (YouTube
// Analytics doesn't support service-account access the way GA4 does), then
// reused unattended. Scopes needed when generating the refresh token:
// https://www.googleapis.com/auth/youtube.readonly and
// https://www.googleapis.com/auth/yt-analytics.readonly

export const youtubeConnector: Connector = {
  source: 'youtube',

  isConfigured() {
    return Boolean(process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET && process.env.YOUTUBE_REFRESH_TOKEN);
  },

  requiredEnvVars() {
    return ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET', 'YOUTUBE_REFRESH_TOKEN'];
  },

  async fetchMetrics(range: DateRange): Promise<MetricRow[]> {
    assertConfigured('youtube', this.requiredEnvVars());
    const accessToken = await refreshGoogleAccessToken(
      process.env.YOUTUBE_CLIENT_ID!,
      process.env.YOUTUBE_CLIENT_SECRET!,
      process.env.YOUTUBE_REFRESH_TOKEN!,
    );
    const authHeaders = { Authorization: `Bearer ${accessToken}` };

    const reportsUrl =
      'https://youtubeanalytics.googleapis.com/v2/reports' +
      `?ids=channel%3D%3DMINE&startDate=${range.start}&endDate=${range.end}` +
      '&metrics=views,estimatedMinutesWatched,likes&dimensions=day&sort=day';
    const reportsRes = await fetch(reportsUrl, { headers: authHeaders });
    if (!reportsRes.ok) {
      throw new Error(`YouTube Analytics API error ${reportsRes.status}: ${reportsRes.statusText}`);
    }
    const report = await reportsRes.json();

    const rows: MetricRow[] = [];
    for (const row of report.rows ?? []) {
      const [date, views, watchMinutes, likes] = row;
      rows.push({ metric: 'views', date, value: views });
      rows.push({ metric: 'watch_time_minutes', date, value: watchMinutes });
      rows.push({ metric: 'likes', date, value: likes });
    }

    // Subscriber count is a point-in-time gauge (agg: 'last'), fetched once
    // and stamped on the range's last day.
    const channelRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true', {
      headers: authHeaders,
    });
    if (!channelRes.ok) {
      throw new Error(`YouTube Data API error ${channelRes.status}: ${channelRes.statusText}`);
    }
    const channel = await channelRes.json();
    const subscriberCount = channel.items?.[0]?.statistics?.subscriberCount;
    if (subscriberCount !== undefined) {
      rows.push({ metric: 'subscribers_total', date: range.end, value: Number(subscriberCount) });
    }

    return rows;
  },
};
