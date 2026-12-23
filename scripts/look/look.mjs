import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
const unit = process.env.PAC_UNIT, base = "http://localhost:3000";
mkdirSync("look", { recursive: true });
const WANT = "Home|Learn|Practice|Your work|Across DHS|Leadership|Workplace|Communities|Topics A–Z";
const dsd = unit === "dsd";
const paths = ["/", "/learn", "/learn?browse=all&page=1", "/learn?outcome=team-culture&browse=all", "/work", "/work?role=supervisor", dsd ? "/minnesota-communities" : "/community-briefs", dsd ? "/across-dhs" : "/areas", "/areas/dsd",
  "/library", "/library?q=get%20an%20interpreter", "/topics", "/topics/disability-and-access", "/support", "/support/right-person", "/support/directory/employee-accommodation", "/user-guide", "/about", "/ask", "/start", "/site-map", "/glossary", "/audio-library", "/calendar", "/personal-settings",
  "/minnesota-communities/calendar?year=2027&month=3&day=9", "/learn/leadership", "/learn/leadership/leading-for-equity", "/learn/leadership/team-kits", "/one-dsd/workplace", "/one-dsd/workplace/practice", "/one-dsd/workplace/practice-together", "/one-dsd/workplace/project-practice",
  "/hcbs", "/hcbs/equity-questions", "/hcbs/waiver-reimagine", "/onboarding", "/research-and-evidence", "/approaches-and-impact", "/dhs-updates", "/equity-review", "/practice/plain-language", "/community-outreach", "/community-outreach/organizations?community=somali",
  "/r/working-with-an-interpreter", "/r/working-with-an-interpreter--who-is-in-the-room", "/r/community-somali", "/r/community-tribal-nations", "/r/community-african-american", "/r/community-access-for-disability-inclusion-waiver-policy-summary", "/r/developmental-disabilities-waiver-policy-summary",
  "/r/dc-s83-requesting-a-reasonable-accommodation", "/r/from-noticing-to-shifting", "/r/language-access-plan", "/r/dhs-equity-analysis-toolkit", "/r/hennepin-county-agency-for-disability-services", "/r/manual-companion-cm", "/r/cultural-calendar-nic-zapko-day", "/r/ic-c01", "/trainings/cultural-humility", "/learn/equity-toolkit", ...(dsd ? ["/learn/community-stories", "/learn/equity-in-practice/course"] : [])];
