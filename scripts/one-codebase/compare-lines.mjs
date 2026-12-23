// Before the switch to one line: shows, for each application, how the shared code differs from the release it replaces.
//
// Usage: node scripts/one-codebase/compare-lines.mjs [One DSD commit] [One DHS commit]
// Needs git history with both commits and the `typescript` package (or TYPESCRIPT=<path to its folder>).
//
// Source files: every choice between the applications (byUnit, unitId, currentUnit and constants made from them) is
// resolved for one application, comments and layout are dropped, and what is left is compared with the same file at that
// application's commit. Public files: the files each application serves (scripts/units/public.mjs) are compared byte
// for byte. Anything still different is printed, to be read by a person; docs/ONE-CODEBASE.md section 7 explains each.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { publicFile } from "../units/public.mjs";

const ts = createRequire(import.meta.url)(process.env.TYPESCRIPT || "typescript");
const COMMITS = { dsd: process.argv[2] || "c2dfd021", dhs: process.argv[3] || "fa4a7046" };
const UNITS = {
  dsd: { id: "dsd", short: "One DSD", calendar: "Culture Calendar", name: "One DSD People, Access and Culture" },
  dhs: { id: "dhs", short: "One DHS", calendar: "DHS Culture Calendar", name: "One DHS People, Access and Culture" },
};
const git = (...args) => execFileSync("git", args, { maxBuffer: 1 << 30, stdio: ["ignore", "pipe", "ignore"] });
const show = (commit, file) => { try { return git("cat-file", "blob", `${commit}:${file}`).toString(); } catch { return null; } };

/** The file with one application's choices made. */
function resolved(text, file, unit) {
  const f = ts.factory, known = new Map();
  const literal = v => typeof v === "string" ? f.createStringLiteral(v) : v === true ? f.createTrue() : v === false ? f.createFalse() : null;
  const value = n => ts.isParenthesizedExpression(n) ? value(n.expression) : ts.isStringLiteralLike(n) ? n.text : n.kind === ts.SyntaxKind.TrueKeyword ? true : n.kind === ts.SyntaxKind.FalseKeyword ? false : undefined;
  const isUnitCall = (n, name) => ts.isCallExpression(n) && n.expression.getText?.() === name;
  const visitor = context => {
    const visit = node => {
      if (isUnitCall(node, "unitId")) return literal(unit);
      if (isUnitCall(node, "byUnit") && ts.isObjectLiteralExpression(node.arguments[0])) {
        const choice = node.arguments[0].properties.find(p => p.name?.getText() === unit);
        if (choice?.initializer) return ts.visitNode(choice.initializer, visit);
      }
      if (ts.isPropertyAccessExpression(node) && UNITS[unit][node.name.text] && (isUnitCall(node.expression, "currentUnit") || (ts.isIdentifier(node.expression) && known.get(node.expression.text) === "unit"))) return literal(UNITS[unit][node.name.text]);
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
        if (isUnitCall(node.initializer, "currentUnit")) known.set(node.name.text, "unit");
        else {
          const v = value(ts.visitNode(node.initializer, visit));
          if (v !== undefined && /unitId|currentUnit|"One DSD"/.test(node.initializer.getText())) known.set(node.name.text, { v });
        }
      }
      const n = ts.visitEachChild(node, visit, context);
      if (ts.isIdentifier(n) && known.get(n.text)?.v !== undefined && node.parent && !ts.isVariableDeclaration(node.parent) && !ts.isPropertyAssignment(node.parent) && !ts.isJsxAttribute(node.parent)) return literal(known.get(n.text).v);
      if (ts.isBinaryExpression(n)) {
        const a = value(n.left), b = value(n.right), op = n.operatorToken.kind;
        if (op === ts.SyntaxKind.EqualsEqualsEqualsToken && a !== undefined && b !== undefined) return literal(a === b);
        if (op === ts.SyntaxKind.ExclamationEqualsEqualsToken && a !== undefined && b !== undefined) return literal(a !== b);
        if (op === ts.SyntaxKind.AmpersandAmpersandToken && typeof a === "boolean") return a ? n.right : literal(false);
        if (op === ts.SyntaxKind.BarBarToken && typeof a === "boolean") return a ? literal(true) : n.right;
      }
      if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken && typeof value(n.operand) === "boolean") return literal(!value(n.operand));
      if (ts.isConditionalExpression(n) && typeof value(n.condition) === "boolean") return value(n.condition) ? n.whenTrue : n.whenFalse;
      if (ts.isIfStatement(n) && typeof value(n.expression) === "boolean") return value(n.expression) ? n.thenStatement : n.elseStatement ?? f.createEmptyStatement();
      if (ts.isArrayLiteralExpression(n)) return f.updateArrayLiteralExpression(n, n.elements.flatMap(e => ts.isSpreadElement(e) && ts.isArrayLiteralExpression(e.expression) ? [...e.expression.elements] : [e]));
      if (ts.isObjectLiteralExpression(n)) return f.updateObjectLiteralExpression(n, n.properties.flatMap(p => ts.isSpreadAssignment(p) && ts.isObjectLiteralExpression(p.expression) ? [...p.expression.properties] : [p]));
      return n;
    };
    return root => ts.visitNode(root, visit);
  };
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const printer = ts.createPrinter({ removeComments: true });
  const once = printer.printFile(ts.transform(source, [visitor]).transformed[0]);
  // Printed twice, so the layout no longer depends on where a choice was written.
  const out = ts.transpileModule(once, { fileName: file, reportDiagnostics: false, compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX, removeComments: true, verbatimModuleSyntax: false } }).outputText;
  // One word or sign to a line, without the commas and semicolons that only layout decides.
  const tokens = [], add = node => {
    if (node.getChildCount()) return node.getChildren().forEach(add);
    const word = node.getText();
    if (word) tokens.push(word);
  };
  add(ts.createSourceFile("out.js", out, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS));
  return tokens.filter((word, i) => word !== ";" && !(word === "," && /^[\])}]$/.test(tokens[i + 1]))).join("\n") + "\n";
}

