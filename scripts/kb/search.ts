/** Try the keyword half of Ask search from the command line: node scripts/kb/search.ts "question" ... */
import postgres from "postgres";
import { keywordQuery } from "../../lib/kb/text.ts";
const db = postgres(process.env.DATABASE_URL!, { prepare: false });
for (const q of process.argv.slice(2)) {
  const t = Date.now();
  const rows = await db`select s.score, s.keyword_rank, r.title, r.kind, parent.title as parent, left(p.content, 140) as c
    from search_passages(${keywordQuery(q)}, null, 5) s join passages p on p.id = s.passage_id join resources r on r.id = s.resource_id left join resources parent on parent.id = r.parent_id`;
  console.log(`\n# ${q}  (${Date.now() - t} ms)  query: ${keywordQuery(q)}`);
  for (const r of rows) console.log(`  ${r.kind} | ${r.parent ? r.parent + " › " : ""}${r.title} | ${r.c.replace(/\s+/g, " ")}`);
}
await db.end();
