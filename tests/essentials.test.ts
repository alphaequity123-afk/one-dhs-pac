import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { portablePath, render } from "../lib/essentials/render";
import { agencyDirectory, navigation, paths, views } from "../lib/essentials/content";
import { situations } from "../lib/essentials/application";
import { AREAS } from "../lib/workforce/areas";
import { WORKPLACE_PRACTICES } from "../lib/workplace-practice/practices";
import { JOB_FAMILIES } from "../lib/workforce/matrix";
import topics from "../data/discovery/topics.json";
import briefs from "../data/blocks/ref-community-briefs.json";
import { byUnit, unitId } from "../lib/unit";

/** The application this run is for. The compact pages are fixed when the application is built, so each run checks one. */
const UNIT = unitId();
const dsd = UNIT === "dsd";

const communities = briefs.items.map((c) => ({
  title: c.title,
  id: c.id.replace(/^community-/, ""),
}));
const pages = views.map((v) => render(v, { communities, available: true }));
afterEach(() => vi.unstubAllEnvs());
describe.runIf(dsd)("One DSD Essentials", () => {
  it("opens the program at the root in the preview and the server build", () => {
    expect(portablePath("home")).toBe("/");
    expect(portablePath("inside")).toBe("/inside.html");
    for (const portable of [true, false]) {
      const home = render("home", { portable });
      const visible = home.split("</main>")[0];
      expect(visible).toContain("<h1>People, Access and Culture</h1>");
      expect(visible).toContain('href="/" aria-current="page">Home');
      // Owner, 2026-12-21: celebration belongs on the landing page too, so Amplify Equity has a card in the top row.
      expect(visible).toContain('<p class="tile-section">Amplify Equity</p>');
      expect(visible).toContain("Find help by task");
      expect(visible.indexOf("What’s here for you")).toBeLessThan(
        visible.indexOf("What are you working on?"),
      );
      expect([...visible.matchAll(/<p class="tile-section">([^<]+)<\/p>/g)].map(m => m[1]))
        .toEqual(["Leadership", "Amplify Equity", "Communities", "Your work", "Learn", "Workplace", "Practice", "Begin with equity"]);
      for (const view of views) {
        const page = render(view, { portable });
        expect(page).toContain('href="/" class="brand"');
        expect(page).toMatch(/<a href="\/"(?: aria-current="page")?>Home<\/a>/);
      }
    }
  });
  it("keeps employee engagement under Workplace with working links back to the program", () => {
    const workplace = render("workplace", { portable: true }).split("</main>")[0];
    expect(workplace).toContain('href="/amplify.html">Amplify Equity');
    const engagement = render("amplify", { portable: true }).split("</main>")[0];
    expect(engagement).toContain("employee engagement space");
    expect(engagement).toContain('class="primary" href="/inside.html"');
    const inside = render("inside", { portable: true });
    expect(inside).toContain('href="/amplify.html">Amplify Equity');
    expect(inside).toContain('aria-current="true">Workplace');
    expect(inside).toContain('id="idea-form"');
  });
  it("includes all department areas and the five equity values", () => {
    const areaPage = render("areas");
    for (const area of AREAS)
      expect(areaPage).toContain(agencyDirectory + "/" + area.id);
    const start = render("start");
    for (const value of ["Dignity", "Fairness", "Access", "Belonging", "Accountability"])
      expect(start).toContain("<summary>" + value);
  });
});

describe.skipIf(dsd)("One DHS Essentials", () => {
  it("preserves the agency directory and equity values", () => {
    const areas = render("areas");
    for (const area of AREAS) expect(areas).toContain('href="/areas/' + area.id + '"');
    const start = render("start");
    for (const value of ["Dignity", "Access", "Fairness", "Belonging", "Accountability"])
      expect(start).toContain(value);
    expect(render("home", { portable: true })).toContain("https://dhs.peopleaccessculture.com");
  });
  it("offers the step-by-step demonstrations from every page's recordings", () => {
    for (const page of pages) expect(page).toContain('href="/user-guide#demonstrations-title"');
  });
});

