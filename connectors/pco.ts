import { assertConfigured, type Connector, type DateRange, type MetricRow } from './types';

// Planning Center Online API. Auth is HTTP Basic with a Personal Access
// Token's Application ID + Secret (developer.planningcenteronline.com).
// Same auth pattern as the existing pco-weekly-sync skill's pco_sync.py --
// endpoints below (check-ins, giving) mirror what that script already
// validates in production, so a working PCO_APP_ID/PCO_SECRET pair from that
// setup will work here too.

const PCO_BASE = 'https://api.planningcenteronline.com';
const PAGE_SIZE = 100;

function authHeaders(): HeadersInit {
  const token = Buffer.from(`${process.env.PCO_APP_ID}:${process.env.PCO_SECRET}`).toString('base64');
  return { Authorization: `Basic ${token}`, Accept: 'application/json' };
}

async function paginate(url: string, headers: HeadersInit): Promise<any[]> {
  const items: any[] = [];
  let next: string | null = url;
  while (next) {
    const res: Response = await fetch(next, { headers });
    if (!res.ok) {
      if (res.status === 401) throw new Error('PCO authentication failed -- check PCO_APP_ID / PCO_SECRET.');
      throw new Error(`PCO API error ${res.status}: ${res.statusText} at ${next}`);
    }
    const body: any = await res.json();
    items.push(...(body.data ?? []));
    next = body.links?.next ?? null;
  }
  return items;
}

function toDayBucket(isoTimestamp: string): string {
  return isoTimestamp.slice(0, 10); // YYYY-MM-DD
}

export const pcoConnector: Connector = {
  source: 'pco',

  isConfigured() {
    return Boolean(process.env.PCO_APP_ID && process.env.PCO_SECRET);
  },

  requiredEnvVars() {
    return ['PCO_APP_ID', 'PCO_SECRET'];
  },

  async fetchMetrics(range: DateRange): Promise<MetricRow[]> {
    assertConfigured('pco', this.requiredEnvVars());
    const headers = authHeaders();

    const since = `${range.start}T00:00:00Z`;
    const before = `${range.end}T23:59:59Z`;

    const [checkins, donations, newPeople] = await Promise.all([
      paginate(
        `${PCO_BASE}/check-ins/v2/check_ins?per_page=${PAGE_SIZE}&where[created_at][gte]=${encodeURIComponent(since)}&where[created_at][lte]=${encodeURIComponent(before)}`,
        headers,
      ),
      paginate(
        `${PCO_BASE}/giving/v2/donations?per_page=${PAGE_SIZE}&where[received_at][gte]=${encodeURIComponent(since)}&where[received_at][lte]=${encodeURIComponent(before)}`,
        headers,
      ),
      paginate(
        `${PCO_BASE}/people/v2/people?per_page=${PAGE_SIZE}&where[created_at][gte]=${encodeURIComponent(since)}&where[created_at][lte]=${encodeURIComponent(before)}`,
        headers,
      ),
    ]);

    const attendanceByDay = new Map<string, number>();
    for (const ci of checkins) {
      const createdAt = ci.attributes?.created_at;
      if (!createdAt) continue;
      const day = toDayBucket(createdAt);
      attendanceByDay.set(day, (attendanceByDay.get(day) ?? 0) + 1);
    }

    const givingByDay = new Map<string, number>();
    for (const don of donations) {
      const receivedAt = don.attributes?.received_at;
      if (!receivedAt) continue;
      const day = toDayBucket(receivedAt);
      const amount = (don.attributes?.amount_cents ?? 0) / 100;
      givingByDay.set(day, (givingByDay.get(day) ?? 0) + amount);
    }

    const newPeopleByDay = new Map<string, number>();
    for (const person of newPeople) {
      const createdAt = person.attributes?.created_at;
      if (!createdAt) continue;
      const day = toDayBucket(createdAt);
      newPeopleByDay.set(day, (newPeopleByDay.get(day) ?? 0) + 1);
    }

    // Active groups is a point-in-time count (agg: 'last' in the catalog), not
    // a per-day event, so it's fetched once and stamped on the range's last day.
    const groups = await paginate(`${PCO_BASE}/groups/v2/groups?per_page=${PAGE_SIZE}`, headers);

    const rows: MetricRow[] = [];
    for (const [date, value] of attendanceByDay) rows.push({ metric: 'attendance_count', date, value });
    for (const [date, value] of givingByDay) rows.push({ metric: 'giving_total_usd', date, value });
    for (const [date, value] of newPeopleByDay) rows.push({ metric: 'new_people_count', date, value });
    rows.push({ metric: 'active_groups_count', date: range.end, value: groups.length });
    return rows;
  },
};
