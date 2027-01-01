import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { portablePath, render } from "../lib/essentials/render";
import { agencyDirectory, navigation, paths, views } from "../lib/essentials/content";
import { situations } from "../lib/essentials/application";
import { AREAS } from "../lib/workforce/areas";
import { WORKPLACE_PRACTICES } from "../lib/workplace-practice/practices";
import { insidePhotos } from "../lib/essentials/inside-photos";
import { JOB_FAMILIES } from "../lib/workforce/matrix";
import topics from "../data/discovery/topics.json";
import briefs from "../data/blocks/ref-community-briefs.json";

const communities = briefs.items.map((c) => ({
  title: c.title,
  id: c.id.replace(/^community-/, ""),
}));
const pages = views.map((v) => render(v, { communities, available: true }));
afterEach(() => vi.unstubAllEnvs());
it("keeps four distinct scenes exclusive to the Inside DSD opening", () => {
  const hero = render("inside").split('class="inside-mosaic">')[1].split("</div>")[0];
  expect(hero.match(/<img /g)).toHaveLength(4);
  const otherPages = views.filter(view => view !== "inside").map(view => render(view)).join("");
  const files = new Set<string>();
  for (const { src, alt } of insidePhotos) {
    expect(hero).toContain('src="' + src + '"');
    expect(hero).toContain('alt="' + alt + '"');
    expect(otherPages).not.toContain(src);
    files.add(readFileSync("public" + src, "base64"));
  }
  expect(files.size).toBe(4);
});
describe("One DSD Essentials", () => {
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
      expect(visible.indexOf("What’s here for you")).toBeGreaterThan(
        visible.indexOf("What are you working on?"),
      );
      expect([...visible.matchAll(/<p class="tile-section">([^<]+)<\/p>/g)].map(m => m[1]))
        .toEqual(["Leadership", "Amplify Equity", "Communities", "Act", "Learn", "Workplace", "Practice", "Begin with equity"]);
      for (const view of views) {
        const page = render(view, { portable });
        expect(page).toContain('href="/" class="mn-brand"');
        expect(page).toMatch(/<a href="\/"(?: aria-current="page")?>Home<\/a>/);
      }
    }
  });
  it("keeps employee engagement under Workplace with working links back to the program", () => {
    const workplace = render("workplace", { portable: true }).split("</main>")[0];
    expect(workplace).toContain('href="/amplify.html">Amplify Equity');
    const engagement = render("amplify", { portable: true }).split("</main>")[0];
    expect(engagement).toContain("Start a book club");
    expect(engagement).toContain("/one-dsd/amplify/discussion");
    expect(engagement).toContain('class="primary" href="/inside.html"');
    const inside = render("inside", { portable: true });
    expect(inside).toContain('href="/amplify.html">Amplify Equity');
    expect(inside).toContain('aria-current="page">Inside DSD');
    expect(inside).toContain('href="https://dsd.peopleaccessculture.com/one-dsd/team"');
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
  it("keeps the directory complete, including the Tribal referral, and the practice choices intact", () => {
    const places = render("communities", { communities });
    for (const c of communities)
      expect(places).toContain("/minnesota-communities/" + c.id);
    expect(places).toContain("Office of Indian Policy or the ADSA Tribal Collective");
    expect(places).not.toContain("/minnesota-communities/tribal-nations");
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
    for (const situation of situations(true)) {
      expect(practice).toContain('id="pac-try-' + situation.id + '"');
      expect(practice).toContain('name="response-' + situation.id + '"');
    }
    expect(practice.match(/class="choice" name="(?:choice|response)-/g)).toHaveLength(
      WORKPLACE_PRACTICES.flatMap((p) => p.choices).length +
        situations(true).flatMap((s) => s.choices).length,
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
      expect(html.match(/<h1(?:\s[^>]*)?>/g)).toHaveLength(1);
      const full = views[i] === "areas" ? agencyDirectory : paths[views[i]] + "?full=1";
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
        expect(existsSync("public" + asset.split("?")[0])).toBe(true);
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
  it("only rewrites clean DSD hub requests, keeping the full views and other entry points", async () => {
    const rewrite = async (path: string, headers?: HeadersInit) =>
      (
        await proxy(new NextRequest("https://example.org" + path, { headers }))
      ).headers.get("x-middleware-rewrite");
    vi.stubEnv("PAC_UNIT", "dsd");
    for (const key of views)
      expect(await rewrite(paths[key])).toBe(
        "https://example.org/essentials/" + key,
      );
    for (const path of [
      "/?full=1",
      "/areas",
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
    vi.stubEnv("PAC_ESSENTIALS", "on");
    vi.stubEnv("PAC_UNIT", "dhs");
    for (const key of views) expect(await rewrite(paths[key])).toBeNull();
  });
});

it("labels every control on the compact pages in words, with no icons (owner, 2026-12-20)", () => {
  for (const view of views) {
    const page = render(view, { communities, available: true });
    expect(page.match(/<svg(?! aria-hidden="true")/g)).toBeNull();
    expect(page).toContain('aria-label="Submit search"');
    expect(page).not.toMatch(/[\u00d7\u2190-\u21ff\u2300-\u23ff\u25a0-\u27bf]/);
    // Dialogs close with a button that says Close.
    expect(page).toContain('<form method="dialog"><button class="text-button">Close</button></form>');
    expect(page).toContain("<span>Watch and listen</span></a>");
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
    expect(page).toContain('class="mn-ask"');
    expect(page).toContain('class="mn-tool" data-open="search"');
    expect(page).toContain('aria-controls="program-menu"');
    expect(page).toContain('<dialog id="program-menu"');
    // Owner rule (2026-12-20): the program owner's name is on no page.
    expect(page).not.toMatch(/Gary|Banks|Equity and Inclusion Operations Consultant/);
  }
});

it("keeps Inside DSD and the community directory directly accessible on small screens", () => {
  expect(navigation).toHaveLength(10);
  expect(navigation[1]).toEqual(["inside", "Inside DSD"]);
  const css = readFileSync(new URL("../public/essentials/style.css", import.meta.url), "utf8");
  expect(css).toContain(".nav a[href*=\"#directory\"]");
  // Small tablets use two rows of five.
  expect(css).toMatch(/\.mast \.nav\s*\{[^}]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/);
});

it("opens Communities at the hero and keeps the menu and home shortcuts to the directory", () => {
  const destination = 'href="' + paths.communities + '#directory"';
  for (const view of views) {
    const page = render(view);
    const nav = page.split('<nav aria-label="Main navigation">')[1].split("</nav>")[0];
    const menu = page.split('<dialog id="program-menu"')[1].split("</dialog>")[0];
    expect(nav).toContain('href="' + paths.communities + '#welcome"');
    expect(menu).toContain('href="' + paths.communities + '#welcome"');
    expect(menu).toContain(destination);
  }
  const home = render("home").split("<main")[1].split("</main>")[0];
  expect(home).toContain(destination);
  expect(render("communities", { communities })).toContain('id="directory" tabindex="-1"');
  const choices = render("inside").split('id="take-part"')[1].split("</section>")[0];
  for (const url of ["/one-dsd/team", paths.amplify, "/one-dsd/amplify/inside-item"]) {
    expect(choices).toContain('href="' + url + '"');
  }
});