describe("Essentials on both applications", () => {
  it("name only the application they belong to in the header, title and footer", () => {
    const { short, other } = byUnit({ dsd: { short: "One DSD", other: "One DHS" }, dhs: { short: "One DHS", other: "One DSD" } });
    for (const page of pages) {
      expect(page).toContain(`<span><b>${short}</b>People, Access and Culture</span>`);
      expect(page).toMatch(new RegExp(`<title>[^<]*${short} People, Access and Culture</title>`));
      expect(page).toContain(`<footer><div class="wrap"><div class="footer-row"><strong>${short} `);
      expect(page).toContain(`data-program="${UNIT}"`);
      expect(page).not.toContain(`<b>${other}</b>`);
    }
  });
  it("keeps the directory complete, including Tribal Nations, and the practice choices intact", () => {
    const places = render("communities", { communities });
    for (const c of communities)
      expect(places).toContain("/minnesota-communities/" + c.id);
    expect(places).toContain("Office of Indian Affairs");
    const subjects = render("topics");
    for (const topic of topics)
      expect(subjects).toContain("/topics/" + topic.id);
    const work = render("work");
    for (const job of JOB_FAMILIES)
      expect(work).toContain("/work?family=" + job.id);
    const practice = render("practice");
    for (const item of WORKPLACE_PRACTICES) {
      expect(practice).toContain('id="' + item.id + '"');
      for (const choice of item.choices)
        expect(practice).toContain(
          choice.feedback.slice(0, 24).split(/["'&<>]/)[0],
        );
    }
    // The page also carries the Practice a decision situations added on December 20, 2026
    // (lib/essentials/application.ts), each with its own responses.
    for (const situation of situations(dsd)) {
      expect(practice).toContain('id="pac-try-' + situation.id + '"');
      expect(practice).toContain('name="response-' + situation.id + '"');
    }
    expect(practice.match(/class="choice"/g)).toHaveLength(
      WORKPLACE_PRACTICES.flatMap((p) => p.choices).length +
        situations(dsd).flatMap((s) => s.choices).length,
    );
  });
  it("renders actual updates safely and keeps unpublished sections out of the page", () => {
    expect(render("inside")).not.toMatch(
      /You said, we heard|What’s happening in DSD/,
    );
    const html = render("inside", {
      updates: [{ id: 1, title: "Notice", summary: "<script>bad()</script>" }],
      cards: [
        {
          id: "wins",
          title: "Team wins",
          label: "News",
          items: [
            { title: "Story", text: "Story body", href: "javascript:alert(1)" },
          ],
        },
      ],
    });
    expect(html).toContain("You said, we heard");
    expect(html).toContain("Team wins");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toMatch(/<script>bad|javascript:/);
  });
  it("separates the portable preview from native submissions and owner controls", () => {
    const preview = render("inside", { portable: true });
    expect(preview).toContain("Open live form");
    expect(preview).not.toMatch(/Send for review|\/manage|id="feedback-form"/);
    const active = render("inside", { available: true, owner: true });
    expect(active).toContain('href="/manage"');
    expect(active).toContain("Send for review");
    expect(active).toContain("anonymity cannot be guaranteed");
    expect(active).toContain('id="feedback-form"');
  });
  it("keeps video and audio reachable from every compact page", () => {
    for (const page of pages) {
      expect(page).toContain('data-open="recordings"');
      expect(page).toContain('<dialog id="recordings"');
      for (const path of [
        "/audio-library",
        "/trainings/psychological-safety",
        "/trainings/cultural-humility",
        "/trainings/assertive-communication",
        "/learn/equity-in-practice",
        "/learn/leadership?full=1#style-courses",
      ])
        expect(page).toContain(`href="${path}"`);
      // The avatar videos are retired (owner, 2026-12-20): the menu no longer offers them.
      expect(page).not.toMatch(/welcome video|video tour/i);
    }
  });
  it("keeps all pages directly accessible and assets local", () => {
    for (const [i, html] of pages.entries()) {
      expect(html.match(/<h1>/g)).toHaveLength(1);
      const full = dsd && views[i] === "areas" ? agencyDirectory
        : !dsd && views[i] === "communities" ? "/library?collection=minnesota-communities"
          : paths[views[i]] + "?full=1";
      expect(html).toContain('href="' + full + '">Full page');
      expect(html).toContain('href="#main"');
      expect(html).not.toContain('href="undefined"');
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((x) => x[1]);
      expect(new Set(ids).size).toBe(ids.length);
      for (const [, id] of html.matchAll(/href="#([^"]+)"/g))
        expect(ids).toContain(id);
      for (const [, asset] of html.matchAll(
        /(?:href|src)="(\/essentials\/[^"]+)"/g,
      ))
        expect(existsSync("public" + asset)).toBe(true);
      // Photos offer widths up to 4K, and every listed width must exist.
      for (const [, set] of html.matchAll(/srcset="([^"]+)"/g))
        for (const entry of set.split(",")) {
          const [asset] = entry.trim().split(/\s+/);
          // A picture offered through the image resizer names its source file; that file must exist, at a width the resizer accepts.
          const resized = /^\/_next\/image\?url=([^&]+)&amp;w=(\d+)&amp;q=75$/.exec(asset);
          if (resized) expect([640, 750, 828, 1080, 1200, 1920, 2048, 3840]).toContain(Number(resized[2]));
          expect(existsSync("public" + (resized ? decodeURIComponent(resized[1]) : asset))).toBe(true);
        }
      for (const [, set] of html.matchAll(/srcset="(\/essentials\/[^"]+\.avif[^"]*)"/g))
        expect(set).toMatch(/ 3840w$/);
    }
    const compactScript = readFileSync("public/essentials/app.js", "utf8");
    expect(compactScript).not.toMatch(/sendBeacon|innerHTML/);
    // The one thing kept: the page a person leaves for Ask, in this tab only, as the full pages keep it.
    expect([...compactScript.matchAll(/sessionStorage\.setItem\(([^,]+),/g)].map(match => match[1])).toEqual(['"ask-last-screen"']);
  });
  it("only rewrites clean hub requests, keeping the full views and other entry points", async () => {
    const rewrite = async (path: string, headers?: HeadersInit) =>
      (
        await proxy(new NextRequest("https://example.org" + path, { headers }))
      ).headers.get("x-middleware-rewrite");
    vi.stubEnv("PAC_UNIT", UNIT);
    for (const key of views)
      expect(await rewrite(paths[key])).toBe(
        "https://example.org/essentials/" + key,
      );
    for (const path of [
      "/?full=1",
      // One DSD sends /areas on to Begin with equity (next.config.ts); on One DHS it is the directory's own address.
      ...(dsd ? ["/areas"] : ["/across-dhs"]),
      "/start?full=1",
      "/library?q=access",
      "/learn?view=role",
      "/work?family=executive",
      "/ask",
      "/manage",
      "/api/inside-dsd/ideas",
      "/topics/communication",
    ])
      expect(await rewrite(path)).toBeNull();
    expect(await rewrite(paths.inside, { rsc: "1" })).toBeNull();
    // In production Next.js removes the "rsc" header before the proxy runs: the router's prefetch and navigation
    // requests are told apart by the browser's fetch metadata. They get an empty reply that ends at once, instead
    // of a compact page's HTML that the router never reads (which kept /ask from ever going quiet).
    const routerRequests: Array<Record<string, string>> = [{ "sec-fetch-dest": "empty", "next-url": "/ask" }, { "sec-fetch-dest": "empty" }, { "next-router-prefetch": "1" }];
    for (const router of routerRequests) {
      const reply = await proxy(new NextRequest("https://example.org" + paths.inside, { headers: router }));
      expect(reply.status).toBe(204);
      expect(reply.headers.get("x-middleware-rewrite")).toBeNull();
    }
    expect(await rewrite(paths.inside, { "sec-fetch-dest": "document", accept: "text/html" })).toBe("https://example.org/essentials/inside");
    for (const path of [
      "/audio-library",
      "/media/cultural-humility/v3/video.mp4",
      "/videos/introduction/lesson.mp4",
      "/guide-videos/one-dhs-workflows.vtt",
      "/audio/anti-racism-public-service.mp3",
      "/walkthrough",
      "/user-guide",
      "/api/ask/speak",
    ])
      expect(await rewrite(path)).toBeNull();
    vi.stubEnv("PAC_ESSENTIALS", "off");
    for (const key of views) expect(await rewrite(paths[key])).toBeNull();
  });
});

it("labels every control on the compact pages in words, with no icons (owner, 2026-12-20)", () => {
  for (const view of views) {
    const page = render(view, { communities, available: true });
    expect(page).not.toContain("<svg");
    expect(page).not.toMatch(/class="[^"]*\bicon\b/);
    expect(page).not.toMatch(/[\u00d7\u2190-\u21ff\u2300-\u23ff\u25a0-\u27bf]/);
    // Dialogs close with a button that says Close.
    expect(page).toContain('<form method="dialog"><button class="text-button">Close</button></form>');
    expect(page).toContain('aria-haspopup="dialog">Watch and listen</a>');
    expect(page).toMatch(/<a class="primary" href="[^"]+">Review in Ask<\/a>/);
    // Each call to action is its words alone.
    expect(page).toMatch(/<a class="primary" href="[^"]+"(?: data-open="idea" aria-haspopup="dialog")?>[A-Z][^<]+<\/a>/);
  }
  const learn = render("learn");
  expect(learn).toContain('class="saved-link">Saved<span id="saved-count"></span></button>');
  expect(learn).toMatch(/<button class="pin text-button" aria-pressed="false" data-save="[^"]+" data-label="Learn by role" aria-label="Save Learn by role">Save<\/button>/);
  expect(learn).toContain("Select Save on a resource to find it here.");
  // Situations and values open with the browser's own disclosure marker.
  expect(render("practice")).toMatch(/<details id="[^"]+" name="practice">\s*<summary>[^<]+<\/summary>/);
  expect(render("start")).toContain("<summary>Dignity</summary>");
  // Home shows the approved team photograph; the welcome video is retired (owner, 2026-12-20).
  const home = render("home");
  expect(home).toContain('<img class="team-photo" src="/_next/image?url=%2Fimages%2Fhome%2Fpeople-access-culture-hero-team-4k.jpg&amp;w=1200&amp;q=75"');
  expect(home).not.toMatch(/one-dsd-welcome|This is an avatar|close-video|data-open="transcript"/);
  expect(home).toContain('<a href="/program-introduction">Read the introduction</a>');
  const css = readFileSync(new URL("../public/essentials/style.css", import.meta.url), "utf8");
  expect(css).not.toMatch(/\.icon\b/);
  expect(css).not.toMatch(/\.round\b/);
  expect(css).not.toMatch(/summary[^{]*\{[^}]*list-style:\s*none/);
  const script = readFileSync(new URL("../public/essentials/app.js", import.meta.url), "utf8");
  expect(script).toContain('pin.textContent = kept ? "Saved" : "Save";');
  expect(script).toContain('pin.setAttribute("aria-label", (kept ? "Saved " : "Save ") + pin.dataset.label);');
});

it("keeps the full landing image, round header controls and credit on the compact pages", () => {
  // The landing image is the same approved picture. A phone is sent a copy sized for its screen; large screens get the full size.
  const home = render("home");
  expect(home).toContain('class="team-photo" src="/_next/image?url=%2Fimages%2Fhome%2Fpeople-access-culture-hero-team-4k.jpg&amp;w=1200&amp;q=75"');
  expect(home).toContain("people-access-culture-hero-team-4k.jpg&amp;w=640&amp;q=75 640w");
  expect(home).toContain("people-access-culture-hero-team-4k.jpg&amp;w=3840&amp;q=75 3840w");
  expect(home).toContain('sizes="(max-width: 820px) 100vw, 60vw" width="3840" height="2560" fetchpriority="high"');
  expect(home).not.toContain('src="/images/home/people-access-culture-hero-team-4k.jpg"');
  expect(render("home", { portable: true })).toContain('class="team-photo" src="/images/home/people-access-culture-hero-team-4k.jpg"');
  expect(render("home")).toContain("A place to learn, practice and act.");
  expect(render("home")).not.toContain("A place to learn, plan and act.");
  for (const view of views) {
    const page = render(view);
    expect(page).toContain('class="tool ask-link"');
    expect(page).toContain('class="tool" data-open="search"');
    expect(page).toContain('aria-controls="program-menu"');
    expect(page).toContain('<dialog id="program-menu"');
    // Owner rule (2026-12-20): the program owner's name is on no page.
    expect(page).not.toMatch(/Gary|Banks|Equity and Inclusion Operations Consultant/);
  }
});

it("lays the nine navigation links out in even rows on narrow screens (finish pass, 2026-12-20)", () => {
  expect(navigation).toHaveLength(9);
  const css = readFileSync(new URL("../public/essentials/style.css", import.meta.url), "utf8");
  // Phones: three by three. The earlier placement of the last two links left "Communities" alone on a fourth row.
  expect(css).toContain("grid-template-columns: 0.88fr 1fr 1.22fr;");
  expect(css).not.toMatch(/\.nav a:nth-last-child/);
  // Small tablets: five and four.
  expect(css).toContain("grid-template-columns: repeat(5, minmax(0, 1fr));");
});
