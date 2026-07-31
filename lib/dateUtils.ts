// Date-key helpers for rollups. All dates are plain "YYYY-MM-DD" strings and
// all math is done in UTC to avoid local-timezone drift when bucketing.

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function parseUTC(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00Z`);
}

/** Monday of the ISO week containing this date. */
export function isoWeekStart(dateStr: string): string {
  const d = parseUTC(dateStr);
  const dayIdx = (d.getUTCDay() + 6) % 7; // 0 = Monday ... 6 = Sunday
  d.setUTCDate(d.getUTCDate() - dayIdx);
  return toISODate(d);
}

/** ISO 8601 week key, e.g. "2026-W07". Week 1 contains the year's first Thursday. */
export function isoWeekKey(dateStr: string): string {
  const d = parseUTC(dateStr);
  const dayIdx = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dayIdx + 3); // move to this week's Thursday

  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const firstThursdayDayIdx = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstThursdayDayIdx + 3);

  const weekNum = 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 86400000));
  return `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

export function monthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function quarterKey(dateStr: string): string {
  const [y, m] = dateStr.split('-').map(Number);
  return `${y}-Q${Math.ceil(m / 3)}`;
}

export function yearKey(dateStr: string): string {
  return dateStr.slice(0, 4);
}
