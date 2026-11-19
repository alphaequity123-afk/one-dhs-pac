// Read-only survey of published readings: counts by length and kind, plus one long sample.
import postgres from "postgres";
const db = postgres((process.env.DATABASE_PUBLIC_URL || process.env.DATABASE_URL)!, { max: 1, ssl: false });
const rows = await db`select slug, kind, title, length(body) as chars, array_length(regexp_split_to_array(trim(body), '\s+'), 1) as words from resources where status = 'published'`;
const by = (min: number, max: number) => rows.filter(r => r.words >= min && r.words < max).length;
console.log("published", rows.length, "| words <300", by(0, 300), "| 300-700", by(300, 700), "| 700-1500", by(700, 1500), "| 1500-3000", by(1500, 3000), "| 3000+", by(3000, 1e9));
const kinds: Record<string, number> = {}; for (const r of rows.filter(r => r.words >= 700)) kinds[r.kind] = (kinds[r.kind] ?? 0) + 1; console.log("700+ words by kind", kinds);
const [s] = await db`select slug, body from resources where status='published' and length(body) between 9000 and 14000 order by slug limit 1 offset 7`;
console.log("SAMPLE", s.slug); console.log(String(s.body).slice(0, 2500));
await db.end();
