/**
 * Google Cloud only (ZONE_AUTH=google). The original One DSD service is private, so a front door has to
 * show who it is when it forwards a request there. The proof is a short-lived identity token from
 * Google's metadata server, made for that one service.
 */
let cached: { token: string; expires: number; audience: string } | undefined;

export async function zoneIdentityToken(origin: string, send: typeof fetch = fetch): Promise<string> {
  const audience = new URL(origin).origin;
  if (cached && cached.audience === audience && cached.expires > Date.now()) return cached.token;
  const response = await send(`http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=${encodeURIComponent(audience)}`, {
    headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`Google identity for the private zone failed (${response.status}).`);
  const token = (await response.text()).trim();
  // Tokens last about an hour.
  cached = { token, audience, expires: Date.now() + 50 * 60 * 1000 };
  return token;
}
