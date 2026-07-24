import type { Connector, DateRange, MetricRow } from './types';

// Gloo. NOT IMPLEMENTED -- Gloo (gloo.us) is a ministry platform, but no
// public reporting/analytics API was confirmed to exist while building this.
// Before implementing:
//  1. Check whether Shoal Creek's Gloo account/plan exposes any API or
//     partner data-export feed at all -- some ministry platforms only offer
//     CSV export from the admin dashboard, with no programmatic access.
//  2. If an API exists, get its docs and auth model from Gloo directly
//     (account rep or developer portal) -- there's nothing to safely guess
//     here the way there is for a documented public API.
//  3. If only CSV export exists, the practical path is a manual/scheduled
//     import script that reads an exported file instead of a live connector.

export const glooConnector: Connector = {
  source: 'gloo',

  isConfigured() {
    return false;
  },

  requiredEnvVars() {
    return [];
  },

  async fetchMetrics(_range: DateRange): Promise<MetricRow[]> {
    throw new Error(
      'Gloo connector is not implemented -- see the comment at the top of connectors/gloo.ts. Confirm Gloo exposes ' +
        'any API/export before building this one.',
    );
  },
};
