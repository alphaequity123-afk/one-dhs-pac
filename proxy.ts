import { NextResponse, type NextRequest } from "next/server";
import { forwardDestination } from "@/lib/forward-address";
import { recordings } from "./lib/media/protected-recordings";
import { viewOf } from "./lib/essentials/content";
import { unitId } from "@/lib/unit";
import { zoneIdentityToken } from "./lib/zone-identity";
import { suppliedByOriginal } from "./lib/dsd-zone";
import { contentSecurityPolicyReportOnly } from "./lib/security-headers";
import { originalOrigin, originalPage, wantsOriginalPage } from "./lib/original-pages";

/**
 * Marks every request that passes through this front door. Pages this app does not own are fetched from the
 * original One DSD app (lib/dsd-zone.ts); the mark tells that app the request came through here, so it can send
 * people who open its old address directly to this site without breaking the pages it still supplies.
 */
export async function proxy(request: NextRequest) {
  const response = await route(request);
  // The site-wide security policy, report-only: it stops nothing (lib/security-headers.ts). Set here rather than in
  // next.config.ts because the media bucket it allows is configured on the running service, not at build time.
  response.headers.set("Content-Security-Policy-Report-Only", contentSecurityPolicyReportOnly());
  return response;
}

/** What a review copy (REVIEW_COPY=1, lib/db.ts) may still ask of the original application: Ask's voice and export. */
const REVIEW_COPY_MAY_SEND = /^\/api\/ask\/(read-aloud|voice|transcribe|export)(\/|$)/;

