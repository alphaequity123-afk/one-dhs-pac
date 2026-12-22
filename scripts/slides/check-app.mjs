/**
 * The application as the Slide builder's browser checks need it: a throwaway PostgreSQL 16 database with the
 * migrations applied (scripts/slides/throwaway-postgres.mjs), a stand-in media bucket in memory, and `next dev` for a
 * unit on a free port. Each start returns a stop; stopping puts next-env.d.ts back and removes a .next folder the run
 * made. Used by scripts/slides/check-builder.mjs, scripts/slides/check-publishing.mjs and scripts/slides/check-walk.mjs.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { throwawayPostgres } from "./throwaway-postgres.mjs";

export const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** A database with the migrations applied. */
export async function database() {
  const made = await throwawayPostgres();
  const migrated = spawnSync(process.execPath, ["scripts/db/migrate.ts"], { cwd: root, env: { ...process.env, DATABASE_URL: made.url }, encoding: "utf8" });
  if (migrated.status !== 0) { await made.stop(); throw new Error(`The migrations did not apply:\n${migrated.stderr}`); }
  return made;
}

/** A stand-in for the media bucket: PUT, HEAD and GET by path, kept in memory. Signatures are not checked. */
export async function standInBucket() {
  const stored = new Map();
  const server = createServer((request, response) => {
    const key = decodeURIComponent(new URL(request.url, "http://x").pathname);
    if (request.method === "PUT") {
      const parts = [];
      request.on("data", part => parts.push(part));
      request.on("end", () => { stored.set(key, { body: Buffer.concat(parts), type: request.headers["content-type"] ?? "application/octet-stream" }); response.writeHead(200).end(); });
      return;
    }
    const entry = stored.get(key);
    if (!entry) return response.writeHead(404).end();
    response.writeHead(200, { "Content-Type": entry.type, "Content-Length": entry.body.length });
    response.end(request.method === "HEAD" ? undefined : entry.body);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, stored, stop: () => new Promise(resolve => server.close(resolve)) };
}

export async function freePort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function waitFor(url, seconds = 240) {
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    try { const response = await fetch(url, { redirect: "manual" }); if (response.status < 500) return; } catch { /* not yet */ }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(`${url} did not answer within ${seconds} seconds.`);
}

/** `next dev` for a unit ("dsd" or "dhs"), with the owner password, the database and the bucket. */
export async function startApp({ unit, password, databaseUrl, bucketUrl }) {
  spawnSync(process.execPath, ["scripts/browser/build.mjs"], { cwd: root, stdio: "ignore" });
  const port = await freePort();
  const madeNext = !existsSync(join(root, ".next"));
  // next dev rewrites next-env.d.ts to point at its own types; put the committed text back afterwards.
  const envTypes = join(root, "next-env.d.ts");
  const envText = readFileSync(envTypes, "utf8");
  const app = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "dev", "--port", String(port), "--hostname", "127.0.0.1"], {
    cwd: root, stdio: ["ignore", "pipe", "pipe"], detached: true,
    env: {
      ...process.env, PAC_UNIT: unit, NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1",
      OWNER_PASSWORD: password, SESSION_SECRET: "slide-builder-checks-session-secret-0123456789",
      DATABASE_URL: databaseUrl,
      ...(bucketUrl ? { MEDIA_BUCKET_ENDPOINT: bucketUrl, MEDIA_BUCKET_NAME: "media", MEDIA_BUCKET_ACCESS_KEY_ID: "check", MEDIA_BUCKET_SECRET_ACCESS_KEY: "check-secret", MEDIA_BUCKET_URL_STYLE: "path" } : {}),
    },
  });
  let output = "";
  app.stdout.on("data", part => { output += part; });
  app.stderr.on("data", part => { output += part; });
  const stop = async () => {
    try { process.kill(-app.pid, "SIGTERM"); } catch { /* gone */ }
    await new Promise(resolve => setTimeout(resolve, 1500));
    try { process.kill(-app.pid, "SIGKILL"); } catch { /* gone */ }
    if (readFileSync(envTypes, "utf8") !== envText) writeFileSync(envTypes, envText);
    if (madeNext) rmSync(join(root, ".next"), { recursive: true, force: true });
  };
  const base = `http://127.0.0.1:${port}`;
  try { await waitFor(`${base}/manage/login`); } catch (error) { console.error(output.slice(-4000)); await stop(); throw error; }
  return { base, stop, output: () => output };
}
