import type { AggType } from './rollup';

export type Category = 'financial' | 'people' | 'engagement' | 'reach';

export type SourceId =
  | 'quickbooks'
  | 'pco'
  | 'mailchimp'
  | 'website'
  | 'youtube'
  | 'vimeo'
  | 'facebook'
  | 'instagram'
  | 'gloo';

export interface MetricDef {
  source: SourceId;
  metric: string;
  label: string;
  category: Category;
  unit: string;
  agg: AggType;
}

/**
 * Single source of truth for every metric the dashboard knows about.
 * `db:init` loads this into metric_catalog so the UI can pull labels/units
 * without hardcoding strings, and connectors reference these metric names
 * when writing rows so they can never drift from what the UI expects.
 *
 * Metrics marked with a source not yet wired to a real API (see
 * connectors/*.ts) are still listed here so the schema and UI are ready the
 * moment credentials land -- only the fetch implementation is a stub.
 */
export const METRIC_CATALOG: MetricDef[] = [
  // QuickBooks -- financial
  { source: 'quickbooks', metric: 'total_income_usd', label: 'Total Income', category: 'financial', unit: 'usd', agg: 'sum' },
  { source: 'quickbooks', metric: 'total_expenses_usd', label: 'Total Expenses', category: 'financial', unit: 'usd', agg: 'sum' },
  { source: 'quickbooks', metric: 'net_income_usd', label: 'Net Income', category: 'financial', unit: 'usd', agg: 'sum' },

  // Planning Center Online -- people + financial
  { source: 'pco', metric: 'attendance_count', label: 'Attendance', category: 'people', unit: 'count', agg: 'sum' },
  { source: 'pco', metric: 'new_people_count', label: 'New People', category: 'people', unit: 'count', agg: 'sum' },
  { source: 'pco', metric: 'giving_total_usd', label: 'Giving (PCO)', category: 'financial', unit: 'usd', agg: 'sum' },
  { source: 'pco', metric: 'active_groups_count', label: 'Active Groups', category: 'people', unit: 'count', agg: 'last' },

  // Mailchimp -- engagement + people
  { source: 'mailchimp', metric: 'emails_sent', label: 'Emails Sent', category: 'engagement', unit: 'count', agg: 'sum' },
  { source: 'mailchimp', metric: 'opens', label: 'Opens', category: 'engagement', unit: 'count', agg: 'sum' },
  { source: 'mailchimp', metric: 'clicks', label: 'Clicks', category: 'engagement', unit: 'count', agg: 'sum' },
  { source: 'mailchimp', metric: 'new_subscribers', label: 'New Subscribers', category: 'people', unit: 'count', agg: 'sum' },
  { source: 'mailchimp', metric: 'unsubscribes', label: 'Unsubscribes', category: 'engagement', unit: 'count', agg: 'sum' },

  // ShoalCreek.org website -- reach + engagement (GA4, pending confirmation of platform)
  { source: 'website', metric: 'sessions', label: 'Sessions', category: 'reach', unit: 'count', agg: 'sum' },
  { source: 'website', metric: 'users', label: 'Users', category: 'reach', unit: 'count', agg: 'sum' },
  { source: 'website', metric: 'pageviews', label: 'Pageviews', category: 'reach', unit: 'count', agg: 'sum' },
  { source: 'website', metric: 'avg_engagement_time_sec', label: 'Avg. Engagement Time', category: 'engagement', unit: 'seconds', agg: 'avg' },

  // YouTube -- reach + engagement
  { source: 'youtube', metric: 'views', label: 'Views', category: 'reach', unit: 'count', agg: 'sum' },
  { source: 'youtube', metric: 'watch_time_minutes', label: 'Watch Time', category: 'engagement', unit: 'minutes', agg: 'sum' },
  { source: 'youtube', metric: 'subscribers_total', label: 'Subscribers', category: 'reach', unit: 'count', agg: 'last' },
  { source: 'youtube', metric: 'likes', label: 'Likes', category: 'engagement', unit: 'count', agg: 'sum' },

  // Vimeo -- reach + engagement
  { source: 'vimeo', metric: 'plays', label: 'Plays', category: 'reach', unit: 'count', agg: 'sum' },
  { source: 'vimeo', metric: 'finishes', label: 'Finishes', category: 'engagement', unit: 'count', agg: 'sum' },

  // Facebook Page -- reach + engagement
  { source: 'facebook', metric: 'page_impressions', label: 'Page Impressions', category: 'reach', unit: 'count', agg: 'sum' },
  { source: 'facebook', metric: 'page_engagements', label: 'Page Engagements', category: 'engagement', unit: 'count', agg: 'sum' },
  { source: 'facebook', metric: 'followers_total', label: 'Followers', category: 'reach', unit: 'count', agg: 'last' },

  // Instagram -- reach + engagement
  { source: 'instagram', metric: 'impressions', label: 'Impressions', category: 'reach', unit: 'count', agg: 'sum' },
  { source: 'instagram', metric: 'reach', label: 'Reach', category: 'reach', unit: 'count', agg: 'sum' },
  { source: 'instagram', metric: 'followers_total', label: 'Followers', category: 'reach', unit: 'count', agg: 'last' },
  { source: 'instagram', metric: 'engagement', label: 'Engagement', category: 'engagement', unit: 'count', agg: 'sum' },

  // Gloo -- placeholder pending confirmation of what Gloo's API actually exposes
  { source: 'gloo', metric: 'active_users', label: 'Active Users', category: 'engagement', unit: 'count', agg: 'last' },
  { source: 'gloo', metric: 'engagement_score', label: 'Engagement Score', category: 'engagement', unit: 'score', agg: 'avg' },
];
