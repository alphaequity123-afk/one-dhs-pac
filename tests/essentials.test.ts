import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { portablePath, render } from "../lib/essentials/render";
import { agencyDirectory, paths, views } from "../lib/essentials/content";
import { paths as dhsPaths, views as dhsViews } from "../lib/essentials/dhs/content";
import { AREAS } from "../lib/workforce/areas";
import { WORKPLACE_PRACTICES } from "../lib/workplace-practice/practices";
import { JOB_FAMILIES } from "../lib/workforce/matrix";
import topics from "../data/discovery/topics.json";
import briefs from "../data/blocks/ref-community-briefs.json";

const communities = briefs.items.map((c) => ({
  title: c.title,
  id: c.id.replace(/^community-/, ""),
}));
const pages = views.map((v) => render(v, { communities, available: true }));
afterEach(() => vi.unstubAllEnvs());
describe("One DSD Essentials", () => {
  it("keeps presenter credits consistent across the welcome players, guide and practice clip", () => {
    const welcome = readFileSync("components/dsd-welcome-video.tsx", "utf8");
    const practice = readFileSync("public/dsd-equity-practice.html", "utf8");
    const guide = readFileSync("components/equity-toolkit/guide-narration.tsx", "utf8");
    expect(welcome).toContain("presented by Gary Banks, Equity Consultant");
    expect(welcome).toContain("/images/video-posters/walkthrough-dsd.upscaled-4k.webp");
    expect(existsSync("public/images/home/one-dsd-walkthrough-title.png")).toBe(false);
    expect(practice).toContain("Gary Banks · Equity Consultant");
    for (const copy of [welcome, practice, guide, render("home"), render("home", { portable: true })])
      expect(copy).not.toMatch(/\bavatar\b|digital[ -]twin/i);
  });

  it("opens the program at the root in the preview and the server build", () => {
    expect(portablePath("home")).toBe("/");
    expect(portablePath("inside")).toBe("/inside.html");
    for (const portable of [true, false]) {
      const home = render("home", { portable });
      const visible = home.split("</main>")[0];
      expect(visible).toContain("<h1>People, Access and Culture</h1>");
      expect(visible).toContain('href="/" aria-current="page">Home');
      expect(visible).not.toMatch(/Inside DSD|Amplify Equity|Share an idea/);
      expect(visible).toContain("Find help by task");
      expect(visible.indexOf("Explore One DSD")).toBeLessThan(
        visible.indexOf("What are you working on?"),
      );
      expect([...visible.matchAll(/<h3><a [^>]+>([^<]+)<\/a>/g)].map(m => m[1]))
        .toEqual(["Your work", "Across DHS", "Learn", "Begin with equity"]);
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
    expect(practice.match(/class="choice"/g)).toHaveLength(
      WORKPLACE_PRACTICES.flatMap((p) => p.choices).length,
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
        "/#welcome-film",
        "/walkthrough",
      ])
        expect(page).toContain(`href="${path}"`);
    }
  });
  it("keeps all pages directly accessible and assets local", () => {
    for (const [i, html] of pages.entries()) {
      expect(html.match(/<h1>/g)).toHaveLength(1);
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
        expect(existsSync("public" + new URL(asset, "https://test.local").pathname)).toBe(true);
      // Photos offer widths up to 4K, and every listed width must exist.
      for (const [, set] of html.matchAll(/srcset="([^"]+)"/g))
        for (const entry of set.split(",")) {
          const [asset] = entry.trim().split(/\s+/);
          expect(existsSync("public" + asset)).toBe(true);
        }
      for (const [, set] of html.matchAll(/srcset="(\/essentials\/[^"]+\.avif[^"]*)"/g))
        expect(set).toMatch(/ 3840w$/);
    }
    expect(readFileSync("public/essentials/app.js", "utf8")).not.toMatch(
      /sendBeacon|sessionStorage.setItem|innerHTML/,
    );
  });
  it("keeps all DSD hubs on the same page for direct visits and client navigation", async () => {
    const rewrite = async (path: string, headers?: HeadersInit) =>
      (
        await proxy(new NextRequest("https://example.org" + path, { headers }))
      ).headers.get("x-middleware-rewrite");
    vi.stubEnv("PAC_UNIT", "dsd");
    for (const key of views) {
      expect(await rewrite(paths[key])).toBeNull();
      expect(await rewrite(paths[key], { rsc: "1" })).toBeNull();
      const old = await proxy(new NextRequest("https://example.org/essentials/" + key + "?q=test"));
      expect(new URL(old.headers.get("location")!).pathname).toBe(paths[key]);
      expect(new URL(old.headers.get("location")!).search).toBe("?q=test");
    }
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
    // One codebase, two units: One DHS keeps its compact hub pages (lib/essentials/dhs), as on the live One DHS site.
    vi.stubEnv("PAC_UNIT", "dhs");
    for (const key of dhsViews)
      expect(new URL(await rewrite(dhsPaths[key]) ?? "https://x/").pathname).toBe("/essentials/" + key);
    expect(await rewrite("/?full=1")).toBeNull();
    expect(await rewrite(dhsPaths.learn, { rsc: "1" })).toBeNull();
  });
});

it("keeps the full landing image, circular utilities and credit on the compact pages", () => {
  expect(render("home")).toContain("/images/home/people-access-culture-hero-team-4k.jpg");
  expect(render("home")).toContain("A place to learn, plan and act.");
  for (const view of views) {
    const page = render(view);
    expect(page).toContain('class="tool ask-link"');
    expect(page).toContain('class="tool" data-open="search"');
    expect(page).toContain('aria-controls="program-menu"');
    expect(page).toContain('<dialog id="program-menu"');
    expect(page).toContain("Gary Banks, Equity and Inclusion Operations Consultant");
    expect(page).not.toContain("Property of Gary Banks");
  }
});

describe("One DHS compact hubs in the unified build", () => {
  it("renders every One DHS hub with its own styles and the One DHS name", async () => {
    const { render: dhsRender } = await import("../lib/essentials/dhs/render");
    for (const key of dhsViews) {
      const page = dhsRender(key, { available: true });
      expect(page).toContain("/essentials/dhs/style.css");
      expect(page).toContain("/essentials/dhs/app.js");
      expect(page).toMatch(/One DHS/);
    }
  });
});
