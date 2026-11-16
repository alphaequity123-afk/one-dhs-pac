/** Run through Railway SSH on the web service. Writes only the named integration database. */
import { createRequire } from 'node:module';
const postgres = createRequire(`${process.cwd()}/package.json`)('postgres');
const database = 'pac_integration_20261116';
const sourceUrl = new URL(process.env.DATABASE_URL);
if (sourceUrl.pathname === `/${database}`) throw new Error('Source must be the production snapshot.');
const targetUrl = new URL(sourceUrl); targetUrl.pathname = `/${database}`;
const options = { max: 1, prepare: false, onnotice: () => {} };
const source = postgres(sourceUrl.href, options), target = postgres(targetUrl.href, options);
try {
  const [identity] = await target`select current_database() as name`;
  if (identity.name !== database) throw new Error('Refusing to clear a non-integration database.');
  await target`truncate resources cascade`;
  await source.begin('isolation level repeatable read read only', async snapshot => {
    for (const table of ['outcome_areas', 'collections', 'topics', 'competencies', 'job_families', 'blocks', 'resources', 'resource_links']) {
      const rows = table === 'resources'
        ? await snapshot`with recursive tree as (select id, 0 as depth from resources where parent_id is null union all select r.id, t.depth+1 from resources r join tree t on r.parent_id=t.id) select r.* from resources r join tree t on t.id=r.id order by t.depth, r.id`
        : await snapshot`select * from ${snapshot(table)}`;
      const columns = Object.keys(rows[0] ?? {});
      for (let i=0; i<rows.length; i+=100) await target`insert into ${target(table)} (${target(columns)}) select ${target(columns)} from jsonb_populate_recordset(null::${target(table)}, ${target.json(rows.slice(i,i+100))}) on conflict do nothing`;
      console.log(`${table}: ${rows.length} copied.`);
    }
    const columns = (await snapshot`select column_name from information_schema.columns where table_schema='public' and table_name='passages' and is_generated='NEVER' and column_name <> 'embedding' order by ordinal_position`).map(r=>r.column_name);
    let count=0;
    for await (const rows of snapshot`select ${snapshot(columns)} from passages order by id`.cursor(250)) {
      await target`insert into passages (${target(columns)}) select ${target(columns)} from jsonb_populate_recordset(null::passages, ${target.json(rows)}) on conflict do nothing`;
      count+=rows.length;
    }
    await target`select setval(pg_get_serial_sequence('passages', 'id'), coalesce((select max(id) from passages), 1), exists(select 1 from passages))`;
    console.log(`passages: ${count} copied; embeddings omitted from this isolated test.`);
  });
  console.log('Snapshot complete. Production unchanged.');
} finally { await source.end(); await target.end(); }
