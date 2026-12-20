/**
 * The address people use to reach the site, for links printed inside a downloaded file.
 * Behind the host's proxy the server sees its own internal address (0.0.0.0:8080), so the
 * forwarded host is preferred and an internal or malformed host is never printed.
 */
export function publicOrigin(request: { headers: Headers; nextUrl: { origin: string } }): string {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  const proto = (request.headers.get("x-forwarded-proto") ?? "https").split(",")[0].trim();
  return /^[a-z0-9.-]+(:\d+)?$/i.test(host) && !host.startsWith("0.0.0.0") ? `${proto === "http" ? "http" : "https"}://${host}` : request.nextUrl.origin;
}
