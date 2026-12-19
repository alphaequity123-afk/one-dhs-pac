import { NextResponse, type NextRequest } from "next/server";
import { forwardDestination } from "@/lib/forward-address";
import { recordings } from "./lib/media/protected-recordings";
import { paths, views } from "./lib/essentials/content";
import { viewOf } from "./lib/essentials/dhs/content";
import { unitId } from "@/lib/unit";
import { zoneIdentityToken } from "./lib/zone-identity";

/**
 * Marks every request that passes through this front door. Pages this app does not own are fetched from the
 * original One DSD app (lib/dsd-zone.ts); the mark tells that app the request came through here, so it can send
 * people who open its old address directly to this site without breaking the pages it still supplies.
 */
export async function proxy(request: NextRequest) {
  // Isolated review builds (COMBINED_REVIEW=1) only read: reading, Ask and local practice keep working.
  if (process.env.COMBINED_REVIEW === "1" && !["GET", "HEAD", "OPTIONS"].includes(request.method)
    && !["/api/document-review", "/api/ask", "/api/ask-attachment", "/api/ask/live-internal", "/api/ask/read-aloud", "/api/ask/speak", "/api/toolkit-voice", "/api/search"].includes(request.nextUrl.pathname)) {
    return new NextResponse("This review site supports reading, Ask and local practice.", { status: 405 });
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
  // One DSD: former program addresses under /one-dsd open Begin with equity (One DSD, 2026-11-22). One DHS still lets
  // the division program answer them (lib/dsd-zone.ts fallback), so this applies to One DSD only.
  const former = /^\/one-dsd\/([^/]+)/.exec(request.nextUrl.pathname)?.[1];
  if (former && !FORMER_PROGRAM_KEEPS.has(former) && unitId() === "dsd") return NextResponse.redirect(new URL("/start", publicBase(request)), 307);
  const headers = new Headers(request.headers);
  headers.set("x-one-dsd-front-door", "1");
  // The friendly .web.app address forwards only the __session cookie, so choices travel inside it.
  const kept = new URLSearchParams(request.cookies.get("__session")?.value ?? "");
  const restored = [...kept].filter(([name]) => !request.cookies.has(name)).map(([name, value]) => `${name}=${encodeURIComponent(value)}`);
  if (restored.length) headers.set("cookie", [headers.get("cookie"), ...restored].filter(Boolean).join("; "));
  // The hosted site rejects large fixed-length media responses. Keep the
  // same addresses while serving bounded seeks and streaming full downloads.
  if (request.method === "GET" || request.method === "HEAD") {
    const item = recordings.find(r => r.path === request.nextUrl.pathname);
    if (item && (item.id === "policy" || process.env.DHS_DSD_ZONE_ORIGIN)) {
      const next = request.nextUrl.clone();
      next.pathname = "/recording-file/" + item.id;
      return NextResponse.rewrite(next, { request: { headers } });
    }
  }
  // One canonical App Router screen per destination, including RSC and bookmarked searches.
  // The old compact renderer remains available to offline export scripts only.
  if (unitId() === "dsd" && ["GET","HEAD"].includes(request.method)) {
    const url = request.nextUrl;
    // The native course landing includes the guide and still links to every interactive lesson.
    // Leave all nested lesson addresses on their original learning player.
    if (url.pathname === "/courses/dc-s3-equity-vs-equality" && url.searchParams.get("view") !== "original") {
      const landing = new URL("/r/dc-s3-equity-vs-equality", publicBase(request));
      landing.search = url.search;
      return NextResponse.redirect(landing,307);
    }
    const oldHub = views.find(key => url.pathname === "/essentials/" + key);
    const oldSeries = url.pathname.match(/^\/essentials\/equity\/(intro|series|foundation|goal-[1-6])\.html$/)?.[1];
    if (oldHub || oldSeries) {
      const next = new URL("/", publicBase(request));
      next.search = url.search;
      if (oldHub) next.pathname = paths[oldHub];
      else if (oldSeries === "foundation") next.pathname = "/learn/equity-toolkit";
      else {
        next.pathname = "/learn/adsa-goals";
        if (oldSeries && oldSeries !== "series")
          next.hash = ["overview","disparities","engagement","retention","development","procurement","communication"][Number(oldSeries.slice(-1)) || 0];
      }
      return NextResponse.redirect(next,307);
    }
  }
  // One DHS: compact visitor pages have no hydration bundle. Leave query-based workflows,
  // owner tools, and the division app untouched. ?full=1 always opens the long page.
  const compact = process.env.PAC_ESSENTIALS !== "off" && unitId() === "dhs" && (request.method === "GET" || request.method === "HEAD")
    && !request.nextUrl.search && !request.headers.has("rsc")
    ? viewOf(request.nextUrl.pathname) : undefined;
  if (compact) {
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
    if (!welcomed && unitId() !== "dsd" && !request.nextUrl.searchParams.has("full") && request.headers.get("accept")?.includes("text/html")) {
      return NextResponse.redirect(new URL("/welcome", publicBase(request)), 307);
    }
  }
  // Never pass on a visitor's own Google sign-in to the private zone; replace it with this service's.
  if (process.env.ZONE_AUTH === "google" && process.env.DHS_DSD_ZONE_ORIGIN) {
    headers.delete("x-serverless-authorization");
    headers.set("x-serverless-authorization", `Bearer ${await zoneIdentityToken(process.env.DHS_DSD_ZONE_ORIGIN)}`);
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
