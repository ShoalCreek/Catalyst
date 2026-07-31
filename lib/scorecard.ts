import type { SourceId } from './metricCatalog';

/** Which direction counts as a "win" for this metric when computing momentum. */
export type Direction = 'up' | 'down';

export interface ScorecardMetric {
  source: SourceId;
  metric: string;
  label: string;
  goodDirection: Direction;
}

/**
 * Curated subset of METRIC_CATALOG for the weekly L10 scorecard -- the
 * handful of numbers meant to be read out loud in the meeting, not the full
 * drill-down catalog. "New People" covers both in-person PCO entries and
 * Aware3/SC App signups, since app signups flow into PCO automatically and
 * aren't currently distinguishable as their own stream.
 */
export const SCORECARD_METRICS: ScorecardMetric[] = [
  { source: 'pco', metric: 'new_people_count', label: 'New People (incl. App)', goodDirection: 'up' },
  { source: 'pco', metric: 'attendance_count', label: 'Attendance', goodDirection: 'up' },
  { source: 'pco', metric: 'giving_total_usd', label: 'Giving', goodDirection: 'up' },
  { source: 'website', metric: 'sessions', label: 'Website Visitors', goodDirection: 'up' },
  { source: 'mailchimp', metric: 'new_subscribers', label: 'New Subscribers', goodDirection: 'up' },
  { source: 'mailchimp', metric: 'unsubscribes', label: 'Unsubscribes', goodDirection: 'down' },
];

/**
 * Stats requested for the scorecard that don't have a connector yet -- shown
 * as placeholder tiles so the gap is visible on the dashboard itself.
 */
export const SCORECARD_NOT_CONNECTED: { label: string; note: string }[] = [
  { label: 'Google Ad Grant Activity', note: 'Needs a Google Ads API connector -- not built yet' },
];
