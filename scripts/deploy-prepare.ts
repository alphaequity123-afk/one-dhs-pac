/**
 * Serialize shared database preparation across both applications and overlapping releases.
 *   npm run deploy:prepare              the usual release; stops at the cost gate when a passage lacks a vector
 *   npm run deploy:prepare -- --index   a release the owner has authorized to index: makes the missing vectors
 *                                       (a paid call), then runs the same check (lib/deploy/prepare-steps.ts)
 */
import postgres from "postgres";
import { spawn } from "node:child_process";
import { prepareSteps } from "../lib/deploy/prepare-steps.ts";
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");
const db = postgres(url, { max: 1, prepare: false, idle_timeout: 0, max_lifetime: null, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require" });
const connection = await db.reserve();
let locked = false;
try {
 console.log("Waiting for shared knowledge-base preparation lock.");
 await connection`select pg_advisory_lock(hashtext('pac-deploy-prepare'))`;
 locked = true;
 for (const args of prepareSteps(process.argv.slice(2))) {
  await new Promise<void>((resolve,reject) => {
   const child=spawn("npm",args,{stdio:"inherit",shell:process.platform==="win32"});
   child.once("error",reject);
   child.once("exit",code=>code===0?resolve():reject(new Error(`Preparation step ${args.slice(1).join(" ")} failed (${code}).`)));
  });
 }
} finally {
 if (locked) await connection`select pg_advisory_unlock(hashtext('pac-deploy-prepare'))`;
 connection.release();
 await db.end();
}