async function route(request: NextRequest): Promise<Response> {
  // A review copy saves nothing, so it does not pass a submission on to the original application either.
  if (process.env.REVIEW_COPY === "1" && request.method !== "GET" && request.method !== "HEAD"
    && suppliedByOriginal(request.nextUrl.pathname) && !REVIEW_COPY_MAY_SEND.test(request.nextUrl.pathname)) {
    return NextResponse.json({ error: "This is a review copy, so nothing is saved here." }, { status: 403, headers: { "cache-control": "no-store" } });
  }
  // One DSD's own address (PAC_FORWARD_ORIGIN): page visits on any other address move to the same page there.
  const forward = forwardDestination({
    method: request.method,
    host: request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    header: name => request.headers.get(name),
    hasCookie: name => request.cookies.has(name),
  });
  if (forward) return NextResponse.redirect(forward, 308);
  // Former program addresses under /one-dsd (leadership, planning, programs, scenarios and the retired plan and evidence
  // pages) open Begin with equity: One DSD since 2026-11-22, One DHS since 2026-12-21 (docs/ONE-CODEBASE-PLAN.md, step 5).
  const former = /^\/one-dsd\/([^/]+)/.exec(request.nextUrl.pathname)?.[1];
  if (former && !FORMER_PROGRAM_KEEPS.has(former)) return NextResponse.redirect(new URL("/start", publicBase(request)), 307);
  const headers = new Headers(request.headers);
  headers.set("x-one-dsd-front-door", "1");
  // The friendly .web.app address forwards only the __session cookie, so choices travel inside it.
  const kept = new URLSearchParams(request.cookies.get("__session")?.value ?? "");
  const restored = [...kept].filter(([name]) => !request.cookies.has(name)).map(([name, value]) => `${name}=${encodeURIComponent(value)}`);
  if (restored.length) headers.set("cookie", [headers.get("cookie"), ...restored].filter(Boolean).join("; "));
  // The hosted site rejects large fixed-length media responses. Keep the
  // same addresses while serving bounded seeks and streaming full downloads.
  // This applies on both applications and does not depend on any setting: a recording over the
  // limit is never passed through whole (smoke report 2026-12-20, bugs 1 and 2).
  if (request.method === "GET" || request.method === "HEAD") {
    const item = recordings.find(r => r.path === request.nextUrl.pathname);
    if (item) {
      const next = request.nextUrl.clone();
      next.pathname = "/recording-file/" + item.id;
      return NextResponse.rewrite(next, { request: { headers } });
    }
  }
  // Compact visitor pages have no hydration bundle. Leave query-based workflows
  // and owner tools untouched. ?full=1 always opens the long page. Each application
  // has its own addresses for these pages (lib/essentials/content.ts).
  const compact = process.env.PAC_ESSENTIALS !== "off" && (request.method === "GET" || request.method === "HEAD")
    && !request.nextUrl.search
    ? viewOf(request.nextUrl.pathname) : undefined;
  if (compact) {
    // The in-app router asks for a page's data when a link to it comes into view (a prefetch) and when it is
    // followed. A compact page has no such data. Answering with the page's HTML left each prefetch open, unread, for
    // as long as the page stayed open (measured 2026-12-21: /ask on One DSD never went quiet, waiting on /start,
    // /learn/leadership and /one-dsd/workplace). An empty reply ends the request at once; a followed link then
    // opens the compact page as a whole page, as it did before.
    if (!pageRequest(request.headers)) return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
    const next = request.nextUrl.clone();
    next.pathname = "/essentials/" + compact;
    return NextResponse.rewrite(next, { request: { headers } });
  }
  const welcomed = request.cookies.has("pac_welcomed") || Number(kept.get("welcomed") ?? 0) > Date.now() - 12 * 3600_000;
  // A person arriving at the bare address sees the welcome page first (owner, 2026-11-29). "Open" there remembers
  // the visit for this browser session, so Home then shows the landing page. Automated checks are not redirected.
  if (request.nextUrl.pathname === "/" && request.method === "GET") {
    if (request.nextUrl.searchParams.has("enter")) {
      const response = NextResponse.redirect(new URL("/", publicBase(request)), 303);
      response.cookies.set("pac_welcomed", "1", { path: "/", sameSite: "lax" });
      kept.set("welcomed", String(Date.now()));
      response.cookies.set("__session", kept.toString(), { path: "/", sameSite: "lax", maxAge: 31536000 });
      return response;
    }
    if (!welcomed && !request.nextUrl.searchParams.has("full") && request.headers.get("accept")?.includes("text/html")) {
      return NextResponse.redirect(new URL("/welcome", publicBase(request)), 307);
    }
  }
  // Never pass on a visitor's own Google sign-in to the private zone; replace it with this service's.
  if (process.env.ZONE_AUTH === "google" && process.env.DHS_DSD_ZONE_ORIGIN) {
    headers.delete("x-serverless-authorization");
    headers.set("x-serverless-authorization", `Bearer ${await zoneIdentityToken(process.env.DHS_DSD_ZONE_ORIGIN)}`);
  }
  // On a review copy, a page the original application supplies comes back in this copy's look (lib/original-pages.ts).
  if (process.env.REVIEW_COPY === "1" && wantsOriginalPage(request.method, request.nextUrl.pathname, request.headers)) {
    const origin = originalOrigin([request.nextUrl.host, headers.get("host"), headers.get("x-forwarded-host")]);
    const page = origin && await originalPage({ url: new URL(request.nextUrl.href), headers, signal: request.signal }, origin);
    if (page) return page;
  }
  // Read the division origin at runtime even if the build had no zone rewrites.
  if (request.method === "POST" && request.nextUrl.pathname === "/api/ask/read-aloud" && unitId() === "dsd") {
    const unavailable = () => NextResponse.json(
      { error: "Audio is unavailable. Your written answer is still here." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
    const origin = process.env.DHS_DSD_ZONE_ORIGIN;
    // A build-time zone may still supply the existing fallback when no runtime override is set.
    if (!origin) return NextResponse.next({ request: { headers } });
    if (!URL.canParse(origin)) return unavailable();
    const target = new URL(origin);
    if ((target.protocol !== "https:" && !(target.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname))) || target.username || target.password ||
        target.pathname !== "/" || target.search || target.hash ||
        [request.nextUrl.host, headers.get("host"), headers.get("x-forwarded-host")].includes(target.host)) return unavailable();
    target.pathname = "/api/ask/read-aloud";
    return NextResponse.rewrite(target, { request: { headers } });
  }
  return NextResponse.next({ request: { headers } });
}

/** Sections under /one-dsd that this application serves itself. */
const FORMER_PROGRAM_KEEPS = new Set(["workplace", "team", "amplify"]);

/** The address the visitor used. Behind Railway or Google the app itself only sees an internal one. */
function publicBase(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0] ?? request.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

/**
 * A browser asking for a page to show, rather than the in-app router asking for a page's data. Next.js takes its own
 * router headers ("rsc", "next-router-prefetch") off the request before this file sees it, so the browser's fetch
 * metadata ("sec-fetch-dest") and the router's "next-url" header tell the two apart. A client that sends no fetch
 * metadata (a monitoring check, an older browser opening a page) is treated as asking for the page.
 */
function pageRequest(headers: Headers): boolean {
  if (headers.has("rsc") || headers.has("next-router-prefetch") || headers.has("next-url")) return false;
  const destination = headers.get("sec-fetch-dest");
  return !destination || destination === "document";
}
