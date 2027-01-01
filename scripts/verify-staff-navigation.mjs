#!/usr/bin/env node
// node scripts/verify-staff-navigation.mjs --base http://localhost:8920 --unit dsd
// GET-only public smoke test. No browser session, API calls, searches or form submissions.
import { parseArgs } from "node:util";

function options() {
  try {
    const { values: { base, unit } } = parseArgs({
      options: { base: { type: "string" }, unit: { type: "string" } },
    });
    const url = new URL(base);
    if (["dsd", "dhs"].includes(unit) && ["https:", "http:"].includes(url.protocol) &&
        url.href === url.origin + "/") return { origin: url.origin, unit };
  } catch { /* show only the usage, never an input containing credentials */ }
  console.error("Usage: node scripts/verify-staff-navigation.mjs --base <site origin> --unit dsd|dhs");
  process.exit(2);
}

const { origin, unit } = options();
const dsd = unit === "dsd";
const communities = dsd ? "/minnesota-communities" : "/community-briefs";
const inside = "/one-dsd/amplify/inside-dsd";
const amplify = "/one-dsd/amplify";
const team = "/one-dsd/team";
const kits = "/learn/leadership/team-kits";
const toolkit = "/learn/equity-toolkit";
const stories = "/learn/community-stories";
const nav = ["/work/equity-data", "/", "/learn", "/one-dsd/workplace/practice", "/work", dsd ? "/across-dhs" : "/areas",
  "/learn/leadership", "/one-dsd/workplace", communities, "/topics"];
const tasks = ["/minnesota-communities/prepare", "/practice/plain-language", "/learn/leadership", toolkit, "/work", "/ask"];
const menu = ["/start", "/culture-navigator", "/audio-library", "/support"];
const routes = new Set([...nav, ...tasks, ...menu, "/library", "/program-introduction", team, amplify, kits, inside]);
const errors = new Set();
const pages = new Map();

function check(ok, message) {
  if (!ok) errors.add(message);
}

// Redirects are checked before any request. A brief may lead to its hash-based player.
async function read(path, asset = false) {
  let url = new URL(path, origin);
  const signal = AbortSignal.timeout(process.env.PAC_LOCAL_QA === "1" && url.hostname === "127.0.0.1" ? 90000 : 15000);
  for (let hop = 0; hop <= 4; hop++) {
    if (url.origin !== origin || url.username || url.password || url.search ||
        !(url.pathname === path || (!asset && path.startsWith("/minnesota-communities/") && url.pathname === stories))) {
      throw new Error("unexpected redirect blocked");
    }
    const response = await fetch(url, {
      signal, redirect: "manual", headers: { "User-Agent": "pac-site-health/1.0 (staff navigation QA bot)" },
    });
    const location = response.headers.get("location");
    if (response.status !== 200) {
      await response.body?.cancel();
      if (![301, 302, 303, 307, 308].includes(response.status) || !location) throw new Error("HTTP " + response.status);
      url = new URL(location, url);
      continue;
    }
    const type = response.headers.get("content-type") || "";
    if (!(asset ? /javascript/i : /^text\/html\b/i).test(type)) {
      await response.body?.cancel();
      throw new Error("unexpected content type");
    }
    return { url, raw: await response.text() };
  }
  throw new Error("too many redirects");
}

// Only read the server's markup, excluding serialized React data and script strings.
const content = (html, tag, attr = "") =>
  html.match(new RegExp("<" + tag + "\\b[^>]*" + attr + "[^>]*>([\\s\\S]*?)</" + tag + ">", "i"))?.[1] ?? "";
const links = html => Array.from(html.matchAll(/<a\b[^>]*\shref=["']([^"']+)["']/gi), m => m[1]);
function requireLinks(label, html, expected) {
  const actual = new Set(links(html));
  const missing = expected.filter(link => !actual.has(link));
  check(!missing.length, label + " missing " + missing.join(", "));
}

function checkControls(path, html) {
  const header = content(html, "header");
  const mainNav = content(header, "nav");
  const program = content(html, "dialog", 'id="program-menu"');
  const search = content(html, "dialog", 'id="search"');
  const primary = nav.map(link => link === communities ? communities + (dsd ? "#directory" : "#welcome") : !dsd && link === "/learn/leadership" ? link + "?full=1#leadership-overview" : !dsd && link === "/one-dsd/workplace" ? "/learn/workplace-practice" : link);
  if (dsd) primary.push(inside);
  else check(!links(mainNav).includes(inside), path + " unexpected division-only navigation on DHS");
  requireLinks(path + " navigation", mainNav, primary);
  requireLinks(path + " header", header, ["/ask", "/library", "/audio-library"]);
  requireLinks(path + " menu", program, [...primary, ...menu, ...(dsd ? [team, amplify] : [])]);
  requireLinks(path + " search", search, ["/library"]);
  check(/<input\b[^>]*type="search"/.test(search), path + " missing search input");
  for (const id of ["program-menu", "search", "recordings"]) {
    check(header.includes('data-open="' + id + '"') && content(html, "dialog", 'id="' + id + '"'),
      path + " missing dialog or opener for " + id);
  }
}

