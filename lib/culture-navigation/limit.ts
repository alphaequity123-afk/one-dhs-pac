import { createHmac, randomBytes } from "node:crypto";

/**
 * Spending safeguards for on-demand situations. Each request can make up to four model calls, so the limits are
 * tighter than Ask's: a few requests per visitor, two at a time, and a daily ceiling for this server.
 * Buckets are keyed by a salted hash and kept in memory only: no address is retained or written anywhere.
 */
const salt = randomBytes(32);
const visitors = new Map<string, number[]>();
let active = 0;
let day = "", today = 0;

export const generationEnabled = () => (process.env.CULTURE_NAVIGATOR_GENERATE ?? "on").toLowerCase() !== "off";
const perVisitor = () => Math.max(1, Number(process.env.CULTURE_NAVIGATOR_VISITOR_LIMIT ?? 6) || 6);
const perDay = () => Math.max(0, Number(process.env.CULTURE_NAVIGATOR_DAILY_LIMIT ?? 300) || 0);

export type Admission = { ok: true; release: () => void } | { ok: false; reason: "visitor" | "busy" | "daily" };

export function admit(address: string, now = Date.now()): Admission {
  const date = new Date(now).toISOString().slice(0, 10);
  if (date !== day) { day = date; today = 0; }
  if (today >= perDay()) return { ok: false, reason: "daily" };
  const key = createHmac("sha256", salt).update(address).digest("hex");
  const recent = (visitors.get(key) ?? []).filter(at => now - at < 10 * 60_000);
  if (recent.length >= perVisitor()) return { ok: false, reason: "visitor" };
  if (active >= 2) return { ok: false, reason: "busy" };
  recent.push(now); visitors.set(key, recent);
  if (visitors.size > 5000) visitors.clear();
  active++; today++;
  let released = false;
  return { ok: true, release: () => { if (!released) { released = true; active--; } } };
}

/** For tests. */
export function resetAdmissions() { visitors.clear(); active = 0; day = ""; today = 0; }
