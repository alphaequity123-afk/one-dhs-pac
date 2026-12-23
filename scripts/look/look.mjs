import { createHmac } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
const unit = process.env.PAC_UNIT, base = "http://localhost:3000";
mkdirSync("look", { recursive: true });
const WANT = ["Home", "Learn", "Practice", "Your work", "Across DHS", "Leadership", "Workplace", "Communities", "Topics A–Z"];
const communities = unit === "dsd" ? "/minnesota-communities" : "/community-briefs";
const pages = {
  home: "/", learn: "/learn", work: "/work", communities, areas: unit === "dsd" ? "/across-dhs" : "/areas",
  library: "/library?q=get%20an%20interpreter", courses: "/learn?browse=all&page=1", "courses-team": "/learn?outcome=team-culture&browse=all",
  "courses-managers": "/learn?family=managers&browse=all", interpreter: "/r/working-with-an-interpreter", somali: "/r/community-somali",
  cadi: "/r/community-access-for-disability-inclusion-waiver-policy-summary", dd: "/r/developmental-disabilities-waiver-policy-summary",
  accommodation: "/r/dc-s83-requesting-a-reasonable-accommodation", tribal: "/r/community-tribal-nations", choice: "/r/from-noticing-to-shifting",
  "choice-language": "/r/language-access-plan", training: "/trainings/cultural-humility", topics: "/topics", audio: "/audio-library", support: "/support",
  guide: "/user-guide", about: "/about", ask: "/ask", hcbs: "/hcbs", calendar: "/calendar", leadership: "/learn/leadership", practice: "/one-dsd/workplace/practice",
  ...(unit === "dsd" ? { stories: "/learn/community-stories" } : {}), toolkit: "/learn/equity-toolkit",
};
const shots = new Set(["home", "learn", "work", "tribal", "toolkit", "library", "courses-team", "interpreter", "somali", "cadi", "accommodation", "choice", "stories", "about"]);
const report = [], problems = [];
const browser = await chromium.launch({ channel: "chrome" });
for (const [name, width, height] of [["desktop", 1440, 900], ["tablet", 768, 1024], ["narrow", 500, 900], ["phone", 390, 844], ["small", 330, 700]]) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addCookies([{ name: "__session", value: "welcomed=1", url: base }]);
  const page = await context.newPage();
  page.on("pageerror", error => problems.push(`${name}: script error ${error.message}`));
  for (const [key, path] of Object.entries(pages)) {
    const direct = await page.goto(base + path, { waitUntil: "load" }).catch(() => null);
    await page.waitForTimeout(250);
    const seen = await page.evaluate(() => {
      const nav = document.querySelector('header [aria-label="Main navigation"]');
      const links = [...(nav?.querySelectorAll("a") ?? [])];
      return { menu: links.map(a => a.textContent.trim()), hidden: links.filter(a => !a.checkVisibility()).length, rows: new Set(links.map(a => Math.round(a.getBoundingClientRect().top))).size,
        clipped: links.filter(a => a.scrollWidth > a.clientWidth + 1).length, navs: document.querySelectorAll('header nav, header [role="navigation"]').length,
        over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelector("h1")?.textContent.trim(), next: document.querySelector("#next-step h2")?.textContent, choice: document.querySelector("#course-choice-title")?.textContent,
        under: (() => { const b = document.querySelector('header .brand')?.getBoundingClientRect(), a = [...document.querySelectorAll('header a')].find(x => x.textContent.trim() === 'Ask')?.getBoundingClientRect(); return b && a && a.width ? Math.round(Math.max(0, Math.min(b.right, a.right) - Math.max(b.left, a.left)) * (Math.min(b.bottom, a.bottom) > Math.max(b.top, a.top) ? 1 : 0)) : 0; })(), tint: getComputedStyle(document.body).backgroundColor, font: getComputedStyle(document.querySelector('main p') ?? document.body).fontFamily.slice(0, 20), url: location.pathname + location.search, header: Math.round(document.querySelector("header")?.getBoundingClientRect().height ?? 0) };
    });
    const row = { size: name, key, path, status: direct?.status(), ...seen, same: JSON.stringify(seen.menu) === JSON.stringify(WANT) };
    report.push(row);
    if (direct?.status() !== 200) problems.push(`${name} ${path}: ${direct?.status()}`);
    if (!row.same && key !== "toolkit") problems.push(`${name} ${path}: menu ${seen.menu.join(", ") || "missing"}`);
    if (seen.hidden || seen.clipped) problems.push(`${name} ${path}: ${seen.hidden} hidden, ${seen.clipped} clipped menu links`);
    if (seen.under > 1) problems.push(`${name} ${path}: name runs ${seen.under}px under Ask`);
    if (seen.over > 1) problems.push(`${name} ${path}: ${seen.over}px too wide`);
    if (shots.has(key) && ["cadi", "choice", "courses-team"].includes(key)) await page.evaluate(() => (document.querySelector("#next-step") ?? document.querySelector("#course-choice-title") ?? document.querySelector('a[href^="/trainings/"]'))?.scrollIntoView({ block: "center" }));
    if (shots.has(key) && name !== "small") await page.screenshot({ path: `look/${name}-${key}.jpg`, type: "jpeg", quality: 60 });
  }
  // The Menu button adds the other places and closes with Escape.
  await page.goto(base + "/about"); await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const more = await page.locator("#site-nav a:visible").allTextContents();
  const focused = await page.evaluate(() => document.activeElement?.textContent);
  await page.screenshot({ path: `look/${name}-menu-open.jpg`, type: "jpeg", quality: 60 });
  await page.keyboard.press("Escape");
  report.push({ size: name, key: "menu", more, focused, closed: await page.locator("#site-nav a:visible").count() === 0, back: await page.evaluate(() => document.activeElement?.textContent) });
  await context.close();
}
// Course list: one row a training, and every version still listed for a role and in a search.
const text = async path => (await fetch(base + path, { headers: { cookie: "__session=welcomed" } })).text();
const versions = html => (html.match(/href="\/r\/training-[a-z-]+"/g) ?? []).length;
const team = (await text("/learn?outcome=team-culture&browse=all")).replace(/<!-- -->/g, "");
report.push({ key: "course rows", team: versions(team), rows: (team.match(/href="\/trainings\/[a-z-]+"/g) ?? []), pill: team.match(/[^<>]{0,40}job families[^<>]{0,40}/g)?.slice(0, 4), search: versions(await text("/learn?q=Cultural+Humility&browse=all")) });
// The owner's quality page, with a sign-in that exists only on this machine.
const value = `${Buffer.from("owner").toString("base64url")}.${Date.now() + 3600_000}`;
const cookie = `pac_owner=${value}.${createHmac("sha256", process.env.SESSION_SECRET).update(value).digest("hex")}`;
const signedOut = await fetch(base + "/manage/quality", { redirect: "manual" });
const owner = await browser.newContext({ viewport: { width: 1200, height: 1000 }, extraHTTPHeaders: { cookie } });
const page = await owner.newPage();
const quality = await page.goto(base + "/manage/quality");
const section = page.locator("section", { hasText: "Review and approval" }).last();
report.push({ key: "quality", signedOut: signedOut.status, to: signedOut.headers.get("location"), signedIn: quality.status(), panel: (await section.innerText().catch(() => "missing")).slice(0, 1500) });
await section.screenshot({ path: "look/quality.jpg", type: "jpeg", quality: 55 }).catch(() => {});
const leak = []; for (const path of ["/", "/r/working-with-an-interpreter", "/library?q=interpreter", "/api/search?q=interpreter"]) if (/editorial_steps|Approved on|Reviewed on/.test(await text(path))) leak.push(path);
report.push({ key: "leak", leak });
await browser.close();
writeFileSync("look/report.json", JSON.stringify({ unit, problems, report }, null, 1));
console.log("PROBLEMS", problems.length); for (const p of problems.slice(0, 80)) console.log("-", p);
for (const r of report.filter(r => !r.size || r.key === "menu" || r.next || r.choice)) console.log(JSON.stringify(r));
for (const r of report.filter(r => r.size && r.key === "about")) console.log(JSON.stringify({ size: r.size, rows: r.rows, header: r.header, tint: r.tint, font: r.font }));

// Small copies in the log, so the pictures can be read where files cannot be downloaded.
for (const file of readdirSync("look").filter(f => /^(desktop|phone|narrow-(about|interpreter)|quality)/.test(f) && f.endsWith(".jpg"))) {
  const data = readFileSync(`look/${file}`).toString("base64");
  for (let i = 0; i * 8000 < data.length; i++) console.log(`IMG ${file} ${i} ${data.slice(i * 8000, (i + 1) * 8000)}`);
}
