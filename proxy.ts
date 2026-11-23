import { NextResponse, type NextRequest } from "next/server";

/**
 * Marks every request that passes through this front door. Pages this app does not own are fetched from the
 * original One DSD app (lib/dsd-zone.ts); the mark tells that app the request came through here, so it can send
 * people who open its old address directly to this site without breaking the pages it still supplies.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-one-dsd-front-door", "1");
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
