// The scripts that run in readers' browsers are written in TypeScript under browser/<area>/ and served as plain
// JavaScript from public/<area>/, at the addresses the pages have always used (browser/essentials/app.ts becomes
// /essentials/app.js). Compiling only removes the types: each type is replaced by spaces, so every line and column of
// the served script matches its source and nothing else about the script changes (no bundling, no rewriting, no
// change between a classic script and a module).
//
// Runs before `next build` and `next dev` (npm prebuild and predev) and before the tests (vitest.config.ts), so the
// served files always come from the sources. The compiled files are listed in .gitignore and are never edited by hand.
// A script that One DHS serves in its own version is written under browser/dhs/<area>/ and compiled into
// public-dhs/<area>/, which takes the place of the shared file when One DHS is built (scripts/units/public.mjs).
// The type check is separate: `npm run typecheck` and tests/browser-typescript.test.ts check each area against its
// own browser/<area>/tsconfig.json.
//
// Usage: node scripts/browser/build.mjs              compile every area
//        node scripts/browser/build.mjs --check      stop if a served file is missing or differs from its source
//        node scripts/browser/build.mjs --typecheck  type-check every area
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import blankSpace from "ts-blank-space";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);

/** Every TypeScript source under browser/ (not its .d.ts declarations) and the public file it is served as. */
export function browserSources(base = root) {
  const sources = [];
  for (const area of browserAreas(base)) {
    for (const name of readdirSync(join(base, "browser", area)).sort()) {
      if (!name.endsWith(".ts") || name.endsWith(".d.ts")) continue;
      sources.push({
        source: join(base, "browser", area, name),
        output: join(base, ...publicFolder(area), name.replace(/\.ts$/, ".js")),
      });
    }
  }
  return sources;
}

/** Where an area's scripts are served from: public/<area>, or public-dhs/<area> for One DHS's own version. */
function publicFolder(area) {
  return area.startsWith("dhs/") ? ["public-dhs", area.slice("dhs/".length)] : ["public", area];
}

/** The folders under browser/ (and browser/dhs/): one per public folder, each with its own tsconfig.json. */
export function browserAreas(base = root) {
  const dir = join(base, "browser");
  const areas = readdirSync(dir).sort();
  if (existsSync(join(dir, "dhs"))) areas.push(...readdirSync(join(dir, "dhs")).sort().map(area => `dhs/${area}`));
  return areas.filter(area => statSync(join(dir, area)).isDirectory() && existsSync(join(dir, area, "tsconfig.json")));
}

/** The served script for one source: the same text with its types blanked out. */
export function compileSource(text, file) {
  const problems = [];
  const output = blankSpace(text, node => problems.push(node));
  if (problems.length) {
    throw new Error(`${file} uses TypeScript that cannot be removed by blanking (enum, namespace, parameter property or similar). Use plain types only.`);
  }
  return output;
}

export function compileBrowser({ check = false, base = root } = {}) {
  const stale = [];
  const sources = browserSources(base);
  for (const { source, output } of sources) {
    const compiled = compileSource(readFileSync(source, "utf8"), relative(base, source));
    const current = existsSync(output) ? readFileSync(output, "utf8") : null;
    if (current === compiled) continue;
    if (check) stale.push(relative(base, output));
    else {
      mkdirSync(dirname(output), { recursive: true });
      writeFileSync(output, compiled);
    }
  }
  if (stale.length) throw new Error(`Out of date with browser/: ${stale.join(", ")}. Run node scripts/browser/build.mjs.`);
  return sources.length;
}

/**
 * TypeScript's DOM libraries (lib.dom.d.ts and lib.dom.iterable.d.ts), less two legacy window properties. The
 * community stories scripts declare their own global external() and status(), and the toolkit player its own
 * external(). In a page, a classic script's global declaration simply takes the place of the browser's
 * window.external and window.status for the page's scripts; TypeScript's DOM library cannot express that and reports
 * the names as declared twice. The page areas' tsconfig.json files load these copies, written to
 * node_modules/.cache/browser-ts/, in place of the built-in "DOM" libraries. Nothing else in the libraries changes.
 */
export function prepareDomLibrary(base = root) {
  const dom = readFileSync(require.resolve("typescript/lib/lib.dom.d.ts"), "utf8");
  let text = dom;
  for (const name of ["external", "status"]) {
    const line = new RegExp(`^declare var ${name}: [^;\\n]+;$`, "m");
    if (!line.test(text)) throw new Error(`TypeScript's DOM library no longer declares window.${name} as expected; review scripts/browser/build.mjs.`);
    text = text.replace(line, `// window.${name} is left out: see scripts/browser/build.mjs.`);
  }
  const iterable = readFileSync(require.resolve("typescript/lib/lib.dom.iterable.d.ts"), "utf8");
  // Loaded as ordinary declaration files, so they must not switch off the ES library the way a built-in library may.
  const plain = library => library.replace('/// <reference no-default-lib="true"/>', "");
  const dir = join(base, "node_modules/.cache/browser-ts");
  for (const [name, content] of [["lib.dom.d.ts", plain(text)], ["lib.dom.iterable.d.ts", plain(iterable)]]) {
    const target = join(dir, name);
    if (existsSync(target) && readFileSync(target, "utf8") === content) continue;
    mkdirSync(dir, { recursive: true });
    writeFileSync(target, content);
  }
  return dir;
}

/** Type-check every area against its own tsconfig.json. Returns the messages; an empty list means it passed. */
export function typecheckBrowser(base = root) {
  prepareDomLibrary(base);
  const ts = require("typescript");
  const messages = [];
  const host = { getCanonicalFileName: name => name, getCurrentDirectory: () => base, getNewLine: () => "\n" };
  for (const area of browserAreas(base)) {
    const configFile = join(base, "browser", area, "tsconfig.json");
    const config = ts.getParsedCommandLineOfConfigFile(configFile, {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: d => messages.push(ts.formatDiagnostic(d, host)) });
    if (!config) continue;
    const program = ts.createProgram({ rootNames: config.fileNames, options: config.options });
    const diagnostics = [...config.errors, ...ts.getPreEmitDiagnostics(program)];
    for (const d of diagnostics) messages.push(ts.formatDiagnostic(d, host).trim());
  }
  return messages;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes("--typecheck")) {
    const messages = typecheckBrowser();
    if (messages.length) {
      console.error(messages.join("\n"));
      process.exit(1);
    }
    console.log(`Type-checked ${browserAreas().length} browser areas.`);
  } else {
    const check = process.argv.includes("--check");
    const count = compileBrowser({ check });
    // Prepared here as well so editors and `npx tsc -p browser/<area>` find it after any build or dev start. Only the
    // type check depends on it, so a problem here never stops a build.
    try {
      prepareDomLibrary();
    } catch (error) {
      console.warn(`Browser type-check library not prepared: ${error.message}`);
    }
    console.log(check ? `${count} browser scripts match their TypeScript sources.` : `Compiled ${count} browser scripts from browser/ into public/ and public-dhs/.`);
  }
}
