/**
 * The slide builder's rules and screens can be bundled for a plain page: nothing they reach, through any chain of
 * imports, needs Node, Next.js or a server. The desktop application shows the same screens with no website around
 * them, so one import of `node:fs` or `next/link` anywhere along the way would break it.
 *
 * What is held to the rule: every file under lib/slides/ except the website's own server code (lib/slides/server/)
 * and the reader of media from folders (lib/slides/media-files.ts), every screen under components/slide-builder/, and
 * every file they import, however far. Imports of types alone are left out: they are gone before a page is bundled.
 *
 * The screens are held to a second rule: they do none of a host's work themselves (lib/slides/host.ts). No screen
 * names an address of the website, sends a request, keeps anything in the browser, makes a download or changes the
 * page it is on. Each of those is asked of the host, so the same screens run on the website, in a plain page and in
 * the desktop application.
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

/** What a host does, and so what no screen may do itself: the name used, and what it is. */
const HOST_WORK: Record<string, string> = {
  fetch: "sends a request", XMLHttpRequest: "sends a request", sendBeacon: "sends a request", WebSocket: "opens a connection", EventSource: "opens a connection",
  localStorage: "keeps something in the browser", sessionStorage: "keeps something in the browser", indexedDB: "keeps something in the browser", cookie: "keeps something in the browser",
  createObjectURL: "makes a file in the page", pushState: "changes the page's address", replaceState: "changes the page's address",
};
/** An address of the website, written into a screen. */
const ADDRESS = /\/manage\/|\/learn\/|\/api\/|\/slide-player\/|^https?:\/\//;

/** Everything in one screen's code that is a host's work: "<file> line <n>: <what>". Comments are not code. */
function hostWork(file: string, text: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: string[] = [];
  const say = (node: ts.Node, what: string) => found.push(`${file} line ${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${what}`);
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) return;
    if (ts.isIdentifier(node)) {
      if (Object.hasOwn(HOST_WORK, node.text)) say(node, `${node.text} (${HOST_WORK[node.text]})`);
      // The page's own address: window.location, document.location, or location by itself.
      if (node.text === "location") {
        const parent = node.parent;
        const ofPage = ts.isPropertyAccessExpression(parent) && parent.name === node
          ? ts.isIdentifier(parent.expression) && ["window", "document", "globalThis", "self"].includes(parent.expression.text)
          : !(ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent) || ts.isBindingElement(parent) || ts.isVariableDeclaration(parent) || ts.isParameter(parent));
        if (ofPage) say(node, "location (changes or reads the page's address)");
      }
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      if (ADDRESS.test(node.text)) say(node, `"${node.text}" (an address)`);
      if (node.text === "beforeunload") say(node, `"beforeunload" (asks before the page goes away)`);
    }
    if (ts.isJsxText(node) && ADDRESS.test(node.text)) say(node, `"${node.text.trim()}" (an address)`);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

const rules = sources("lib/slides", file => file.startsWith("lib/slides/server/") || file === "lib/slides/media-files.ts");
const screens = sources("components/slide-builder");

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

describe("the slide builder's screens, on any host", () => {
  it("finds the screens it is about", () => {
    const names = screens.map(show);
    expect(names).toEqual(expect.arrayContaining([
      "components/slide-builder/app.tsx", "components/slide-builder/course-list.tsx", "components/slide-builder/editor.tsx", "components/slide-builder/preview.tsx",
      "components/slide-builder/publish.tsx", "components/slide-builder/side.tsx", "components/slide-builder/narration.tsx", "components/slide-builder/canvas.tsx",
      "components/slide-builder/check.tsx", "components/slide-builder/saver.ts", "components/slide-builder/nav.tsx",
    ]));
  });

  it("reach nothing that needs Node, Next.js or a server", () => {
    expect(problemsFrom(screens)).toEqual([]);
  });

  it("do none of a host's work themselves: no address, request, browser storage, download or change of page", () => {
    expect(screens.flatMap(file => hostWork(show(file), readFileSync(file, "utf8")))).toEqual([]);
  });

  it("would notice: each thing the screens used to do themselves is found by the same reading", () => {
    const old = [
      `import Link from "next/link";`,
      `const mediaAddress = (src: string) => \`/manage/slide-builder/api/media/\${src}\`;`,
      `async function list() { return fetch("/manage/slide-builder/api/courses"); }`,
      `function keep(id: string, text: string) { window.localStorage.setItem(id, text); }`,
      `function open(address: string) { window.location.assign(address); }`,
      `function download(blob: Blob) { return URL.createObjectURL(blob); }`,
      `function watch(leaving: () => void) { window.addEventListener("beforeunload", leaving); }`,
      `export const Shown = ({ slug }: { slug: string }) => <a href={\`/learn/course/\${slug}\`}>Open</a>;`,
      `// A comment may say /manage/slide-builder, and a field may be called location:`,
      `export const place = { location: "top" }.location;`,
    ].join("\n");
    expect(hostWork("old-screen.tsx", old)).toEqual([
      `old-screen.tsx line 2: "/manage/slide-builder/api/media/" (an address)`,
      `old-screen.tsx line 3: fetch (sends a request)`,
      `old-screen.tsx line 3: "/manage/slide-builder/api/courses" (an address)`,
      `old-screen.tsx line 4: localStorage (keeps something in the browser)`,
      `old-screen.tsx line 5: location (changes or reads the page's address)`,
      `old-screen.tsx line 6: createObjectURL (makes a file in the page)`,
      `old-screen.tsx line 7: "beforeunload" (asks before the page goes away)`,
      `old-screen.tsx line 8: "/learn/course/" (an address)`,
    ]);
    // And the import of Next.js is found by following imports, as for the rules.
    expect(refused("next/link")).toBe("Next.js only");
    expect(refused("next/navigation")).toBe("Next.js only");
  });

  it("leave the website's own wrapper as the one place that knows the site's router", () => {
    const wrapper = readFile(join(root, "app/manage/slide-builder/web.tsx"));
    expect(wrapper.imports).toContain("next/navigation");
    expect(wrapper.imports).toContain("@/lib/slides/web-host");
  });
});
