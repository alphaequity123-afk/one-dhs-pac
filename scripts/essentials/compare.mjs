// Compare regular files copied into /app by the original and compact Dockerfiles.
// Arguments: a built, clean worktree at the base commit and an optional staged directory.
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const [before, after = "output/runtime"] = process.argv.slice(2);
assert(before, "Provide the original production build directory");
// Traverse directories explicitly. Following directory links would count media and data twice.
function files(dir, base = "") {
  return readdirSync(join(dir, base), { withFileTypes: true }).flatMap((e) => {
    if (e.name === ".git" || e.isSymbolicLink()) return [];
    const name = join(base, e.name);
    return e.isDirectory() ? files(dir, name) : [name];
  });
}
const bytes = (dir) =>
  files(dir).reduce((sum, path) => sum + statSync(join(dir, path)).size, 0);
const digest = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");
const originalBytes = bytes(before);
const compactBytes = bytes(after);
const assets = files(join(before, "public"));
for (const asset of assets) {
  assert.equal(
    digest(join(before, "public", asset)),
    digest(join(after, "public", asset)),
    asset,
  );
}
const catalog = "data/kb/resources.jsonl";
const sha256 = digest(join(before, catalog));
assert.equal(digest(join(after, catalog)), sha256);
console.log(
  JSON.stringify(
    {
      originalBytes,
      compactBytes,
      percent: (100 * compactBytes) / originalBytes,
      originalPublicFilesMatched: assets.length,
      catalogSha256: sha256,
    },
    null,
    2,
  ),
);
assert(
  compactBytes <= 0.4 * originalBytes,
  "Runtime exceeds 40% of the original application tree",
);