async function verify(path) {
  try {
    const { url, raw } = await read(path);
    const html = raw.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, "");
    const main = content(html, "main");
    const heading = content(main, "h1").replace(/<[^>]*>/g, " ").trim();
    const title = content(html, "title");
    if (!title || !main || /temporarily unavailable|not found|application error|something went wrong|internal server error|sign in/i.test(title + " " + heading) ||
        /<meta\b[^>]*http-equiv="refresh"/i.test(html)) throw new Error("error or incomplete page");
    if (url.pathname === stories) {
      const slug = path.split("/").pop();
      check(dsd && url.hash === "#brief/" + slug && html.includes('data-site="dsd"') &&
        main.includes('id="view"') && raw.includes('src="/equity-analysis/briefs.js"'), path + " invalid story destination");
    } else if (path === toolkit) {
      check(/Equity Analysis Toolkit/.test(title) && main.includes('id="view"'), path + " missing toolkit player");
    } else {
      check(heading && html.includes('data-program="' + unit + '"'), path + " missing page heading or wrong unit");
    }
    if (path === "/work/equity-data") {
      check(main.includes('aria-label="Equity goal"') && main.includes("Search sources"), "Missing dashboard goal filter or source search");
    } else if (nav.includes(path) || [inside, amplify, "/library", "/start"].includes(path)) {
      check(html.includes('data-path="' + path + '"'), path + " unexpected hub content");
    }
    if (path === "/" || path === inside) checkControls(path, html);
    if (path === "/") {
      const taskSection = content(main, "section", 'id="tasks"');
      requireLinks("Home", main, ["#tasks", dsd ? "/program-introduction" : "/program-introduction#watch"]);
      requireLinks("Home tasks", taskSection, tasks.map(t => !dsd && t === toolkit ? toolkit+"#analysis-1" : t));
      check(taskSection && main.includes('id="group"') && (dsd ? main.indexOf('id="tasks"') < main.indexOf('id="group"') : main.indexOf('id="tasks"') > main.indexOf('id="group"')), "Unexpected home task order");
    }
    if (path === inside) {
      requireLinks("Inside DSD", main, ["#take-part"]);
      requireLinks("Inside DSD choices", content(main, "section", 'id="take-part"'), [team, amplify, kits]);
      check(/Inside DSD/i.test(title) && html.includes('id="inside-idea"'), "Inside DSD missing title or idea form");
    }
    if (path === "/one-dsd/workplace") requireLinks("Workplace", main, [inside, team, amplify]);
    if (path === amplify) requireLinks("Amplify Equity", main, [inside]);
    if (path === "/ask") check(/<textarea\b/.test(main), "Ask missing question field");
    if (path === "/library") check(/<input\b[^>]*type="search"/.test(main), "Library missing search field");
    if (path === communities) check(main.includes('id="directory"'), communities + " missing #directory");
    pages.set(path, { main, url });
  } catch (error) {
    errors.add(path + " " + (error.cause?.code || error.message));
  }
}

const queue = [...routes];
async function worker() {
  while (queue.length) await verify(queue.shift());
}
await Promise.all(Array.from({ length: 3 }, worker));

// Check every brief link from the directory, not a hard-coded shortcut or a search suggestion.
const directory = content(pages.get(communities)?.main ?? "", "section", 'id="directory"');
const briefs = [...new Set(links(directory).filter(link => /^\/minnesota-communities\/[a-z0-9-]+$/.test(link)))].filter(path=>!["prepare","assumptions"].includes(path.split("/").pop()));
check(briefs.length === 32, communities + " missing community brief links");
queue.push(...briefs); await Promise.all(Array.from({ length: 2 }, worker));
const playerLinks = briefs.filter(path => pages.get(path)?.url.pathname === stories);
if (playerLinks.length) {
  try {
    const { raw } = await read("/equity-analysis/briefs.js", true);
    for (const path of playerLinks) check(raw.includes('"slug":"' + path.split("/").pop() + '"'), path + " missing from story data");
  } catch (error) { errors.add("Community story data " + (error.cause?.code || error.message)); }
}
for (const error of errors) console.error("FAIL " + error);
console.log(unit.toUpperCase() + " " + origin + " | " + pages.size + "/" + (routes.size + briefs.length) +
  " pages loaded, " + briefs.length + " brief links checked, " + errors.size + " failures");
if (errors.size) process.exitCode = 1;
