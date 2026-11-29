import { NextResponse, type NextRequest } from "next/server";
import { zoneIdentityToken } from "./lib/zone-identity";

/**
 * Marks every request that passes through this front door. Pages this app does not own are fetched from the
 * original One DSD app (lib/dsd-zone.ts); the mark tells that app the request came through here, so it can send
 * people who open its old address directly to this site without breaking the pages it still supplies.
 */
export async function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-one-dsd-front-door", "1");
  // A person arriving at the bare address sees the welcome page first (owner, 2026-11-29). "Open" there remembers
  // the visit for this browser session, so Home then shows the landing page. Automated checks are not redirected.
  if (request.nextUrl.pathname === "/" && request.method === "GET") {
    if (request.nextUrl.searchParams.has("enter")) {
      const response = NextResponse.redirect(new URL("/", publicBase(request)), 303);
      response.cookies.set("pac_welcomed", "1", { path: "/", sameSite: "lax" });
      return response;
    }
    if (!request.cookies.has("pac_welcomed") && request.headers.get("accept")?.includes("text/html")) {
      return NextResponse.redirect(new URL("/welcome", publicBase(request)), 307);
    }
  }
  // Never pass on a visitor's own Google sign-in to the private zone; replace it with this service's.
  if (process.env.ZONE_AUTH === "google" && process.env.DHS_DSD_ZONE_ORIGIN) {
    headers.delete("x-serverless-authorization");
    headers.set("x-serverless-authorization", `Bearer ${await zoneIdentityToken(process.env.DHS_DSD_ZONE_ORIGIN)}`);
  }
  return NextResponse.next({ request: { headers } });
}

/** The address the visitor used. Behind Railway or Google the app itself only sees an internal one. */
function publicBase(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0] ?? request.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
