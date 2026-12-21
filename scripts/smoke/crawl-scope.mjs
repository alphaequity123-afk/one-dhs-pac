/**
 * What the site crawls cover, shared by the health crawl (scripts/smoke/crawl.mjs) and the nightly live health
 * check (scripts/live-health/check.ts), so both walk the same parts of the site and sample the same long families.
 */

/** Long families of similar pages are sampled so the crawl finishes; every family still gets checked. */
export const FAMILY_CAP = [[/^\/r\//, 60], [/^\/learn\/leadership\/styles\//, 20], [/^\/minnesota-communities\/[^/]+$/, 45], [/^\/courses\//, 30], [/^\/learning\//, 20], [/^\/library\?/, 10], [/^\/learn\?/, 12], [/^\/calendar#/, 0], [/^\/practice\/disability\//, 20], [/^\/learn\/leadership\/courses\//, 15], [/^\/areas\//, 25], [/^\/community-outreach\//, 30]];

/** Addresses a crawl never opens: programming interfaces, build files, owner tools and sign-in. */
export const SKIP = [/^\/api\//, /^\/_next\//, /^\/manage/, /^\/consultant/, /^\/owner/, /\/sign-?in/, /^\/login/, /^\/logout/];

/** Where a crawl starts: the home page, the site map and the main hubs. */
export const START_PATHS = ["/", "/site-map", "/learn", "/library", "/learn/leadership", "/work", "/ask", "/calendar", "/user-guide", "/audio-library", "/areas", "/start", "/minnesota-communities", "/practice/disability", "/learn?browse=all", "/library?q=access", "/learn?view=task", "/learn?view=role", "/learn?view=topic"];
