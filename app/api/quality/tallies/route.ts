import { timingSafeEqual } from "node:crypto";
import { sql, databaseConfigured } from "@/lib/db";
import { currentUnit } from "@/lib/unit";
import { parseTallies } from "@/lib/quality/tallies";
import { ensurePageCountTables } from "@/lib/quality/page-count-tables";

/**
 * Anonymous page counts and usefulness answers, sent in batches by the front door that serves the pages.
 * Each batch holds page addresses and totals only. They are added to this calendar month's totals.
 */
function trusted(request: Request): boolean {
  const key = process.env.PAC_TALLY_KEY;
  if (key) {
    const sent = Buffer.from(request.headers.get("x-pac-tally-key") ?? ""), expected = Buffer.from(key);
    return sent.length === expected.length && timingSafeEqual(sent, expected);
  }
  const origin = request.headers.get("origin");
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  try { return Boolean(origin) && new URL(origin!).host === host; } catch { return false; }
}

export async function POST(request: Request) {
  if (!trusted(request)) return Response.json({ error: "Not accepted." }, { status: 403 });
  if (!databaseConfigured()) return Response.json({ error: "Counts are temporarily unavailable." }, { status: 503 });
  const text = await request.text().catch(() => "");
  if (text.length > 256 * 1024) return Response.json({ error: "Too large." }, { status: 413 });
  let body: unknown; try { body = JSON.parse(text); } catch { return Response.json({ error: "Invalid counts." }, { status: 400 }); }
  const tallies = parseTallies(body);
  if (!tallies) return Response.json({ error: "Invalid counts." }, { status: 400 });
  const unit = currentUnit().id, db = sql();
  try { await ensurePageCountTables(db); } catch { return Response.json({ error: "Counts are temporarily unavailable." }, { status: 503 }); }
  await db.begin(async (tx) => {
    for (const row of tallies.visits) await tx`insert into page_visits(month,unit,target,visits) values(date_trunc('month',current_date)::date,${unit},${row.target},${row.count})
      on conflict(month,unit,target) do update set visits=page_visits.visits+excluded.visits`;
    for (const row of tallies.pulse) await tx`insert into page_pulse(month,unit,target,answer,responses) values(date_trunc('month',current_date)::date,${unit},${row.target},${row.answer},${row.count})
      on conflict(month,unit,target,answer) do update set responses=page_pulse.responses+excluded.responses`;
  });
  return Response.json({ saved: true }, { headers: { "cache-control": "no-store" } });
}
