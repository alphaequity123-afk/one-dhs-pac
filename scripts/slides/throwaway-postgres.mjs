/**
 * A throwaway PostgreSQL 16 cluster for checks: made in a new temporary folder, listening on 127.0.0.1 at a free port,
 * and removed again by stop(). Nothing in it lasts. The checks of the course platform's migration and the Slide
 * builder's browser walk use it; the application never does.
 *
 * PostgreSQL will not run as root, so when this runs as root the cluster belongs to the "postgres" user.
 * Give PG_BIN when the PostgreSQL 16 programs are somewhere other than /usr/lib/postgresql/16/bin.
 */
import { execFileSync } from "node:child_process";
import { chownSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

const freePort = () => new Promise((resolve, reject) => {
  const server = createServer();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); });
});

export async function throwawayPostgres() {
  const bin = process.env.PG_BIN || "/usr/lib/postgresql/16/bin";
  if (!existsSync(join(bin, "initdb"))) throw new Error(`PostgreSQL 16 was not found in ${bin}. Give PG_BIN.`);
  const folder = mkdtempSync(join(tmpdir(), "slide-pg-"));
  const data = join(folder, "data");
  const root = process.getuid?.() === 0;
  let as = [];
  if (root) {
    const uid = Number(execFileSync("id", ["-u", "postgres"]).toString().trim());
    const gid = Number(execFileSync("id", ["-g", "postgres"]).toString().trim());
    chownSync(folder, uid, gid);
    as = ["runuser", "-u", "postgres", "--"];
  }
  const run = (program, args) => {
    const command = [...as, join(bin, program), ...args];
    return execFileSync(command[0], command.slice(1), { stdio: ["ignore", "pipe", "pipe"] }).toString();
  };
  const port = await freePort();
  run("initdb", ["-D", data, "-A", "trust", "-U", "postgres", "-E", "UTF8", "--no-sync", "--no-instructions"]);
  run("pg_ctl", ["-D", data, "-l", join(folder, "log"), "-w", "-o", `-p ${port} -k ${folder} -c listen_addresses=127.0.0.1 -c fsync=off -c full_page_writes=off`, "start"]);
  const version = run("postgres", ["--version"]).trim();
  let stopped = false;
  return {
    url: `postgres://postgres@127.0.0.1:${port}/postgres`,
    version,
    stop() {
      if (stopped) return;
      stopped = true;
      try { run("pg_ctl", ["-D", data, "-m", "immediate", "-w", "stop"]); } catch { /* already stopped */ }
      rmSync(folder, { recursive: true, force: true });
    },
  };
}
