import type { Connector, DateRange, MetricRow } from './types';

// Vimeo. NOT IMPLEMENTED as a real pull yet -- left as a documented stub
// rather than guessed-at code, because Vimeo's standard v3.4 API
// (developer.vimeo.com/api) exposes each video's `stats.plays` as a
// lifetime cumulative total, not a per-day breakdown. True daily play/finish
// time series require Vimeo's Analytics feature, which is plan-gated
// (Vimeo Pro/Business and above) and wasn't something to assume without
// confirming Shoal Creek's plan level and testing against a real account.
//
// Before implementing:
//  1. Confirm the account's Vimeo plan includes Analytics.
//  2. Check developer.vimeo.com for the current daily-breakdown endpoint
//     (this has moved/changed over the years) and its exact response shape.
//  3. If Analytics isn't available, the fallback is periodic snapshots of
//     `stats.plays` per video (via GET /me/videos), stored as a 'last'-agg
//     point-in-time gauge rather than faked daily deltas.

export const vimeoConnector: Connector = {
  source: 'vimeo',

  isConfigured() {
    return false;
  },

  requiredEnvVars() {
    return ['VIMEO_ACCESS_TOKEN'];
  },

  async fetchMetrics(_range: DateRange): Promise<MetricRow[]> {
    throw new Error(
      'Vimeo connector is not implemented yet -- see the comment at the top of connectors/vimeo.ts for what to verify before building it.',
    );
  },
};