const work = mkdtempSync(join(tmpdir(), "compare-lines-"));
/** What differs between two token lists, with a few words around it. */
function difference(a, b) {
  writeFileSync(join(work, "a"), a); writeFileSync(join(work, "b"), b);
  const run = spawnSync("diff", ["-U4", join(work, "a"), join(work, "b")], { maxBuffer: 1 << 28 });
  return run.stdout.toString().split(/^@@.*@@$/m).slice(1).map(part => {
    let line = "", sign = "";
    for (const word of part.split("\n").filter(Boolean)) {
      if (word[0] !== sign) { line += { " ": sign === "-" ? " -] " : sign === "+" ? " +] " : "", "-": `${sign === "+" ? " +]" : ""} [- `, "+": `${sign === "-" ? " -]" : ""} [+ ` }[word[0]] ?? ""; sign = word[0]; }
      line += word.slice(1, 220) + " ";
    }
    return line + ({ "-": "-]", "+": "+]" }[sign] ?? "");
  });
}
const renamed = file => file.replace(/\.dsd(\.tsx?)$/, "$1");

for (const unit of ["dsd", "dhs"]) {
  console.log(`\n===== ${UNITS[unit].short}, against ${COMMITS[unit]} =====`);
  const now = git("ls-files", "-co", "--exclude-standard").toString().split("\n").filter(Boolean).filter(file => existsSync(file));
  const code = now.filter(file => /^(?:app|components|lib|scripts|proxy\.ts|next\.config\.ts|instrumentation\.ts)/.test(file) && /\.tsx?$/.test(file) && !file.endsWith(".d.ts"));
  const changed = new Set([...git("diff", "--name-only", "--no-renames", COMMITS[unit]).toString().split("\n"), ...git("ls-files", "-o", "--exclude-standard").toString().split("\n")]);
  let same = 0;
  for (const file of code) {
    if (!changed.has(file)) { same++; continue; }
    const text = readFileSync(file, "utf8"), before = show(COMMITS[unit], renamed(file)) ?? show(COMMITS[unit], file);
    if (before === text) { same++; continue; }
    if (before === null) { console.log(`only here: ${file}`); continue; }
    const a = resolved(before, file, unit), b = resolved(text, file, unit);
    if (a === b) { same++; continue; }
    console.log(`differs: ${file}`);
    for (const part of difference(a, b)) console.log(`   ${part}`);
  }
  console.log(`${same} of ${code.length} source files are the same once ${UNITS[unit].short}'s choices are made.`);
  const hash = bytes => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  const then = new Map(git("ls-tree", "-r", COMMITS[unit], "public").toString().split("\n").filter(Boolean).map(line => [line.split("\t")[1].slice("public/".length), line.split(/\s+/)[2]]));
  const walk = (dir, base = "") => readdirSync(join(dir, base)).flatMap(name => statSync(join(dir, base, name)).isDirectory() ? walk(dir, join(base, name)) : [join(base, name)]);
  const tracked = new Set(now);
  const served = [...new Set([...walk("public"), ...walk("public-dhs")])].filter(path => { const file = publicFile(path, unit, process.cwd()); return file && tracked.has(file.slice(process.cwd().length + 1)); });
  let files = 0;
  for (const path of served) {
    if (!then.has(path)) console.log(`public file added: ${path}`);
    else if (then.get(path) !== hash(readFileSync(publicFile(path, unit, process.cwd())))) console.log(`public file changed: ${path}`);
    else files++;
    then.delete(path);
  }
  for (const path of then.keys()) console.log(`public file missing: ${path}`);
  console.log(`${files} public files are byte for byte the same.`);
}
