// Run against the staged tree, never against a network service. The inventory is
// pinned to the pre-Essentials release, independent of the files in this build.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { publicFile } from "../units/public.mjs";
import inventory from "./original-media.json" with { type: "json" };

/** `unit` is given for a built application: the files it does not serve (scripts/units/public.mjs) must be absent there. */
export function verifyMedia(root, unit) {
  let verified = 0;
  for (const [file, digest] of Object.entries(inventory.files)) {
    const path = join(root, file);
    if (unit && file.startsWith("public/") && !publicFile(file.slice("public/".length), unit)) {
      assert(!existsSync(path), `This application should not serve ${file}`);
      continue;
    }
    assert(statSync(path).isFile(), `Missing original file ${file}`);
    assert.equal(
      createHash("sha256").update(readFileSync(path)).digest("hex"),
      digest,
      `Original file changed: ${file}. Check the intended release before updating the inventory.`,
    );
    verified++;
  }
  console.log(
    `Verified ${verified} original assets, recordings, companion files and media references against ${inventory.base}.`,
  );
}
