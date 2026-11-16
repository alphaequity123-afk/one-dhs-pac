/** Send an isolated integration import through Railway's encrypted SSH channel. No credentials are exported. */
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { spawn } from 'node:child_process';
const files = {};
for (const dir of ['scripts/db', 'scripts/kb', 'scripts/workforce', 'lib/kb', 'lib/workforce', 'data/blocks', 'supabase/migrations']) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) if (entry.isFile() && /\.(ts|json|sql)$/.test(entry.name)) {
    const name = `${dir}/${entry.name}`; files[name] = readFileSync(name, 'utf8');
  }
}
for (const name of ['package.json', 'data/kb/resources.jsonl', 'data/workforce/tags.json', 'data/workforce/areas.json']) files[name] = readFileSync(name, 'utf8');
const payload = gzipSync(JSON.stringify(files)).toString('base64');
const steps = process.argv.includes('--mappings-only')
  ? [['scripts/db/migrate.ts'], ['scripts/workforce/load.ts'], ['scripts/workforce/integration-audit.ts']]
  : [['scripts/db/migrate.ts'], ['scripts/kb/load.ts', '--no-embed'], ['scripts/kb/load-blocks.ts'], ['scripts/workforce/load.ts'], ['scripts/workforce/integration-audit.ts']];
const remote = `
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), cp = require('node:child_process');
(async () => {
  let input = ''; for await (const chunk of process.stdin) input += chunk;
  const files = JSON.parse(zlib.gunzipSync(Buffer.from(input.trim(), 'base64')));
  const root = '/tmp/one-dhs-integration-20261116';
  fs.mkdirSync(root, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    const destination = path.resolve(root, name);
    if (!destination.startsWith(root + '/')) throw new Error('Invalid integration package path.');
    fs.mkdirSync(path.dirname(destination), { recursive: true }); fs.writeFileSync(destination, content);
  }
  if (!fs.existsSync(root + '/node_modules')) fs.symlinkSync('/app/node_modules', root + '/node_modules', 'dir');
  const url = new URL(process.env.DATABASE_URL); url.pathname = '/pac_integration_20261116';
  const db = require('postgres')(url.href, { max: 1, prepare: false });
  const [identity] = await db.unsafe('select current_database() as name');
  await db.end();
  if (identity.name !== 'pac_integration_20261116') throw new Error('Unexpected integration database.');
  const env = { ...process.env, DATABASE_URL: url.href, OPENAI_API_KEY: '' };
  console.log('Applying complete import and graph mappings to the isolated database.');
  for (const args of ${JSON.stringify(steps)}) {
    const result = cp.spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
    if (result.status !== 0) throw new Error('Integration step failed: ' + args[0]);
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });`;
const command = `eval(Buffer.from('${Buffer.from(remote).toString('base64')}','base64').toString())`;
const child = spawn(process.argv[2] || 'railway', ['ssh', '-p', '08cc23b9-032e-4137-aac9-c9c6cc6b23f6', '-e', 'production', '-s', 'web', '--', 'node', '-e', command], { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true });
child.stdin.end(payload);
child.on('error', error => { console.error(error.message); process.exitCode = 1; });
child.on('exit', code => { process.exitCode = code ?? 1; });

