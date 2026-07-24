import { assertConfigured, type Connector, type DateRange, type MetricRow } from './types';

// Mailchimp Marketing API. Auth is HTTP Basic with any username and the API
// key as the password; the data center (e.g. "us21") is the suffix after
// the dash in the key itself, so MAILCHIMP_SERVER just needs to match the
// account's login URL prefix (matches the mailchimp_server field already
// used by the weekly-db-sync skill's sync_config.json).
//
// Campaign send/open/click counts land on the campaign's send date, so
// campaign-level report data is bucketed by day using send_time -- there is
// no true daily granularity from Mailchimp beyond "which day was this
// campaign sent."

function authHeaders(): HeadersInit {
  const token = Buffer.from(`anystring:${process.env.MAILCHIMP_API_KEY}`).toString('base64');
  return { Authorization: `Basic ${token}`, Accept: 'application/json' };
}

function baseUrl(): string {
  return `https://${process.env.MAILCHIMP_SERVER}.api.mailchimp.com/3.0`;
}

async function getJson(url: string, headers: HeadersInit): Promise<any> {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Mailchimp authentication failed -- check MAILCHIMP_API_KEY.');
    throw new Error(`Mailchimp API error ${res.status}: ${res.statusText} at ${url}`);
  }
  return res.json();
}

export const mailchimpConnector: Connector = {
  source: 'mailchimp',

  isConfigured() {
    return Boolean(process.env.MAILCHIMP_API_KEY && process.env.MAILCHIMP_SERVER && process.env.MAILCHIMP_LIST_ID);
  },

  requiredEnvVars() {
    return ['MAILCHIMP_API_KEY', 'MAILCHIMP_SERVER', 'MAILCHIMP_LIST_ID'];
  },

  async fetchMetrics(range: DateRange): Promise<MetricRow[]> {
    assertConfigured('mailchimp', this.requiredEnvVars());
    const headers = authHeaders();

    // Campaigns sent to the configured audience in range, with report stats included.
    const campaignsUrl =
      `${baseUrl()}/campaigns?count=1000&status=sent&list_id=${process.env.MAILCHIMP_LIST_ID}` +
      `&since_send_time=${range.start}T00:00:00Z&before_send_time=${range.end}T23:59:59Z`;
    const campaigns = await getJson(campaignsUrl, headers);

    const sentByDay = new Map<string, number>();
    const opensByDay = new Map<string, number>();
    const clicksByDay = new Map<string, number>();
    const unsubsByDay = new Map<string, number>();

    for (const campaign of campaigns.campaigns ?? []) {
      const day = (campaign.send_time ?? '').slice(0, 10);
      if (!day) continue;
      const report = await getJson(`${baseUrl()}/reports/${campaign.id}`, headers);

      sentByDay.set(day, (sentByDay.get(day) ?? 0) + (report.emails_sent ?? 0));
      opensByDay.set(day, (opensByDay.get(day) ?? 0) + (report.opens?.opens_total ?? 0));
      clicksByDay.set(day, (clicksByDay.get(day) ?? 0) + (report.clicks?.clicks_total ?? 0));
      unsubsByDay.set(day, (unsubsByDay.get(day) ?? 0) + (report.unsubscribed ?? 0));
    }

    // New subscribers: audience "activity" isn't exposed per-day cheaply, so
    // this uses list member timestamp_opt-in filtered client-side -- fine at
    // Shoal Creek's audience size, but worth revisiting if the list grows
    // into the tens of thousands.
    const membersByDay = new Map<string, number>();
    let offset = 0;
    const count = 1000;
    for (;;) {
      const membersUrl =
        `${baseUrl()}/lists/${process.env.MAILCHIMP_LIST_ID}/members?count=${count}&offset=${offset}` +
        `&since_timestamp_opt=${range.start}T00:00:00Z&before_timestamp_opt=${range.end}T23:59:59Z` +
        `&fields=members.timestamp_opt,total_items`;
      const page = await getJson(membersUrl, headers);
      const members = page.members ?? [];
      for (const m of members) {
        const day = (m.timestamp_opt ?? '').slice(0, 10);
        if (!day) continue;
        membersByDay.set(day, (membersByDay.get(day) ?? 0) + 1);
      }
      offset += count;
      if (members.length < count) break;
    }

    const rows: MetricRow[] = [];
    for (const [date, value] of sentByDay) rows.push({ metric: 'emails_sent', date, value });
    for (const [date, value] of opensByDay) rows.push({ metric: 'opens', date, value });
    for (const [date, value] of clicksByDay) rows.push({ metric: 'clicks', date, value });
    for (const [date, value] of unsubsByDay) rows.push({ metric: 'unsubscribes', date, value });
    for (const [date, value] of membersByDay) rows.push({ metric: 'new_subscribers', date, value });
    return rows;
  },
};
