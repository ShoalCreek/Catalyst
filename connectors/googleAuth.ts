import crypto from 'node:crypto';

const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

/**
 * Standard OAuth2 refresh-token flow, for APIs authorized once by a human
 * (e.g. "connect your YouTube channel") and then run unattended.
 */
export async function refreshGoogleAccessToken(clientId: string, clientSecret: string, refreshToken: string): Promise<string> {
  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) {
    throw new Error(`Google OAuth token refresh failed (${res.status}). The refresh token may have been revoked.`);
  }
  const body = await res.json();
  return body.access_token;
}

/**
 * Service-account JWT-bearer flow, for server-to-server APIs where a human
 * grants a service account's email address access once (e.g. adding it as a
 * Viewer on a GA4 property) rather than doing an interactive OAuth consent
 * screen on every token refresh.
 */
export async function getServiceAccountAccessToken(serviceAccountKeyJson: string, scope: string): Promise<string> {
  const key = JSON.parse(serviceAccountKeyJson) as { client_email: string; private_key: string };

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = {
    iss: key.client_email,
    scope,
    aud: GOOGLE_TOKEN_ENDPOINT,
    iat: now,
    exp: now + 3600,
  };

  const encode = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const unsigned = `${encode(header)}.${encode(claims)}`;
  const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
  const jwt = `${unsigned}.${signature}`;

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!res.ok) {
    throw new Error(`Google service-account auth failed (${res.status}). Check the service account key and its granted access.`);
  }
  const body = await res.json();
  return body.access_token;
}
