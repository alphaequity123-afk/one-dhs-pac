import { withStaffDestinations } from "../search/staff-destinations.ts";
import { compactSearchNotice } from "../search-notice.ts";
import { hubConnections, seeCase } from "../olmstead/connections.ts";
import communityFeatures from "../../data/featured-communities.json" with { type: "json" };
import collections from "../learning/learn-collections.json" with { type: "json" };
import agencyWelcome from "../../data/agency-welcome.json" with { type: "json" };
import { briefGoals } from "./brief-goals.ts";
import { insidePhotos } from "./inside-photos.ts";
import { application } from "./application.ts";
import { startDecision } from "./start-decision.ts";
import { posterUrl, resizedSet } from "../poster-image.ts";
import { picksThisWeek } from "./featured.ts";
import { goalsBand, goalsLine } from "./goals-band.ts";
import { fitText, whereThisFits } from "../program/where-this-fits.ts";
import { quickEntries } from "../search/best-bets.ts";

/** The unit this build of the header Search serves. */
const UNIT = "dhs";

/** The approved landing picture. A phone is sent a copy sized for its screen; the full 3840 pixels stay available to large screens. */
const TEAM_PHOTO = "/images/home/people-access-culture-hero-team-4k.jpg";
import {
  hubs,
  navigation,
  paths,
  questions,
  recordings,
  reference,
  viewOf,
  views,
  type View,
} from "./content.ts";
import {
  insideDsdSections,
  type InsideUpdate,
  type InsideCard,
} from "../inside-dsd.ts";
import { WORKPLACE_PRACTICES } from "../workplace-practice/practices.ts";
import { AREAS } from "../workforce/areas.ts";
import { values } from "./values.ts";
import { JOB_FAMILIES } from "../workforce/matrix.ts";
import { feedbackTarget, FEEDBACK_CATEGORIES } from "../quality/model.ts";
import topics from "../../data/discovery/topics.json" with { type: "json" };

