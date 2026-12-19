/**
 * One DSD's address is dsd.peopleaccessculture.com. When PAC_FORWARD_ORIGIN is set, a person who opens a page
 * on any other address of this application (such as its Railway address) is sent to the same page there.
 *
 * Only top-level page visits move. Files, API calls, Next.js assets, prefetches and server-to-server requests
 * are answered here as before, and anyone signed in as the owner stays on this address so that work keeps going.
 */
const SIGNED_IN_COOKIES = ["pac_owner"];
const FILE = /\.(?:ico|png|jpe?g|webp|avif|gif|svg|mp3|m4a|wav|mp4|webm|vtt|pdf|txt|xml|json|js|css|map|woff2?|ttf|docx?|xlsx?|pptx?|zip)$/i;

export type ForwardRequest = {
  method: string;
  host: string;
  pathname: string;
  search: string;
  header: (name: string) => string | null;
  hasCookie: (name: string) => boolean;
};

export function forwardOrigin(value = process.env.PAC_FORWARD_ORIGIN): string {
  try {
    const url = new URL((value ?? "").trim());
    return url.protocol === "https:" && !url.username && !url.password ? url.origin : "";
  } catch {
    return "";
  }
}

/** The address to send this request to, or undefined to answer it here. */
export function forwardDestination(request: ForwardRequest, origin = forwardOrigin()): string | undefined {
  if (!origin) return undefined;
  if (request.method !== "GET" && request.method !== "HEAD") return undefined;
  if (request.host.toLowerCase() === new URL(origin).host) return undefined;
  if (request.header("sec-fetch-dest") !== "document" || request.header("sec-fetch-mode") !== "navigate") return undefined;
  if (request.header("sec-purpose") || request.header("purpose") === "prefetch" || request.header("next-router-prefetch")) return undefined;
  const path = request.pathname;
  // The interactive toolkit and its companions are delivered by this release.
  // Keep reloads and review hashes on the origin that owns their browser storage.
  if (/^\/minnesota-communities(?:\/[a-z0-9-]+)?\/?$/.test(path) && !/\/(?:assumptions|calendar|prepare)\/?$/.test(path)) return undefined;
  if (/^\/learn\/equity-toolkit(?:\/resources)?\/?$/.test(path)) return undefined;
  if (path.startsWith("/api/") || path.startsWith("/_next/") || path.startsWith("/media/") || FILE.test(path)) return undefined;
  if (SIGNED_IN_COOKIES.some(request.hasCookie)) return undefined;
  return origin + path + request.search;
}
