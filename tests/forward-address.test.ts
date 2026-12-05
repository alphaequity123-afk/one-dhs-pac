import { describe, expect, it } from "vitest";
import { forwardDestination, forwardOrigin, type ForwardRequest } from "../lib/forward-address";

const NEW = "https://dsd.peopleaccessculture.com";
const visit = (over: Partial<ForwardRequest> & { headers?: Record<string, string>; cookies?: string[] } = {}): ForwardRequest => {
  const headers: Record<string, string> = { "sec-fetch-dest": "document", "sec-fetch-mode": "navigate", ...(over.headers ?? {}) };
  return {
    method: over.method ?? "GET",
    host: over.host ?? "dsd-web-production-3080eb48.up.railway.app",
    pathname: over.pathname ?? "/courses/lgbtq-inclusion-in-disability-services",
    search: over.search ?? "",
    header: name => headers[name] ?? null,
    hasCookie: name => (over.cookies ?? []).includes(name),
  };
};

describe("forwarding to the One DSD address", () => {
  it("is off unless a canonical HTTPS origin is configured", () => {
    expect(forwardOrigin("")).toBe("");
    expect(forwardOrigin(undefined)).toBe("");
    expect(forwardOrigin("http://dsd.peopleaccessculture.com")).toBe("");
    expect(forwardOrigin("https://dsd.peopleaccessculture.com/learn")).toBe(NEW);
    expect(forwardDestination(visit(), "")).toBeUndefined();
  });

  it("sends a page visit to the same page and query on the new address", () => {
    expect(forwardDestination(visit({ search: "?a=1" }), NEW)).toBe(`${NEW}/courses/lgbtq-inclusion-in-disability-services?a=1`);
    expect(forwardDestination(visit({ pathname: "/" }), NEW)).toBe(`${NEW}/`);
  });

  it("answers visits already on the new address", () => {
    expect(forwardDestination(visit({ host: "dsd.peopleaccessculture.com" }), NEW)).toBeUndefined();
  });

  it("leaves files, APIs, assets, prefetches, server requests and form posts alone", () => {
    for (const pathname of ["/api/ask", "/_next/static/x.js", "/media/a.mp4", "/images/a.webp", "/documents/a.pdf"]) {
      expect(forwardDestination(visit({ pathname }), NEW)).toBeUndefined();
    }
    expect(forwardDestination(visit({ headers: { "sec-purpose": "prefetch" } }), NEW)).toBeUndefined();
    expect(forwardDestination(visit({ headers: { "sec-fetch-dest": "empty" } }), NEW)).toBeUndefined();
    expect(forwardDestination({ ...visit(), header: () => null }, NEW)).toBeUndefined();
    expect(forwardDestination(visit({ method: "POST" }), NEW)).toBeUndefined();
  });

  it("keeps the signed-in owner here", () => {
    expect(forwardDestination(visit({ cookies: ["pac_owner"] }), NEW)).toBeUndefined();
  });
});
