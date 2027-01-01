// Mirror the final /app in a separate directory so it can be tested without Docker.
// Run from a clean checkout after kb:build and the production build.
import {
  cpSync,
  existsSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  statSync,
  readdirSync,
} from "node:fs";
import { join, relative, resolve } from "node:path";

import { verifyMedia } from "./preserve.mjs";

const target = "output/runtime";
const standalone = ".next/standalone";
for (const file of [
  "data/kb/resources.jsonl",
  "public/audio/dhs-equity-policy-and-toolkit.mp3",
  standalone + "/server.js",
  standalone + "/.next/static",
  "supabase/migrations",
]) {
  if (!existsSync(file)) throw new Error("Build prerequisite missing: " + file);
}
rmSync(target, { recursive: true, force: true });
mkdirSync(join(target, standalone), { recursive: true });
function stage(source, name = source) {
  cpSync(source, join(target, name), {
    recursive: true,
    // Windows dev machines can read the standalone junctions without creating privileged symlinks.
    dereference: process.platform === "win32",
    verbatimSymlinks: process.platform !== "win32",
    filter: (p) => {
      // Omit the intermediate editorial snapshot. The final import and canonical sources ship intact.
      const local = relative(source, p).replaceAll("\\", "/");
      return (
        local !== "kb/resources.before-workplace-review.jsonl" &&
        !local.split("/").some((segment) => segment.startsWith(".env"))
      );
    },
  });
}
for (const path of [
  "package.json",
  "shared-content.json",
  "live-relay.cjs",
  "data",
  "lib",
  "scripts",
  "supabase",
])
  stage(path);
// These imports are executed by the pre-deploy scripts and the live relay, outside Next tracing.
for (const pkg of ["ws", "postgres", "zod"]) stage("node_modules/" + pkg);
for (const path of [".next", "server.js", "node_modules", "package.json"])
  stage(join(standalone, path));
stage("public", join(standalone, "public"));
if (process.platform === "win32") {
  symlinkSync(resolve(target, "data"), join(target, standalone, "data"), "junction");
  symlinkSync(resolve(target, standalone, "public"), join(target, "public"), "junction");
} else {
  symlinkSync("../../data", join(target, standalone, "data"), "dir");
  symlinkSync(".next/standalone/public", join(target, "public"), "dir");
}

verifyMedia(target);

function sizeOf(dir) {
  return readdirSync(dir, { withFileTypes: true }).reduce((sum, ent) => {
    if (ent.isSymbolicLink()) return sum;
    const path = join(dir, ent.name);
    return sum + (ent.isDirectory() ? sizeOf(path) : statSync(path).size);
  }, 0);
}
console.log(
  "Runtime file bytes (excluding links and base image):",
  sizeOf(target),
);