const shots = { "/r/working-with-an-interpreter": "interpreter", "/r/community-access-for-disability-inclusion-waiver-policy-summary": "cadi", "/about": "about", "/hcbs": "hcbs", "/user-guide": "guide", "/audio-library": "audio", "/r/community-somali": "somali", "/one-dsd/workplace": "workplace" };
// Scroll bars take up room here, as they do in Windows browsers.
const browser = await chromium.launch({ channel: "chrome", ignoreDefaultArgs: ["--hide-scrollbars"] });
const problems = [], status = {}; let measured = 0, bar = 0, banded = new Set();
for (const width of [1440, 1190, 1100, 850, 800, 760, 700, 620, 600, 560, 500, 480, 390, 330]) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.addCookies([{ name: "__session", value: "welcomed=1", url: base }]);
  const page = await context.newPage();
  for (const path of paths) {
    const answer = await page.goto(base + path, { waitUntil: "load" }).catch(() => null);
    await page.waitForTimeout(120);
    const s = await page.evaluate(() => {
      const root = document.documentElement, box = e => e?.getBoundingClientRect();
      scrollTo(200, 0); const slid = Math.round(scrollX); scrollTo(0, 0);
      const words = [...document.querySelectorAll("header .brand *")].flatMap(e => [...e.childNodes]).filter(n => n.nodeType === 3 && n.data.trim() && n.parentElement.checkVisibility()).flatMap(n => { const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()]; }), buttons = [...document.querySelectorAll("header .utilities > *, header .tools > *")].filter(e => e.checkVisibility()).map(box);
      const under = Math.max(0, ...words.flatMap(w => buttons.map(b => Math.min(w.bottom, b.bottom) - Math.max(w.top, b.top) > 1 ? Math.min(w.right, b.right) - Math.max(w.left, b.left) : 0)));
      const off = buttons.filter(b => b.right > root.clientWidth + 1 || b.left < -1).length;
      const band = document.querySelector("main .pac-band"), b = box(band), h = box(band?.querySelector("h1")), shell = band?.closest(".shell");
      const text = shell ? box(shell).left + parseFloat(getComputedStyle(shell).paddingLeft) : null;
      return { slid, bar: innerWidth - root.clientWidth, under: Math.round(under), off, menu: [...document.querySelectorAll('header [aria-label="Main navigation"] a')].map(a => a.textContent.trim()).join("|"),
        band: Boolean(band), short: b && !document.querySelector(".dhs-frame-body .pac-band--text-only") ? Math.round(Math.max(b.left, root.clientWidth - b.right)) : 0, title: h && text !== null ? Math.round(h.left - text) : 0 };
    });
    measured++; bar = Math.max(bar, s.bar); if (s.band) banded.add(path.split("?")[0]);
    if (answer?.status() !== 200) status[path] = answer?.status();
    const say = t => problems.push(`${width} ${path}: ${t}`);
    if (s.slid > 0) say(`slides ${s.slid}px sideways`);
    if (s.under > 1) say(`a button covers ${s.under}px of the name`);
    if (s.off) say("a header button is off the page");
    if (s.short > 1) say(`banner stops ${s.short}px short of the edge`);
    if (s.band && Math.abs(s.title) > 1) say(`title is ${s.title}px off the text below`);
    if (s.menu !== WANT && path !== "/learn/equity-toolkit") say("menu differs");
    if (shots[path] === "cadi" && width <= 600) console.log("CELL", width, JSON.stringify(await page.evaluate(() => { const out = []; for (const c of document.querySelectorAll("#next-step table :is(th, td)")) for (const n of c.childNodes) if (n.nodeType === 3) for (const m of n.data.matchAll(/[A-Za-z]{6,}/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); if (new Set([...r.getClientRects()].map(b => Math.round(b.top))).size > 1) out.push(m[0]); } return { broken: [...new Set(out)], size: getComputedStyle(document.querySelector("#next-step tbody td")).fontSize }; })));
    if (shots[path] && [1440, 600, 500, 390].includes(width)) {
      if (shots[path] === "cadi") await page.evaluate(() => document.querySelector("#next-step")?.scrollIntoView());
      await page.screenshot({ path: `look/${width}-${shots[path]}.jpg`, type: "jpeg", quality: 55 });
    }
  }
  await context.close();
}
await browser.close();
console.log("RESULT", process.env.VARIANT, unit, "measured", measured, "scroll bar", bar, "banner pages", banded.size, "not 200", JSON.stringify(status), "PROBLEMS", problems.length);
const kinds = {}; for (const p of problems) { const k = p.replace(/^\d+ \S+: /, "").replace(/-?\d+px/g, "Npx"); (kinds[k] ??= []).push(p); }
for (const [k, list] of Object.entries(kinds)) { console.log("KIND", k, list.length, "pages", new Set(list.map(l => l.split(" ")[1])).size, "widths", [...new Set(list.map(l => l.split(" ")[0]))].join(",")); for (const l of list.slice(0, process.env.VARIANT === "before" ? 6 : 60)) console.log("  -", l); }
if (process.env.VARIANT !== "before") for (const file of readdirSync("look").filter(f => f.endsWith(".jpg"))) {
  const data = readFileSync(`look/${file}`).toString("base64");
  for (let i = 0; i * 8000 < data.length; i++) console.log(`IMG ${file} ${i} ${data.slice(i * 8000, (i + 1) * 8000)}`);
}
