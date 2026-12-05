/** npm run kb:audit -- --output path : no writes to the database and no AI calls. */
import postgres from 'postgres';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { KNOWLEDGE_HEALTH_SQL, RESOURCE_INDEX_SQL, KNOWLEDGE_GRAPH_SQL } from '../../lib/kb/health.ts';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set.');
const args = process.argv.slice(2);
const outputAt = args.indexOf('--output');
if (outputAt >= 0 && (!args[outputAt + 1] || args[outputAt + 1].startsWith('--'))) throw new Error('--output needs a directory.');
const output = resolve(outputAt < 0 ? 'reports/knowledge' : args[outputAt + 1]);
const url = process.env.DATABASE_URL;
const db = postgres(url, { max: 1, prepare: false,
  ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : 'require',
  connection: { default_transaction_read_only: true, statement_timeout: 60000 } });
try {
  const snapshot = await db.begin('isolation level repeatable read read only', async tx => {
    const issues = await tx.unsafe(KNOWLEDGE_HEALTH_SQL);
    const resources = await tx.unsafe(RESOURCE_INDEX_SQL);
    const edges = await tx.unsafe(KNOWLEDGE_GRAPH_SQL);
    return { issues, resources, edges };
  });
  const summary = { checked_at: new Date().toISOString(), read_only: true,
    resources: snapshot.resources.length, edges: snapshot.edges.length,
    affected_resources: new Set(snapshot.issues.map(r => r.slug)).size,
    issue_count: snapshot.issues.length, issues: snapshot.issues };
  await mkdir(output, { recursive: true });
  await writeFile(join(output, 'health.json'), JSON.stringify(summary, null, 2));
  await writeFile(join(output, 'resource-index.json'), JSON.stringify(snapshot.resources, null, 2));
  await writeFile(join(output, 'knowledge-graph.json'), JSON.stringify({
    nodes: snapshot.resources.map(r => ({ id: r.slug, title: r.title, kind: r.kind, topic: r.topic_id })),
    edges: snapshot.edges,
  }, null, 2));
  console.log(JSON.stringify({ ...summary, issues: undefined, output }));
  if (snapshot.issues.length) process.exitCode = 1;
} finally { await db.end(); }
