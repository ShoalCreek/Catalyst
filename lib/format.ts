export function formatValue(value: number, unit: string): string {
  switch (unit) {
    case 'usd':
      return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    case 'seconds': {
      const m = Math.floor(value / 60);
      const s = Math.round(value % 60);
      return `${m}m ${s}s`;
    }
    case 'minutes':
      return `${Math.round(value).toLocaleString('en-US')} min`;
    case 'percent':
      return `${value.toFixed(1)}%`;
    case 'score':
      return value.toFixed(1);
    default:
      return Math.round(value).toLocaleString('en-US');
  }
}

export function formatPeriodLabel(period: string, granularity: string): string {
  if (granularity === 'week') {
    // "2026-W07" -> "W07 '26"
    const [year, week] = period.split('-W');
    return `W${week} '${year.slice(2)}`;
  }
  if (granularity === 'month') {
    const [year, month] = period.split('-');
    const date = new Date(Number(year), Number(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }
  return period; // quarter ("2026-Q1") and year ("2026") are already readable
}
