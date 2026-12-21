// Run against the staged tree, never against a network service. The inventory is
// pinned to the pre-Essentials release, independent of the files in this build.
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import inventory from "./original-media.json" with { type: "json" };

export function verifyMedia(root) {
  for (const [file, digest] of Object.entries(inventory.files)) {
    const path = join(root, file);
    assert(statSync(path).isFile(), `Missing original file ${file}`);
    assert.equal(
      createHash("sha256").update(readFileSync(path)).digest("hex"),
      digest,
      `Original file changed: ${file}. Check the intended release before updating the inventory.`,
    );
  }
  console.log(
    `Verified ${Object.keys(inventory.files).length} original assets, recordings, companion files and media references against ${inventory.base}.`,
  );
}
