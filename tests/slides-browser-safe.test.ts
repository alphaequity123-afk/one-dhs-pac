/**
 * The slide builder's rules and screens can be bundled for a plain page: nothing they reach, through any chain of
 * imports, needs Node, Next.js or a server. The desktop application shows the same screens with no website around
 * them, so one import of `node:fs` or `next/link` anywhere along the way would break it.
 *
 * What is held to the rule: every file under lib/slides/ except the website's own server code (lib/slides/server/)
 * and the reader of media from folders (lib/slides/media-files.ts), and every file they import, however far.
 * Imports of types alone are left out: they are gone before a page is bundled.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const show = (file: string) => relative(root, file).split("\\").join("/");

/** Every .ts and .tsx file under a folder, deepest last. */
function sources(folder: string, leaveOut: (file: string) => boolean = () => false): string[] {
  const found: string[] = [];
  const walk = (at: string) => {
    for (const name of readdirSync(at).sort()) {
      const path = join(at, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(name) && !name.endsWith(".d.ts") && !leaveOut(show(path))) found.push(path);
    }
  };
  walk(join(root, folder));
  return found;
}

type Read = { imports: string[]; uses: string[] };
const read = new Map<string, Read>();

/** What one file imports for its code (not for types alone), and the Node-only names it uses. */
function readFile(file: string): Read {
  const known = read.get(file);
  if (known) return known;
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const imports: string[] = [], uses = new Set<string>();
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      if (!node.importClause?.isTypeOnly) imports.push(node.moduleSpecifier.text);
      return;
    }
    if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      if (!node.isTypeOnly) imports.push(node.moduleSpecifier.text);
      return;
    }
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === "require"))) {
      const [first] = node.arguments;
      if (first && ts.isStringLiteral(first)) imports.push(first.text);
    }
    // Names only Node has. A property of the same name (item.process) or a type is not a use.
    if (ts.isIdentifier(node) && ["Buffer", "process", "__dirname", "__filename"].includes(node.text)) {
      const parent = node.parent;
      const isProperty = (ts.isPropertyAccessExpression(parent) && parent.name === node) || (ts.isPropertyAssignment(parent) && parent.name === node)
        || ts.isPropertySignature(parent) || ts.isTypeReferenceNode(parent) || ts.isQualifiedName(parent);
      if (!isProperty) uses.add(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  const result = { imports, uses: [...uses] };
  read.set(file, result);
  return result;
}

const NODE_ONLY = new Set(builtinModules);
/** Why a page cannot load something a file imports by name, or nothing when it can. */
function refused(name: string): string | null {
  if (name.startsWith("node:") || NODE_ONLY.has(name) || NODE_ONLY.has(name.split("/")[0])) return "Node only";
  if (name === "next" || name.startsWith("next/")) return "Next.js only";
  if (name === "server-only") return "server only";
  return null;
}

/** The file an import names, or null for a package (react, zod). */
function resolveImport(from: string, name: string): string | null {
  const base = name.startsWith("@/") ? join(root, name.slice(2)) : name.startsWith(".") ? resolve(dirname(from), name) : null;
  if (!base) return null;
  for (const path of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(path) && statSync(path).isFile()) return path;
  }
  throw new Error(`${show(from)} imports ${name}, which was not found.`);
}

/** The parts of the repository a page's code may never reach, whatever they import themselves. */
const SERVER_PARTS = [/^lib\/slides\/server\//, /^lib\/slides\/media-files\.ts$/, /^desktop\//, /^app\//, /^lib\/db/, /^lib\/auth/];

/** Everything wrong along the imports of `entries`: "<file> imports <name> (why), reached from <entry> through ...". */
function problemsFrom(entries: string[]): string[] {
  const problems = new Set<string>();
  for (const entry of entries) {
    const seen = new Set<string>([entry]);
    const queue: { file: string; trail: string[] }[] = [{ file: entry, trail: [show(entry)] }];
    while (queue.length) {
      const { file, trail } = queue.shift()!;
      const { imports, uses } = readFile(file);
      const through = trail.length > 1 ? `, reached through ${trail.join(" > ")}` : "";
      for (const name of uses) problems.add(`${show(file)} uses ${name}, which only Node has${through}`);
      for (const name of imports) {
        const why = refused(name);
        if (why) { problems.add(`${show(file)} imports ${name} (${why})${through}`); continue; }
        const found = resolveImport(file, name);
        if (!found) continue;
        if (SERVER_PARTS.some(part => part.test(show(found)))) { problems.add(`${show(file)} imports ${show(found)} (the website's server code)${through}`); continue; }
        if (seen.has(found)) continue;
        seen.add(found);
        queue.push({ file: found, trail: [...trail, show(found)] });
      }
    }
  }
  return [...problems].sort();
}

const rules = sources("lib/slides", file => file.startsWith("lib/slides/server/") || file === "lib/slides/media-files.ts");

describe("the slide builder's rules, bundled for a plain page", () => {
  it("finds the files it is about", () => {
    const names = rules.map(show);
    expect(names).toEqual(expect.arrayContaining(["lib/slides/draft.ts", "lib/slides/schema.ts", "lib/slides/file-types.ts", "lib/slides/checks.ts", "lib/slides/import-script.ts"]));
    expect(names.some(name => name.startsWith("lib/slides/server/"))).toBe(false);
  });

  it("reach nothing that needs Node, Next.js or a server", () => {
    expect(problemsFrom(rules)).toEqual([]);
  });

  it("would notice: the website's own code is refused by the same reading", () => {
    // The reading works: these two do need a server, and the importer's command line does need Node.
    expect(problemsFrom([join(root, "lib/slides/server/uploads.ts")]).join("\n")).toMatch(/imports server-only \(server only\)/);
    expect(problemsFrom([join(root, "lib/slides/media-files.ts")]).join("\n")).toMatch(/imports node:fs \(Node only\)/);
    expect(problemsFrom([join(root, "scripts/slides/import-script.ts")]).join("\n")).toMatch(/imports node:fs \(Node only\)/);
  });
});
