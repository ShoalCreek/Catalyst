import type { SourceId } from '../lib/metricCatalog';

export interface MetricRow {
  metric: string;
  date: string; // YYYY-MM-DD
  value: number;
}

export interface DateRange {
  start: string; // YYYY-MM-DD, inclusive
  end: string; // YYYY-MM-DD, inclusive
}

export interface Connector {
  source: SourceId;
  /** True once the env vars this connector needs are present. */
  isConfigured(): boolean;
  /** List the env var names this connector reads, for error messages and docs. */
  requiredEnvVars(): string[];
  fetchMetrics(range: DateRange): Promise<MetricRow[]>;
}

export class ConnectorNotConfiguredError extends Error {
  constructor(public readonly source: SourceId, public readonly missing: string[]) {
    super(`${source} connector is not configured -- missing env var(s): ${missing.join(', ')}`);
    this.name = 'ConnectorNotConfiguredError';
  }
}

/** Shared guard: throws ConnectorNotConfiguredError listing whichever required vars are unset. */
export function assertConfigured(source: SourceId, requiredEnvVars: string[]): void {
  const missing = requiredEnvVars.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new ConnectorNotConfiguredError(source, missing);
  }
}
