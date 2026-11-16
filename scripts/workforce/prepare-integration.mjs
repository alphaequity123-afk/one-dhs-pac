import postgres from 'postgres';
import { spawn } from 'node:child_process';
let input = ''; for await (const chunk of process.stdin) input += chunk;
const vars = JSON.parse(input); input = '';
const database = 'pac_integration_20261116';
const options = { host: vars.RAILWAY_TCP_PROXY_DOMAIN, port: Number(vars.RAILWAY_TCP_PROXY_PORT), database: vars.PGDATABASE, username: vars.PGUSER, password: vars.PGPASSWORD, max: 1, prepare: false, connect_timeout: 15, onnotice: () => {} };
const admin = postgres(options);
try {
  if (!(await admin`select 1 from pg_database where datname = ${database}`).length) {
    await admin`create database ${admin(database)}`;
    console.log('Created isolated integration database.');
  }
} finally { await admin.end(); }
const url = new URL(`postgresql://${options.host}:${options.port}/${database}`);
url.username = options.username; url.password = options.password; url.searchParams.set('sslmode','disable');
const env = { ...process.env, DATABASE_URL: url.href, OPENAI_API_KEY: '' };
for (const args of [['scripts/db/migrate.ts'], ['scripts/kb/load.ts', '--no-embed'], ['scripts/kb/load-blocks.ts'], ['scripts/workforce/load.ts']]) {
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: ['ignore','inherit','inherit'], windowsHide: true });
    child.on('error', reject); child.on('exit', resolve);
  });
  if (code !== 0) throw new Error(`Integration preparation failed at ${args[0]}.`);
}
console.log('Isolated integration preparation passed; production was not changed.');
