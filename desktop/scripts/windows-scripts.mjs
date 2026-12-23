// Makes Slide Builder's Windows files from Course Builder's (scripts/windows-made.ts says what changes, and why):
//   desktop/windows/install-slide-builder.ps1          from install-course-builder.ps1
//   desktop/windows/uninstall-slide-builder.ps1        from uninstall-course-builder.ps1
//   desktop/tests/unit/slides-windows-scripts.test.ts  from windows-scripts.test.ts
// The made files are kept in the repository. Run this after any change to one of the three they are made from.
// Usage: node desktop/scripts/windows-scripts.mjs          writes them
//        node desktop/scripts/windows-scripts.mjs --check  writes nothing; ends with 1 when one is not what the source makes now
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { desktop } from "./programs.ts";
import { made } from "./windows-made.ts";

const check = process.argv.includes("--check");
let stale = 0;
for (const [name, text] of Object.entries(made())) {
  const at = join(desktop, name), same = existsSync(at) && readFileSync(at, "utf8") === text;
  if (same) console.log(`As it should be: desktop/${name}`);
  else if (check) { stale++; console.error(`Not what its source makes now: desktop/${name}`); }
  else { writeFileSync(at, text); console.log(`Made: desktop/${name}`); }
}
if (stale) { console.error("Run node desktop/scripts/windows-scripts.mjs to make them again."); process.exit(1); }
