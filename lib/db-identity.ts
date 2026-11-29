/**
 * Google Cloud only (DB_AUTH=google). Cloud SQL can accept the running service's own identity in place of a
 * stored database password: the "password" is a short-lived access token from Google's metadata server.
 * Nothing secret is saved anywhere. DATABASE_URL then carries the user name and address, and no password.
 */
let cached: { token: string; expires: number } | undefined;

export async function googleDatabasePassword(send: typeof fetch = fetch, now: () => number = Date.now): Promise<string> {
  if (cached && cached.expires > now()) return cached.token;
  const response = await send("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token", {
    headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`Google identity for the database failed (${response.status}).`);
  const body = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new Error("Google identity for the database returned no token.");
  // Renew a few minutes early so a new connection never offers an expired token.
  cached = { token: body.access_token, expires: now() + Math.max(0, (body.expires_in ?? 0) - 300) * 1000 };
  return body.access_token;
}

export function forgetGoogleDatabasePassword() {
  cached = undefined;
}
