/**
 * Requests, once each, every address the moved reference and hub pages link to or show (pictures, recordings,
 * captions) that is not a page of this application (data/reference-pages), on a live site, and lists any that do
 * not answer. GET only, one at a time.
 *
 *   node scripts/reference-pages/check-live-links.mjs https://dsd.peopleaccessculture.com
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../../", import.meta.url).pathname;
const base = process.argv[2];
if (!base) throw new Error("Give the site origin, for example https://dsd.peopleaccessculture.com");
const legacy = JSON.parse(readFileSync(join(root, "data/reference-pages/legacy-links.json"), "utf8"));

const files = dir => readdirSync(dir).flatMap(name => statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : name.endsWith(".json") ? [join(dir, name)] : []);
const hrefs = new Set();
const walk = value => { if (Array.isArray(value)) return value.forEach(walk); if (value && typeof value === "object") { for (const key of ["href", "src", "poster", "img"]) if (typeof value[key] === "string") hrefs.add(value[key]); Object.values(value).forEach(walk); } };
for (const file of files(join(root, "data/reference-pages"))) walk(JSON.parse(readFileSync(file, "utf8")));

function appRoute(path) {
  let dir = join(root, "app");
  for (const segment of path.split("/").filter(Boolean)) {
    const names = readdirSync(dir).filter(name => statSync(join(dir, name)).isDirectory());
    const next = names.find(name => name === decodeURIComponent(segment)) ?? names.find(name => /^\[[^.]+\]$/.test(name));
    if (next) { dir = join(dir, next); continue; }
    return names.some(name => /^\[\[?\.\.\./.test(name));
  }
  return existsSync(join(dir, "page.tsx")) || readdirSync(dir).some(name => /^\[\[\.\.\./.test(name));
}

const targets = [...hrefs].filter(href => href.startsWith("/") && !href.startsWith("/api/downloads/")).map(href => {
  const path = href.split(/[?#]/)[0];
  return legacy[path] ? null : href.split("#")[0];
}).filter(Boolean).filter(href => !appRoute(href.split("?")[0]));
const failures = [];
for (const href of [...new Set(targets)].sort()) {
  const response = await fetch(base + href, { redirect: "follow" }).catch(error => ({ status: `error ${error.message}` }));
  if (response.status !== 200) failures.push(`${response.status} ${href}`);
  await new Promise(resolve => setTimeout(resolve, 250));
}
console.log(`${new Set(targets).size} addresses checked on ${base}; ${failures.length} did not answer.`);
for (const line of failures) console.log(line);
process.exitCode = failures.length ? 1 : 0;