const esc = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const safe = (url: string) =>
  !/[\u0000-\u001f\\]/.test(url) && /^(?:\/(?![\/\\])|https:\/\/|#)/i.test(url)
    ? url
    : "#main";
// Photos are built from the 4K originals by scripts/essentials/assets.mjs.
// The browser picks the smallest width that stays sharp for the screen.
const widths = (base: string, first: number, list: number[]) =>
  list
    .map((w) => `/essentials/${w === first ? base : base + "-" + w}.avif ${w}w`)
    .join(", ");
const bannerSet = (image: string) =>
  widths(image, 888, [888, 1776, 2560, 3840]);
const tileSet = (image: string) =>
  widths(image + "-small", 400, [400, 800, 1600, 3840]);
export type Options = {
  pathways?: { id: string; title: string }[];
  portable?: boolean;
  available?: boolean;
  owner?: boolean;
  updates?: InsideUpdate[];
  cards?: InsideCard[];
  communities?: { id: string; title: string }[];
};
export const portablePath = (view: View) =>
  view === "home" ? "/" : "/" + view + ".html";
const original = "https://dhs.peopleaccessculture.com";
const practice =
  () => `<section id="situations" class="section"><h2>Choose a situation</h2>
 <div class="practice-list">${WORKPLACE_PRACTICES.map(
   (p) => `<details id="${p.id}" name="practice">
 <summary>${esc(p.subject)}</summary>
 <div class="case"><p>${esc(p.situation)}</p><h3>What would you do?</h3>
 ${p.choices.map((c) => `<details class="choice" name="choice-${p.id}"><summary>${esc(c.text)}</summary><p>${esc(c.feedback)}</p></details>`).join("")}
 <h3>Questions to try</h3><ul>${p.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>
 <h3>At work</h3><p>${esc(p.carry)}</p></div></details>`,
 ).join("")}</div></section>`;

export function render(view: View, options: Options = {}) {
  const {
    portable = false,
    available = false,
    owner = false,
    updates = [],
    communities = [],
  } = options;
  const hub = hubs[view],
    path = paths[view];
  const href = (url: string) => {
    const [destination, fragment] = url.split("#", 2);
    const key = viewOf(destination);
    return esc(
      portable && key
        ? portablePath(key) + (fragment ? "#" + fragment : "")
        : portable && url.startsWith("/")
          ? original + safe(url)
          : safe(url),
    );
  };
  const full = href(
    view === "communities"
      ? "/library?collection=minnesota-communities"
      : path + "?full=1",
  );
  const link = (label: string, url: string) =>
    `<a href="${href(url)}">${esc(label)}</a>`;
  const dialog = (id: string, title: string, body: string) =>
    `<dialog id="${id}" aria-labelledby="${id}-title"><div class="dialog-head"><h2 id="${id}-title">${esc(title)}</h2><form method="dialog"><button class="text-button">Close</button></form></div>${body}</dialog>`;
  const duration = Math.round(agencyWelcome.seconds);
  const length = Math.floor(duration / 60) + ":" + String(duration % 60).padStart(2, "0");
  const { happening, showHappening, showHeard } = insideDsdSections(
    updates,
    options.cards,
  );
  const news =
    view !== "inside"
      ? ""
      : `${showHappening ? `<section class="section" id="inside-news"><h2>What’s happening in DSD</h2>${happening.map((card) => `<article><h3>${esc(card.title)}</h3>${card.items.map((i) => `<h4>${i.href ? link(i.title, i.href) : esc(i.title)}</h4><p>${esc(i.text)}</p>`).join("")}</article>`).join("")}</section>` : ""}
 ${showHeard ? `<section class="section"><h2>You said, we heard</h2>${updates.map((u) => `<article><h3>${esc(u.title)}</h3><p>${esc(u.summary)}</p></article>`).join("")}</section>` : ""}`;
  const idea =
    view !== "inside"
      ? ""
      : dialog(
          "idea",
          "Share an idea",
          `<form id="idea-form" autocomplete="off" data-enabled="${available}" data-where-this-fits="${esc(fitText(whereThisFits("shared-win")))}">
 <label for="inside-idea">Your idea</label>
 <p class="note" id="privacy">Sharing is optional. Leave out names, contact information and identifying, client, case, health or personnel details. The site owner reviews ideas. Network and hosting logs may exist, so anonymity cannot be guaranteed.</p>
 <textarea id="inside-idea" autofocus rows="5" minlength="10" maxlength="3000" required aria-describedby="privacy count" placeholder="What would make our work better?"></textarea>
 <div class="note" id="count">10 to 3,000 characters</div>
 ${available ? '<button class="primary" type="submit">Send for review</button>' : `<p class="note">You can draft here. Copy your idea, then paste and submit it on the live Inside DSD page.</p><div class="flow"><button type="button" id="copy" class="primary">Copy idea</button><a href="${original + paths.inside}#inside-idea" target="_blank" rel="noopener noreferrer">Open live form (new tab)</a></div>`}
 <p role="status"></p></form>`,
        );
  const feedback = !feedbackTarget("page", path)
    ? ""
    : available
      ? dialog(
          "feedback-dialog",
          "Help improve this page",
          `<form id="feedback-form"><fieldset><legend>How did it work for you?</legend>${Object.entries(
            FEEDBACK_CATEGORIES,
          )
            .map(
              ([v, t]) =>
                `<label><input type="radio" name="category" value="${v}" required> ${esc(t)}</label>`,
            )
            .join(
              "",
            )}</fieldset><p class="note">Only the category and page reference are sent.</p><button class="primary">Send feedback</button><p role="status"></p></form>`,
        )
      : "";
  const directory =
    view === "topics" || view === "communities" || view === "areas";
  const officeLinks = AREAS.map((a) => [
    a.title,
    "/areas/" + a.id,
    a.id + " " + a.about,
  ]);
  const fiveValues =
    view === "start"
      ? `<section class="section" id="values"><h2>Five values to guide the work</h2><div class="practice-list">${values.map(([value, meaning, example]) => `<details><summary>${esc(value)}</summary><div class="case"><p>${esc(meaning)}</p><p>${esc(example)}</p></div></details>`).join("")}</div></section>`
      : "";
  const entries =
    view === "areas"
      ? officeLinks.slice()
      : view === "communities"
        ? communities.map((c) => [
            c.title,
            "/minnesota-communities/" + c.id,
            c.id,
          ])
        : topics.map((t) => [
            t.label,
            "/topics/" + t.id,
            [...t.aliases, ...t.terms.map((e) => e.term)].join(" "),
          ]);
  const privateText =
    "Leave out names, client, case, health and personnel details.";
  const rows = (data: readonly (readonly string[])[]) =>
    data
      .map(
        ([title, url, extra]) =>
          `<li data-key="${esc(extra || "")}">${link(title, url)}</li>`,
      )
      .join("");
  // Keep the task list reachable from the welcome without repeating the four features.
  const taskRows = (render: typeof rows, data: readonly (readonly string[])[]) =>
    `<ul class="rows">${render(data.slice(0, 8))}</ul>` +
    (data.length > 8 ? `<details class="more-rows"><summary>More things you can do</summary><ul class="rows">${render(data.slice(8))}</ul></details>` : "");
  // Keep all four agency entry points visible throughout the year.
  const sectionTiles = (offline: boolean | undefined) =>
    picksThisWeek("dhs")
      .map(({ name, image, pick }) => {
        const picture = pick.image
          ? `alt="${esc(pick.alt ?? "")}" ${offline ? `src="${esc(pick.image)}"` : `src="${esc(posterUrl(pick.image, 640))}" srcset="${esc(resizedSet(pick.image))}"`}`
          : `alt="" src="/essentials/${image}-small.avif" srcset="${tileSet(image)}"`;
        return `<article class="tile section-tile">
 <img ${picture} sizes="(max-width: 39rem) 92vw, (max-width: 66rem) 46vw, 23vw" loading="lazy" decoding="async" width="400" height="216">
 <button class="pin text-button" aria-pressed="false" data-save="${href(pick.href)}" data-label="${esc(pick.title)}" aria-label="Save ${esc(pick.title)}">Save</button>
 <div class="tile-body"><p class="tile-section">${esc(name)}</p><h3><a href="${href(pick.href)}">${esc(pick.title)}</a></h3><p>${esc(pick.short)}</p>${name === "Communities" ? link("Explore the featured briefs", paths.communities + "#directory") : name === "Leadership Development" ? link("Compare the styles", paths.leadership + "?full=1#style-courses") : ""}</div></article>`;
      })
      .join("");
  const accessPanel = view === "home" || view === "communities" || view === "practice" || view === "workplace"
    ? `<nav class="access-routes" aria-label="Language access and workplace support">
 <div>${link("Language access", "/access-and-support#language")}<span>Interpreters, translation and CLAS</span></div>
 <div>${link("Equal Opportunity and Access", "/access-and-support#equal")}<span>Affirmative action, accommodations and complaints</span></div>
 <div>${link("Office of Accessibility", "/access-and-support#digital")}<span>Accessible documents and digital services</span></div>
 <div>${link("Conflict and dispute resolution", "/access-and-support#conflict")}<span>MMB team support and the Office of Collaboration and Dispute Resolution</span></div>
 </nav>`
    : "";

  function directoryRows() {
    const sorted = entries.slice().sort(([a], [b]) => a.localeCompare(b));
    if (view !== "communities") return `<ul class="rows" id="entries">${rows(sorted)}</ul>`;
    const featured = (row: string[]) => Object.hasOwn(communityFeatures, row[2]);
    const primary = sorted.filter(featured);
    const other = sorted.filter(row => !featured(row));
    const mainLinks = primary.map(([title, url, id]) => {
      const data = communityFeatures[id as keyof typeof communityFeatures];
      return `<li data-key="${esc(id)}"><a href="${href(url)}"><strong>${esc(title)}</strong><span>${esc(data.reason)}</span></a></li>`;
    }).join("");
    return `<div id="entries">
      <div id="primary-briefs"><h3>Featured briefs</h3>
      <ul class="rows feature-rows">${mainLinks}</ul></div>
      ${other.length ? `<details id="more-briefs"><summary>${other.length} more community briefs</summary><ul class="rows">${rows(other)}</ul></details>` : ""}
    </div>`;
  }
  const catalog = view === "communities" ? `<section class="section" id="directory" tabindex="-1">
    <div class="community-search">
      <div><h2>Community briefs</h2><p>Search all ${entries.length} briefs or explore the featured communities.</p></div>
      <div class="community-input"><label for="filter">Find a community</label>
        <input id="filter" type="search" aria-describedby="filter-note" placeholder="Search by community name" autocomplete="off">
        <p class="note" id="filter-note">Leave out names and personal or case details.</p></div>
    </div>
    <p role="status" id="matches"></p>${directoryRows()}
    <p class="tribal-route">For guidance about Tribal Nations, contact the Office of Indian Policy or the ADSA Tribal Collective.</p>
  </section>` : directory
    ? `<section class="section" id="directory" tabindex="-1">
 <h2>${view === "areas" ? "Administrations, offices and divisions" : view === "topics" ? "Topics A–Z" : "Community briefs"}</h2>
 ${view === "areas" ? '<p class="note">Search by name or responsibility, such as housing, licensing or data practices.</p>' : link("Look up a term in the glossary", "/glossary")}
 <label for="filter">${view === "areas" ? "Find an area" : view === "topics" ? "Find a topic" : "Find a community"}</label><input id="filter" type="search" aria-describedby="filter-note" placeholder="${view === "areas" ? "Try housing" : view === "topics" ? "Try language access" : "Try Somali"}">
 <p class="note" id="filter-note">${privateText}</p><p role="status" id="matches"></p>
 ${directoryRows()}</section>`
    : "";
  const programs = hub.programs?.length
    ? `<section class="section" id="programs"><h2>Program areas</h2><p><a href="/program/model#decision-use">Work through a service or workplace decision</a></p><ul class="rows">${rows(hub.programs)}</ul></section>`
    : "";
  // "More ways in" (blueprint move 4): front doors that gather existing resources, listed under the cards.
  const waysIn = hub.waysIn?.length
    ? `<section class="section" id="ways-in"><h2>More ways in</h2><ul class="rows">${rows(hub.waysIn)}</ul></section>`
    : "";
  const programFinder = view === "work" && !portable ? `<section id="program-finder" class="section">
 <h2>Find a program or work situation</h2>
 <form method="get" action="/work/programs" style="display:flex;flex-wrap:wrap;align-items:end;gap:1rem">
 <label style="flex:1 1 16em;min-width:0">Related area<select name="group" style="display:block;width:100%;padding:.6em;font:inherit;border:1px solid #578096;background:white;border-radius:6px"><option value="">All areas</option>${AREAS.map(a=>'<option>'+esc(a.title)+'</option>').join("")}</select></label>
 <label style="flex:1 1 18em;min-width:0">Program, issue or measure<input name="q" type="search" maxlength="150" placeholder="Try CADI, retention or a delayed start" style="display:block;width:100%;padding:.6em;font:inherit;border:1px solid #578096;border-radius:6px"></label>
 <button type="submit" style="background:#14486c;color:white;font:inherit;padding:.62em 1em;border-radius:6px">Show results</button></form>
 <p><a href="/work/programs?show=programs">87 program areas</a> · <a href="/work/programs?show=situations">12 work situations</a> · <a href="/work/equity-data">Equity data and dashboards</a></p></section>` : "";
  const roles =
    view === "work"
      ? `<section class="section" id="roles"><h2>Choose a role</h2><ul class="rows">${rows(JOB_FAMILIES.map((f) => [f.title, "/work?family=" + f.id]))}</ul></section>`
      : "";
  const tasks =
    view === "home"
      ? `<section class="section" id="tasks" tabindex="-1"><h2>What are you working on?</h2>${taskRows(rows, [
            ["Apply Minnesota’s Olmstead Plan", "/olmstead"],
            ["Find a DHS program or partner", "/dsd-operations"],
            ["Follow a decision through to its outcome", "/program/model#decision-use"],
            ["Plan a community meeting", "/minnesota-communities/prepare"],
            ["Write a notice", "/practice/plain-language"],
            ["Support my team", paths.leadership],
            ["Review a decision for equity", "/learn/equity-toolkit#analysis-1"],
            ["Find learning for my role", paths.work],
            ["Ask a question", "/ask"],
            ["Start a new role", "/onboarding"],
            ["Read the full program introduction", "/program-introduction#introduction-help"],
            ["Find a planning tool", "/learn/tools"],
            ["Prepare for a conversation", "/culture-navigator"],
            ["Check the DHS Culture Calendar", "/calendar"],
            ["Find research and evidence", "/research-and-evidence"],
          ],
        )}</section>`
      : "";
  const library =
    view === "library"
      ? `<section class="section" id="library-search"><form method="get" action="${portable ? original : ""}/library" role="search">
 <label for="query">Search the full Library</label><div class="flow"><input id="query" name="q" type="search" required maxlength="180" aria-describedby="query-note"><button class="primary">Search</button></div><p class="note" id="query-note">${privateText}</p></form></section>`
      : "";
  const cardTiles = (items: typeof hub.cards) => items
   .map(
     ([title, description, url, image]) => `<article class="tile">
 <img alt="" src="/essentials/${image}-small.avif" srcset="${tileSet(image)}" sizes="(max-width: 39rem) 92vw, (max-width: 66rem) 46vw, 23vw" loading="lazy" decoding="async" width="400" height="216">
 <button class="pin text-button" aria-pressed="false" data-save="${href(url)}" data-label="${esc(title)}" aria-label="Save ${esc(title)}">Save</button>
 <div class="tile-body"><h3><a href="${href(url)}">${esc(title)}</a></h3><p>${esc(description)}</p></div></article>`,
   )
   .join("");
  // Keep the primary choices in the same card list used by search and Saved.
  const learningCards = hub.featured ?? [];
  const learnHome = view === "learn" ? `<section class="section" aria-labelledby="group">
    <div class="section-heading"><h2 id="group">${esc(hub.group)}</h2><button type="button" data-open="saved" class="saved-link">Saved<span id="saved-count"></span></button></div>
    <div class="tiles learning-start">${cardTiles(learningCards)}</div>
    <details class="section"><summary>Reflections and job aids (${collections.practices.length})</summary>
      <ul class="rows">${rows(collections.practices.map(p => [p.question, "/r/" + p.slug]))}</ul>
    </details>
    <details class="section"><summary>More courses and learning paths</summary>
      <div class="tiles">${cardTiles(hub.cards)}</div>
    </details>
    <details class="section"><summary>Practice with a workplace example</summary>
      ${guidedVideo(view, href(paths.communities), portable)}${application(view, false, href, esc)}
    </details>
  </section>` : "";
  const cards = hub.cards.length || view === "home"
    ? `<section class="section" aria-labelledby="group">
 <div class="section-heading"><h2 id="group">${hub.group}</h2><button type="button" data-open="saved" class="saved-link">Saved<span id="saved-count"></span></button></div>
 <div class="tiles">${view === "home" ? sectionTiles(portable) : cardTiles(hub.cards)}</div></section>${waysIn}`
    : "";
  const navPath = (key: View) => {
    if (key === "workplace") return "/learn/workplace-practice";
    if (key === "communities") return paths.communities + "#welcome";
    if (key === "leadership") return paths.leadership + "?full=1#leadership-overview";
    return paths[key];
  };
  const menu = dialog(
    "program-menu",
    "Menu",
    `<nav aria-label="Program"><ul class="results">${rows([
      ...navigation.map(([key, label]) => [label, navPath(key)]),
      ["Data", "/work/equity-data"],
      ["Browse the community briefs", paths.communities + "#directory"],
      ["Begin with equity", paths.start],
      ["Navigator", "/culture-navigator"],
      ["Audio library", "/audio-library"],
      ["Support", "/support"],
    ])}</ul></nav>`,
  );
  const media = dialog(
    "recordings",
    "Watch and listen",
    `<p class="note">Choose a recording or open a course for videos, audio and transcripts.</p><ul class="results">${rows(recordings)}</ul>`,
  );
  const resources = [
    ...views.map((k) => [hubs[k].title, navPath(k)]),
    ...views.flatMap((k) => [...(hubs[k].featured ?? []), ...hubs[k].cards].map(([title, , u]) => [title, u])),
    ...picksThisWeek("dhs").map(({pick}) => [pick.title, pick.href]),
    ...reference,
    ...recordings,
    ...officeLinks,
    ["Language access, LEP, translation, interpreters and CLAS", "/access-and-support#language"],
    ["Equal Opportunity and Access, EOAD, affirmative action, accommodations and reporting", "/access-and-support#equal"],
    ["Office of Accessibility and digital documents", "/access-and-support#digital"],
    ["Conflict resolution, EAP and the Office of Collaboration and Dispute Resolution", "/access-and-support#conflict"],
    ...topics.map((t) => [t.label, "/topics/" + t.id]),
    ...communities.map((c) => [c.title, "/minnesota-communities/" + c.id]),
  ];
  const unique = Array.from(
    new Map(resources.map(([title, url]) => [url, [title, url]])).values(),
  );
  // Best bets come first (data/search/best-bets.json): "CADI" or "waiver" finds the HCBS pages, "community briefs"
  // finds Minnesota Communities, and Enter on a page's exact name ("Culture Calendar") opens that page.
  const bets = withStaffDestinations(quickEntries(UNIT)).map((b) => b.href === paths.communities ? { ...b, href: navPath("communities") } : b);
  const betUrls = new Set(bets.map((b) => b.href));
  const quickRows =
    bets
      .map((b) => `<li data-key="${esc(b.key)}" data-exact="${esc(b.exact.join("|"))}">${link(b.title, b.href)}</li>`)
      .join("") + rows(unique.filter(([, url]) => !betUrls.has(url)));
  const search = dialog(
    "search",
    "Search One DHS",
    `<label for="find">Find a topic, resource or tool</label><input type="search" id="find" autofocus aria-describedby="hint" placeholder="Try meetings or equity"><p class="note" id="hint">${privateText}</p><p role="status" id="result-count"></p><ul class="results" id="results">${quickRows}</ul><a href="${href(paths.library)}" id="more-search" data-library="${portable ? original : ""}/library">Search the full Library</a>`,
  );
  const saved = dialog(
    "saved",
    "Saved resources",
    '<p class="note">Your choices stay in this browser.</p><p id="saved-empty">Select Save on a resource to find it here.</p><ul class="results" id="saved-list"></ul><p role="status"></p>',
  );
  const [cta, target] = hub.action;
  const communityWelcome = view === "communities" ? `<section class="community-welcome pac-guidance" id="welcome" aria-label="Welcome to Minnesota Communities">
    <div class="community-intro">
      <span class="community-label">${esc(hub.section)}</span>
      <h1>${esc(hub.title)}</h1>
      <p>A brief can help you prepare for a conversation. Start by asking the person what matters to them.</p>
      <div class="community-actions"><a class="primary" href="#directory">${cta}</a>${link("Language access", "/access-and-support#language")}</div>
    </div>
    ${guidedVideo(view, href(paths.communities), portable)}
  </section>` : "";
  const insideWelcome = view === "inside" ? `<section class="inside-welcome" aria-labelledby="inside-heading">
 <div class="wrap inside-grid">
  <div class="inside-copy">
   <h1 id="inside-heading">${esc(hub.title)}</h1>
   <p class="tagline">Find your place in One DSD.</p>
   <p>${esc(hub.lead)}</p>
   <div class="welcome-actions">
    <a class="primary" href="${full}#inside-idea" data-open="idea" aria-haspopup="dialog">${esc(cta)}</a>
    <a href="#take-part">Explore Inside DSD</a>
   </div>
  </div>
  <div class="inside-mosaic">${insidePhotos.map(({ src, width, height, alt }) =>
    `<img src="${src}" ${portable ? "" : `srcset="${esc(resizedSet(src))}" sizes="(max-width: 61.99rem) 48vw, 28vw"`} width="${width}" height="${height}" alt="${esc(alt)}">`).join("")}</div>
 </div>
</section>
<section class="wrap section" id="take-part" tabindex="-1" aria-labelledby="take-part-title">
 <h2 id="take-part-title">Where would you like to start?</h2>
 <ul class="inside-paths">
  <li>${link("One DSD Team", "/one-dsd/team")}<p>Meet the division’s equity team and explore its work and resources.</p></li>
  <li>${link("Amplify Equity", paths.amplify)}<p>Join a gathering, find a mentor or connect with colleagues.</p></li>
  <li>${link("Team discussions", "/learn/leadership/team-kits")}<p>Try a 20-minute activity at your next meeting.</p></li>
 </ul>
</section>` : "";
  const subnav = hub.section === "One DSD Workplace" ? link(hub.section, paths.workplace) : esc(hub.section);
  const agencyResources = [
    ["Begin with equity", paths.start],
    ["Equity Analysis Toolkit", "/learn/equity-toolkit/resources"],
    ["Access and support", "/access-and-support"],
    ["DHS programs", "/work/programs"],
    ["Community briefs", paths.communities + "#directory"],
    ["Culture Navigator", "/culture-navigator"],
    ["DHS Culture Calendar", "/calendar"],
    ["Audio library", "/audio-library"],
    ["Support", "/support"],
  ];
  return `<!doctype html><html lang="en"><head>
 <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
 <title>${esc(hub.title)} · One DHS People, Access and Culture</title>
 <meta name="description" content="${esc(hub.lead)}"><link rel="canonical" href="${original + (view === "communities" ? "/library?collection=minnesota-communities" : path)}">
 <link rel="stylesheet" href="/slate/slate.css"><link rel="stylesheet" href="/essentials/style.css"><link rel="stylesheet" href="/personal.css"><link rel="stylesheet" href="/essentials/mmb.css?v=compact-studio-1"><script src="/essentials/app.js" defer></script><link rel="stylesheet" href="/essentials/guides.css">${view === "communities" ? '<link rel="stylesheet" href="/essentials/communities.css?v=community-05"><script defer src="/essentials/communities.js"></script>' : ""}<script defer src="/essentials/guides.js"></script><link rel="stylesheet" href="/resource-action.css?v=dhs-footer"></head>
 <body class="mmb" data-program="dhs" data-view="${view}" data-path="${path}">
 <a class="skip" href="#main">Skip to main content</a>
 <header class="mn-header"><div class="mn-top"><a href="${href("/")}" class="mn-brand" aria-label="One DHS People, Access and Culture home">
 <img src="/essentials/logo.webp" srcset="/essentials/logo.webp 1x, /essentials/logo-2x.webp 2x, /essentials/logo-3x.webp 3x" width="340" height="72" alt="Minnesota Department of Human Services">
 <span><b>One DHS</b>People, Access and Culture</span></a>
 <div class="mn-tools"><a class="mn-media" href="${href("/audio-library")}" data-open="recordings" aria-haspopup="dialog">Watch and listen</a>
 <a class="mn-ask" href="${href("/ask")}">Ask</a>
 <a class="mn-mobile-data" href="${href("/work/equity-data")}">Data</a>
 <a class="mn-tool" data-open="search" href="${href(paths.library)}" aria-label="Search One DHS" aria-haspopup="dialog">Search</a>
 ${owner ? link("Manage", "/manage") : ""}<button type="button" class="mn-tool" data-open="program-menu" aria-haspopup="dialog" aria-controls="program-menu">Menu</button></div>
 <form class="mn-search" role="search" action="${href(paths.library)}"><input name="q" type="search" aria-label="Search the library" placeholder="Search"><button type="submit" aria-label="Go to search results">Go</button></form></div>
  <nav aria-label="Main navigation"><div class="mn-links">${navigation.map(([key, label]) => `${key === "work" ? `<a class="data-hub-link" href="${href("/work/equity-data")}">Data</a>` : ""}<a href="${href(navPath(key))}"${key === view ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</div></nav></header>${compactSearchNotice()}
 ${options.pathways ? `<aside hidden class="wrap return" id="trail" aria-label="Return to learning pathway" data-paths="${esc(JSON.stringify(Object.fromEntries(options.pathways.map((p) => [p.id, p.title]))))}" data-families="${JOB_FAMILIES.map((j) => j.id).join(",")}"><a href="/learn">Return to learning pathway</a></aside>` : ""}
 <div class="mn-grid">
 <aside class="mn-side"><nav aria-label="Program resources">
 <strong>One DHS</strong>
 ${agencyResources.map(([label, url]) => link(label, url)).join("")}
 </nav></aside>
 <main tabindex="-1" id="main">${view === "home" ? `<section class="program-hero" aria-label="People, Access and Culture">
 <img class="team-photo" ${portable ? `src="${TEAM_PHOTO}"` : `src="${esc(posterUrl(TEAM_PHOTO))}" srcset="${esc(resizedSet(TEAM_PHOTO))}" sizes="(max-width: 991px) 100vw, (min-width: 1640px) 1135px, 70vw"`} width="3840" height="2560" fetchpriority="high" alt="Nine colleagues of different ages and backgrounds smile together around a conference table.">
 <div class="program-title">
 <span class="program-unit">${esc(hub.section)}</span>
 <h1>${esc(hub.title)}</h1>
 <p class="tagline">A place to learn, practice and act.</p>
 <p>Use practical tools to bring equity into your work with colleagues and Minnesotans.</p>
 <div class="welcome-actions">
   <a class="primary watch-welcome" href="${href("/program-introduction#watch")}">Watch the program welcome <span class="film-length">${length}</span></a>
   <a href="${href(target)}">${cta}</a>
 </div>
</div>
 </section>` : view === "communities" ? communityWelcome : view === "inside" ? insideWelcome : `<div class="banner"><div class="wrap hero">
 <div class="intro"><div class="eyebrow">${subnav}</div><h1>${esc(hub.title)}</h1>
 <p>${esc(hub.lead)}</p><a class="primary" href="${href(target)}">${cta}</a>${view === "leadership" ? '<p><a href="'+href("/learn/leadership?full=1&watch=styles#leadership-overview")+'">Choosing how to lead</a> · <a href="'+href("/learn/leadership?full=1#styles")+'">Explore all 16 styles</a></p>' : ""}${goalsLine(view, "dhs", href, esc)}</div>
 <div class="picture"><img src="/essentials/${hub.image}.avif" srcset="${bannerSet(hub.image)}" sizes="(max-width: 52rem) 92vw, 60vw" fetchpriority="high" width="888" height="592" alt="${hub.image === "team" ? "Nine colleagues gathered around a table." : ""}"></div>
 </div></div>`}
 <div class="wrap content">${view === "communities" ? "" : accessPanel}${programFinder}${view === "learn" ? learnHome : `${view === "home" && !portable ? '<div id="personal-welcome" data-private></div>' : ""}${view === "communities" ? "" : guidedVideo(view, href(paths.communities), portable)}${news}${catalog}${fiveValues}${programs}${roles}${startDecision(view, esc, (portable ? original : "") + "/work")}${library}${view === "practice" ? application(view, false, href, esc) + practice() : ""}${cards}${view === "communities" ? `<div class="community-practice">${application(view, false, href, esc)}</div>${accessPanel}` : ""}${view === "home" ? goalsBand("dhs", href, esc) : ""}${tasks}${briefGoals(view, false, href, esc)}${view !== "practice" && view !== "communities" ? application(view, false, href, esc) : ""}`}
 ${hubConnections[view] ? "<aside class=\"section\" aria-label=\"Apply this to your work\"><p>" + esc(hubConnections[view][1]) + " " + link("Explore this example",seeCase(hubConnections[view][0])) + "</p></aside>" : ""}
 <section class="ask-panel" aria-labelledby="prompt-title">
 <div><h2 id="prompt-title">Ask about this page</h2><p>“${esc(questions[view])}”</p>
 <p class="note">Edit this question or write your own before sending.</p></div>
 <a class="primary" href="${href("/ask?draft=" + encodeURIComponent(questions[view]))}">Review in Ask</a>
 </section></div>
 </main></div>
 <footer><div class="wrap"><div class="footer-row"><strong>One DHS <span>People, Access and Culture</span></strong>
 ${link("Support", "/support")}${link("Accessibility", "/accessibility")}${link("Your name and privacy", "/personal-settings")}<a href="${full}">Full page</a>
 ${feedback ? '<button data-open="feedback-dialog">Page feedback</button>' : ""}
 <details><summary>All resources</summary><ul>${rows(reference)}</ul></details></div></div></footer>
 ${menu}${search}${media}${idea}${feedback}${saved}<div id="toast" class="toast" role="status"></div>
 <script defer src="/pac-files.js?v=dhs-footer"></script></body></html>`;
}

const guides: Partial<Record<View | "decision" | "assessment",string>> = {
  "learn": "<div class=\"guided-example\"><p class=\"guided-title\">Who had a chance to shape the decision?</p><p>Take a minute to consider who had the opportunity to speak. Who set the agenda? And by the time people were invited into the conversation, what was still open to change?</p><p class=\"prompt\">Notice when each person had a chance to speak. What could still change?</p></div>",
  "practice": "<div class=\"pac-film\"><p><strong>Where would you put Friday?</strong> · 0:43 · Captioned</p><video controls playsinline preload=\"metadata\" aria-label=\"Where would you put Friday?\" src=\"/brief-video/Friday.mp4#t=0.1\"></video><details><summary>Read transcript</summary><p>It’s Friday afternoon. Someone is waiting for a phone call from us. Meanwhile, the person who would have made that call is looking at a record that says, “Declined services.”</p><p>How did we get there? A few days earlier, the person had said, “I need to talk this over with my family. Could you call me Friday?”</p><p>Now, imagine you’re finishing your notes. The form asks, “Did the person accept the service?” You’ve got a yes and a no. Where would you put Friday?</p><p>That’s a difficult spot to be in. You heard the person clearly. The form makes it hard to pass along what you heard. And the next colleague may have only that form to go on.</p></details></div>",
  "work": "<div class=\"guided-example\"><p class=\"guided-title\">What does the contract count as success?</p><p>If you’re reviewing a contract, take a look at what counts as success. A report might tell us how quickly cases were closed. Could it also tell us whether people received the follow-up they requested, when they requested it?</p></div>",
  "areas": "<div class=\"guided-example\"><p class=\"guided-title\">Who picks up the Friday call?</p><p>Suppose we try a third choice, “Follow-up requested.” Let’s walk it through. I select it on Thursday. I’m out of the office Friday. Who sees the request? How do they know the person asked for a call? That little test might tell us we need a date, a person responsible, and a way for a colleague to cover the call. We can try the change with a few people, then ask what worked and what we still missed.</p><p class=\"prompt\">Imagine a request moves from your team to another office. Use the directory to find the team you would contact. How would you confirm someone took the call?</p></div>",
  "leadership": "<div class=\"pac-film\"><p><strong>When can people still shape the schedule?</strong> · 0:34 · Captioned</p><video controls playsinline preload=\"metadata\" aria-label=\"When can people still shape the schedule?\" src=\"/brief-video/Service-hours.mp4#t=0.1\"></video><details><summary>Read transcript</summary><p>A team is planning service hours. Someone tells us, “I could come in after six. During the day, I’d have to miss work.” If we hear that while we’re still planning, we can look at an evening appointment. If we hear it after the staffing schedule and budget are set, the same suggestion may take months to act on. The timing of the invitation matters. So does what we do afterward. Imagine getting a message that says, “You asked about evening hours. We’re trying Wednesdays. Would that work for you?”</p></details></div>",
  "workplace": "<div class=\"guided-example\"><p class=\"guided-title\">Who had time to prepare?</p><p>There’s another culture in the room, too. Ours. Think about the last meeting you left feeling good about. Maybe everybody stayed on schedule, and you finished with a clear decision. Now think about the colleague who received the materials that morning and needed time to review them. What might we have heard if we’d sent the questions ahead of time and offered a way to respond afterward?</p></div>",
  "communities": "<div class=\"pac-film\"><p><strong>How to use a cultural brief at work</strong> · 7:19 · Captioned</p><video poster=\"/essentials/community-print-studio.png\" controls playsinline preload=\"none\" aria-label=\"How to use a cultural brief at work\" src=\"/brief-video/What-Happens-Next.mp4\"></video><details><summary>Read transcript</summary><p>It’s Friday afternoon. Someone is waiting for a phone call from us. Meanwhile, the person who would have made that call is looking at a record that says, “Declined services.”</p><p>How did we get there? A few days earlier, the person had said, “I need to talk this over with my family. Could you call me Friday?”</p><p>Now, imagine you’re finishing your notes. The form asks, “Did the person accept the service?” You’ve got a yes and a no. Where would you put Friday?</p><p>That’s a difficult spot to be in. You heard the person clearly. The form makes it hard to pass along what you heard. And the next colleague may have only that form to go on.</p><p>You may work directly with people. Or you may design applications, write letters, review contracts, or help decide where funding goes. Somewhere in that work, you have a say in what happens next.</p><p>That’s one reason to spend time with the cultural briefs. They give us a chance to learn about how people may have experienced public institutions, how communities have organized to solve problems, and what we might miss from inside our own office.</p><p>Let’s look at how you might use one. Think of a decision you still have time to influence. I’ll stay with our example. You might have something entirely different in mind.</p><p>Open a brief and choose Community stories. As you read or listen, see if you can find a moment when somebody tried to influence a decision. What did they know that the people making the decision needed to hear?</p><p>Take a minute to consider who had the opportunity to speak. Who set the agenda? And by the time people were invited into the conversation, what was still open to change?</p><p>Here’s how that might play out. A team is planning service hours. Someone tells us, “I could come in after six. During the day, I’d have to miss work.”</p><p>If we hear that while we’re still planning, we can look at an evening appointment. If we hear it after the staffing schedule and budget are set, the same suggestion may take months to act on.</p><p>The timing of the invitation matters. So does what we do afterward. Imagine getting a message that says, “You asked about evening hours. We’re trying Wednesdays. Would that work for you?”</p><p>Now choose Full brief and sources. Look for a passage that helps you understand how people may have experienced a public service. You might learn why someone would want another person involved in a conversation, or why they’d want to know exactly how their information will be used.</p><p>It’s worth pausing here. Two people who share a history may want very different things from us. A brief can give us a better question. The person we’re talking with is the one who can answer it.</p><p>For instance, “Would you like anyone else involved?” And if the answer is yes, “How would you like them to be involved?” Someone might want a sister there for the conversation. Someone else might prefer to talk things over privately and call us back.</p><p>There’s another culture in the room, too. Ours. Think about the last meeting you left feeling good about. Maybe everybody stayed on schedule, and you finished with a clear decision.</p><p>Now think about the colleague who received the materials that morning and needed time to review them. What might we have heard if we’d sent the questions ahead of time and offered a way to respond afterward?</p><p>Let’s bring that thought back to Friday. In the brief, choose Decisions at work. Under “Take one question back to work,” select “In a program.”</p><p>Notice the example about a reporting form. Can we tell the difference between a scheduling conflict and a decision to decline a service? That’s a question a program team can investigate.</p><p>This is where the DHS Equity Policy and the Equity Analysis Toolkit come into our everyday work. We’re expected to examine how our decisions affect people and to explain what we found.</p><p>The brief helps us notice an issue. Reading it doesn’t complete the equity analysis. For the decision you’re working on, use the equity analysis or scan that applies in your area. The toolkit’s user guide can help you choose. Your equity director can help with questions about your area’s process.</p><p>Here’s how I’d get started. Write down the decision in plain language. “We’re deciding what choices to put on the form, and what happens when someone selects each one.” That last part is easy to overlook.</p><p>Next, consider who might be affected. Someone who needs time to arrange transportation. Someone waiting for a response from a family member. A staff person trying to make sure a request reaches the right colleague.</p><p>What evidence do we have? We could review a sample of records we’re authorized to use. Where the form says “declined,” do the notes tell the same story? How often is a return call mentioned? Can we tell whether it happened?</p><p>And what can’t those records tell us? If somebody never heard back, they may have given up trying. We’d want to hear from people who’ve used the service, including people who didn’t finish the process. What happened from their point of view?</p><p>Suppose we try a third choice, “Follow-up requested.” Let’s walk it through. I select it on Thursday. I’m out of the office Friday. Who sees the request? How do they know the person asked for a call?</p><p>That little test might tell us we need a date, a person responsible, and a way for a colleague to cover the call. We can try the change with a few people, then ask what worked and what we still missed.</p><p>If you work with budgets, think back to those evening appointments. What would it cost to staff them? Would interpretation and other supports be available during those hours? What would we need to fund for that appointment to be useful?</p><p>If you’re reviewing a contract, take a look at what counts as success. A report might tell us how quickly cases were closed. Could it also tell us whether people received the follow-up they requested, when they requested it?</p><p>And if you’re writing the letter, try reading it as someone who’s waiting for that call. Does it say who will call, when to expect it, and what to do if the phone never rings?</p><p>Back in Decisions at work, there’s space to record what you’ll change. For our example, “Record the follow-up the person requested.” And who’ll follow up, and when? “I’ll call on Friday.”</p><p>For the team, there’s one more step. Set a date to check whether the change helped. Share what you learned with the people who helped shape it, including what you’re still working on.</p><p>So, what’s one decision you have in front of you this week? Bring it to a brief. Find a question worth asking. And while there’s still time to change the answer, invite the people who’ll live with that decision to help you make it.</p></details></div>",
  "topics": "<div class=\"guided-example\"><p class=\"guided-title\">Which part of the decision needs a closer look?</p><p>Here’s how I’d get started. Write down the decision in plain language. “We’re deciding what choices to put on the form, and what happens when someone selects each one.” That last part is easy to overlook. Next, consider who might be affected. Someone who needs time to arrange transportation. Someone waiting for a response from a family member. A staff person trying to make sure a request reaches the right colleague.</p><p class=\"prompt\">Try searching for “transportation” or “language access.” Which resource would help you check whether someone can use the service?</p></div>",
  "start": "<div class=\"guided-example\"><p class=\"guided-title\">What might the record leave out?</p><p>What evidence do we have? We could review a sample of records we’re authorized to use. Where the form says “declined,” do the notes tell the same story? How often is a return call mentioned? Can we tell whether it happened? And what can’t those records tell us? If somebody never heard back, they may have given up trying. We’d want to hear from people who’ve used the service, including people who didn’t finish the process. What happened from their point of view?</p><p class=\"prompt\">Think of a decision you are reviewing. What could you check in the record, and what would you need to ask the person?</p></div>",
  "assessment": "<div class=\"guided-example\"><p class=\"guided-title\">Who would you like involved?</p><p>Two people who share a history may want very different things from us. A brief can give us a better question. The person we’re talking with is the one who can answer it. For instance, “Would you like anyone else involved?” And if the answer is yes, “How would you like them to be involved?” Someone might want a sister there for the conversation. Someone else might prefer to talk things over privately and call us back.</p><p class=\"prompt\">Before inviting anyone into the assessment, ask the person how they would like that conversation to happen.</p></div>",
  "decision": "<div class=\"guided-example\"><p class=\"guided-title\">What does the reader need next?</p><p>And if you’re writing the letter, try reading it as someone who’s waiting for that call. Does it say who will call, when to expect it, and what to do if the phone never rings?</p><p class=\"prompt\">Read the notice from a family’s point of view. Can they tell whom to contact and how to respond before Friday?</p></div>"
};
/**
 * Each hub's guided example (a short film or a written scenario) opens from one titled line rather than filling the
 * page (owner, 2026-12-21: calm pages with nothing removed). The landing page has none: its Communities card leads to
 * the directory on the Communities page. The introduction remains above it.
 */
function guidedLabel(guide: string): string {
  const film = /<strong>([^<]+)<\/strong> · ([0-9:]+)/.exec(guide);
  if (film) return `Watch: ${film[1]} (${film[2]})`;
  const example = /class="guided-title">([^<]+)</.exec(guide);
  return example ? `A short example: ${example[1]}` : "A short example";
}
function guidedVideo(view: View, communities: string, portable?: boolean) {
  const guide = guides[view];
  if (!guide) return "";
  let after = "";
  if (view === "practice") after = guides.decision || "";
  if (view === "learn") after = '<h3>MnCHOICES assessment</h3>' + guides.assessment;
  const example = `<details class="guided-open"><summary>${guidedLabel(guide)}</summary>${guide}${after}</details>`;
  // The owner’s welcome film remains available above the directory. The 1:13 lead-in film ("What happens next?") is removed everywhere.
  if (view === "communities") return guide;
  if (view === "home") return "";
  return '<section class="pac-guidance" aria-label="Guided examples">' + example + '</section>';
}
