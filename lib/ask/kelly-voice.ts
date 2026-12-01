import "server-only";

/**
 * Kelly's approved voice service (owner rule: answers are read in Kelly's own voice, never a stock voice).
 * On Google Cloud Run the service proves itself with its own Google identity; no key is stored. Elsewhere a Modal
 * proxy key and secret can be set (PAC_HOSTED_VOICE_URL, PAC_HOSTED_VOICE_KEY, PAC_HOSTED_VOICE_SECRET).
 * KELLY_VOICE_URL=off turns read aloud off.
 */
const KELLY_DEFAULT_URL = "https://alphaequity123-afk--one-dsd-kelly-live-voice-kellyvoice-web.us-east.modal.run";
const KELLY_DEFAULT_AUDIENCE = "https://alphaequity123-afk--one-dsd-kelly-live-voice-kellyvoice-web.modal.run";

const env = (name: string) => process.env[name]?.trim() || undefined;

async function googleIdentityToken(audience: string): Promise<string | undefined> {
  try {
    const reply = await fetch(`http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=${encodeURIComponent(audience)}&format=full`, { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5_000) });
    return reply.ok ? (await reply.text()).trim() || undefined : undefined;
  } catch { return undefined; }
}

export function kellyVoice(): { speechUrl: string; credentials: () => Promise<Record<string, string> | undefined> } | undefined {
  const url = env("PAC_HOSTED_VOICE_URL"), key = env("PAC_HOSTED_VOICE_KEY"), secret = env("PAC_HOSTED_VOICE_SECRET");
  if (url && key && secret) return url.startsWith("https://") ? { speechUrl: url, credentials: async () => ({ "Modal-Key": key, "Modal-Secret": secret }) } : undefined;
  const base = env("KELLY_VOICE_URL") ?? (env("K_SERVICE") ? KELLY_DEFAULT_URL : undefined);
  if (!base || base === "off" || !base.startsWith("https://")) return undefined;
  const audience = env("KELLY_VOICE_AUDIENCE") ?? KELLY_DEFAULT_AUDIENCE;
  return {
    speechUrl: `${base.replace(/\/+$/, "")}/speech`,
    credentials: async () => { const token = await googleIdentityToken(audience); return token ? { authorization: `Bearer ${token}` } : undefined; },
  };
}
