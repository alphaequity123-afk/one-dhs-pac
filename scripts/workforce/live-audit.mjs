import postgres from 'postgres';
let input = ''; for await (const chunk of process.stdin) input += chunk;
const vars = JSON.parse(input); input = '';
const db = postgres({ host: vars.RAILWAY_TCP_PROXY_DOMAIN, port: Number(vars.RAILWAY_TCP_PROXY_PORT), database: vars.PGDATABASE, username: vars.PGUSER, password: vars.PGPASSWORD, max: 1, prepare: false, connect_timeout: 15, onnotice: () => {} });
try {
  await db.begin('read only', async tx => {
    console.log(JSON.stringify({ migrations: await tx`select name from app_migrations order by name`,
      resources: await tx`select status, count(*)::int as count from resources group by status`,
      ownerEdits: await tx`select count(distinct resource_id)::int as count from resource_events where action = 'edited'`,
      graph: await tx`select count(*)::int as edges from resource_links`,
      indexed: await tx`select count(*)::int as passages, count(embedding)::int as embedded from passages`,
      crossFamilySample: await tx`select distinct on (o.job_family_id) o.job_family_id as family, r.slug, o.written_for
        from resource_job_families o
        join resource_job_families mine on mine.resource_id = o.resource_id and mine.job_family_id = 'executive' and mine.depth = 'practice'
        join resources r on r.id = o.resource_id and r.status = 'published' and r.parent_id is null
        where o.job_family_id <> 'executive' and o.depth = 'deep'
        order by o.job_family_id, o.written_for desc, (r.priority = 'starting_point') desc, r.sequence nulls last, r.title`,
    }));
  });
} finally { await db.end(); }
