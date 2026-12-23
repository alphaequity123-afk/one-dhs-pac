/**
 * The pages the original One DSD application still supplies, dressed in this application's look on a review copy.
 *
 * On an ordinary deployment these pages pass through the fallback (lib/dsd-zone.ts) exactly as the original application
 * sends them. On a review copy (REVIEW_COPY=1, lib/db.ts) proxy.ts asks for the page itself and adds one style sheet,
 * public/dhs-style/original.css, before </head>. Everything else the original application sent goes on as it came:
 * status, redirects, cookies, security policy and the rest of the page, streamed as it arrives.
 *
 * Only a browser opening a page is answered here. Page data for the in-app router, pictures, scripts, downloads and
 * every submission keep going the way they already went.
 */

/** Addresses the original application answers with a page and this application has neither a page nor a redirect for. */
export const ORIGINAL_PAGES: readonly RegExp[] = [
  // Owner workspace, its sign-in and the team and equity workspaces.
  /^\/consultant(?:\/[^/]+){0,2}$/,
  /^\/one-dsd-team$/,
  /^\/equity-workspace(?:\/(?:policy-analyzer|toolkit))?$/,
  /^\/team-space$/,
  /^\/one-dsd\/team\/(?:resource-selections|workspace)$/,
  // Ask and Search as the older pages' header opens them, the study page and the older landing page.
  /^\/embedded-tools\/(?:ask|search)$/,
  /^\/ask\/study$/,
  /^\/home$/,
  // Older reference pages still reached through earlier links.
  /^\/program\/reflection$/,
  /^\/growth(?:\/[^/]+)?$/,
  /^\/domains(?:\/[^/]+)?$/,
  /^\/areas\/work\/[^/]+$/,
  /^\/equity-policy\/analysis(?:\/[^/]+)?$/,
  /^\/support\/(?:request|track)$/,
  /^\/learn\/self-directed$/,
];

export const ORIGINAL_STYLE = "/dhs-style/original.css";

export function isOriginalPage(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return ORIGINAL_PAGES.some(page => page.test(path));
}

/** A browser opening one of these pages, on its own or inside a frame (the older header opens Ask and Search in one). */
export function wantsOriginalPage(method: string, pathname: string, headers: Headers): boolean {
  if (method !== "GET" || !isOriginalPage(pathname)) return false;
  if (headers.has("rsc") || headers.has("next-router-prefetch") || headers.has("next-url") || headers.has("next-action")) return false;
  const destination = headers.get("sec-fetch-dest");
  return (!destination || destination === "document" || destination === "iframe") && Boolean(headers.get("accept")?.includes("text/html"));
}

/** Headers that describe one connection, not the page. */
const CONNECTION = ["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade"];

/** The original application's origin, or undefined when it is missing, malformed or this site itself. */
export function originalOrigin(requestHosts: Array<string | null>, env: NodeJS.ProcessEnv = process.env): string | undefined {
  const value = env.DHS_DSD_ZONE_ORIGIN || env.PAC_BUILD_ZONE_ORIGIN;
  if (!value || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && local)) || url.username || url.password
    || url.pathname !== "/" || url.search || url.hash || requestHosts.includes(url.host)) return undefined;
  return url.origin;
}

/**
 * The page as the original application sends it, with the style sheet linked. Undefined when it could not be reached,
 * so the caller can let the ordinary fallback answer.
 */
export async function originalPage(request: { url: URL; headers: Headers; signal?: AbortSignal }, origin: string,
  fetcher: typeof fetch = fetch): Promise<Response | undefined> {
  const headers = new Headers(request.headers);
  for (const name of [...CONNECTION, "host", "content-length", "if-none-match", "if-modified-since"]) headers.delete(name);
  // As the fallback does: the original application learns the address the visitor used from this header.
  const host = request.headers.get("host");
  if (host) headers.set("x-forwarded-host", host);
  // Unpacked, so the style sheet can be added; this server packs its own answer.
  headers.set("accept-encoding", "identity");
  const target = new URL(request.url.pathname + request.url.search, origin);
  let upstream: Response;
  try {
    upstream = await fetcher(target, { headers, redirect: "manual", cache: "no-store", signal: request.signal });
  } catch (error) {
    if (request.signal?.aborted) return new Response(null, { status: 499 });
    console.error("original_page_fetch_failed", { path: request.url.pathname, message: error instanceof Error ? error.message.slice(0, 200) : "unknown" });
    return undefined;
  }
  const answer = new Headers(upstream.headers);
  for (const name of [...CONNECTION, "content-encoding", "content-length"]) answer.delete(name);
  // Next.js reads a redirect's address as a whole one; it sends an address on this same site back in its short form.
  const location = answer.get("location");
  if (location && URL.canParse(location, request.url)) answer.set("location", new URL(location, request.url).href);
  const html = Boolean(upstream.body) && /^text\/html\b/i.test(upstream.headers.get("content-type") ?? "");
  if (html) answer.delete("etag");
  return new Response(html ? upstream.body!.pipeThrough(addStyle(ORIGINAL_STYLE)) : upstream.body,
    { status: upstream.status, statusText: upstream.statusText, headers: answer });
}

const HEAD_END = new TextEncoder().encode("</head>");

/** Adds a style sheet link before the first </head>, however the page is cut into pieces; every other byte is unchanged. */
export function addStyle(href: string): TransformStream<Uint8Array, Uint8Array> {
  const link = new TextEncoder().encode(`<link rel="stylesheet" href="${href}"/>`);
  let held: Uint8Array = new Uint8Array(0);
  let done = false;
  return new TransformStream({
    transform(chunk, controller) {
      if (done) { controller.enqueue(chunk); return; }
      const bytes = new Uint8Array(held.length + chunk.length);
      bytes.set(held); bytes.set(chunk, held.length);
      const at = indexOf(bytes, HEAD_END);
      if (at >= 0) {
        done = true; held = new Uint8Array(0);
        controller.enqueue(bytes.slice(0, at)); controller.enqueue(link); controller.enqueue(bytes.slice(at));
        return;
      }
      // Keep only what could be the start of a </head> that the next piece finishes.
      const keep = Math.min(bytes.length, HEAD_END.length - 1);
      if (bytes.length > keep) controller.enqueue(bytes.slice(0, bytes.length - keep));
      held = bytes.slice(bytes.length - keep);
    },
    flush(controller) { if (!done && held.length) controller.enqueue(held); },
  });
}

function indexOf(bytes: Uint8Array, wanted: Uint8Array): number {
  outer: for (let i = 0; i <= bytes.length - wanted.length; i++) {
    for (let j = 0; j < wanted.length; j++) if (bytes[i + j] !== wanted[j]) continue outer;
    return i;
  }
  return -1;
}
