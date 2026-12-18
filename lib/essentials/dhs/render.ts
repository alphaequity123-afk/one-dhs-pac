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
} from "../../inside-dsd.ts";
import { WORKPLACE_PRACTICES } from "../../workplace-practice/practices.ts";
import { AREAS } from "../../workforce/areas.ts";
import { values } from "../values.ts";
import { JOB_FAMILIES } from "../../workforce/matrix.ts";
import { practiceExamples, practiceInvitation } from "../../flow-examples.ts";
import { feedbackTarget, FEEDBACK_CATEGORIES } from "../../quality/model.ts";
import topics from "../../../data/discovery/topics.json" with { type: "json" };

const iconPaths = {
  play: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM10 8l6 4-6 4Z",
  search: "M17 17l5 5 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0Z",
  saved: "M5 4q0-2 2-2h10q2 0 2 2v18l-7-5-7 5Z",
  idea: "M9 18h6M10 21h4M9 15c0-2-4-3-4-7a7 7 0 0 1 14 0c0 4-4 5-4 7Z",
  ask: "M20 16a9 9 0 1 0-16 0l-1 5 5-1a10 10 0 0 0 12-4ZM8 10h.2m3.8 0h.2m3.8 0h.2",
  close: "m6 6 12 12M6 18 18 6",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",

  brief: "M3 7h18v14H3ZM8 7V3h8v4M3 12q9 4 18 0M12 12v3",

  plus: "M12 4v16M4 12h16",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
};
type Icon = keyof typeof iconPaths;
const icon = (name: Icon) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" class="icon ${name}" width="22" height="22"><path d="${iconPaths[name]}"/></svg>`;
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
  () => `<section id="situations" class="section"><h2>What sounds familiar?</h2>
 <div class="practice-list">${WORKPLACE_PRACTICES.map(
   (p) => `<details id="${p.id}" name="practice">
 <summary>${esc(p.subject)}${icon("plus")}</summary>
 <div class="case"><p>${esc(p.situation)}</p><h3>What would you do?</h3>
 ${p.choices.map((c) => `<details class="choice" name="choice-${p.id}"><summary>${esc(c.text)}</summary><p>${esc(c.feedback)}</p></details>`).join("")}
 <h3>What would you like to ask?</h3><ul>${p.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>
 <h3>One idea to try at work</h3><p>${esc(p.carry)}</p></div></details>`,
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
    const key = viewOf(url);
    return esc(
      portable && key
        ? portablePath(key)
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
    `<dialog id="${id}" aria-labelledby="${id}-title"><div class="dialog-head"><h2 id="${id}-title">${esc(title)}</h2><form method="dialog"><button class="round" aria-label="Close">${icon("close")}</button></form></div>${body}</dialog>`;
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
          `<form id="idea-form" autocomplete="off" data-enabled="${available}">
 <label for="inside-idea">Your idea</label>
 <p class="note" id="privacy">If you choose to share an idea, the site owner will review it. Please leave out names, contact information and any details that could identify a person, including case, health or personnel information. Network and hosting services may keep logs, so anonymity cannot be guaranteed.</p>
 <textarea id="inside-idea" autofocus rows="5" minlength="10" maxlength="3000" required aria-describedby="privacy count" placeholder="What would help your team?"></textarea>
 <div class="note" id="count">10 to 3,000 characters</div>
 ${available ? '<button class="primary" type="submit">Send for review</button>' : `<p class="note">You can write here and copy your idea. To send it, paste it into the form on Inside DSD.</p><div class="flow"><button type="button" id="copy" class="primary">Copy idea</button><a href="${original + paths.inside}#inside-idea" target="_blank" rel="noopener noreferrer">Open live form (new tab)</a></div>`}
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
            )}</fieldset><p class="note">Your feedback includes only the option you choose and the page address.</p><button class="primary">Send feedback</button><p role="status"></p></form>`,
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
      ? `<section class="section" id="values"><h2>Five values for everyday decisions</h2><div class="practice-list">${values.map(([value, meaning, example]) => `<details><summary>${esc(value)}${icon("plus")}</summary><div class="case"><p>${esc(meaning)}</p><p>${esc(example)}</p></div></details>`).join("")}</div></section>`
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
    "Please leave out names and private client, case, health or personnel details.";
  const rows = (data: readonly (readonly string[])[]) =>
    data
      .map(
        ([title, url, extra]) =>
          `<li data-key="${esc(extra || "")}">${link(title, url)}</li>`,
      )
      .join("");
  const catalog = directory
    ? `<section class="section" id="directory">
 <h2>${view === "areas" ? "Administrations, offices and divisions" : view === "topics" ? "Browse by topic" : "Community briefs"}</h2>
 ${view === "areas" ? '<p class="note">You could try housing, licensing or data practices.</p>' : view === "communities" ? '<p class="note">For Tribal relations and consultation, follow guidance from the Office of Indian Affairs and the DHS offices responsible for this work.</p>' : link("Look up a term in the glossary", "/glossary")}
 <label for="filter">${view === "areas" ? "Find an area" : view === "topics" ? "Find a topic" : "Find a community"}</label><input id="filter" type="search" aria-describedby="filter-note" placeholder="${view === "areas" ? "Try housing" : view === "topics" ? "Try language access" : "Try Somali"}">
 <p class="note" id="filter-note">${privateText}</p><p role="status" id="matches"></p>
 <ul class="rows" id="entries">${rows(entries.sort(([a], [b]) => a.localeCompare(b)))}</ul></section>`
    : "";
  const roles =
    view === "work"
      ? `<section class="section" id="roles"><h2>Which role fits your work?</h2><ul class="rows">${rows(JOB_FAMILIES.map((f) => [f.title, "/work?family=" + f.id]))}</ul></section>`
      : "";
  const tasks =
    view === "home"
      ? `<section class="section" id="tasks"><h2>What are you working on?</h2><ul class="rows">${rows(
          [
            ["Plan a community meeting", "/minnesota-communities/prepare"],
            ["Write a notice", "/practice/plain-language"],
            ["Support my team", paths.leadership],
            ["Review a decision for equity", "/learn/equity-toolkit"],
            ["Find learning for my role", paths.work],
            ["Ask a question", "/ask"],
            ["Start a new role", "/onboarding"],
            ["Watch the introduction", "/program-introduction"],
            ["Find a planning tool", "/learn/tools"],
            ["Prepare for a conversation", "/culture-navigator"],
            ["Check the DHS Culture Calendar", "/calendar"],
            ["Find research and evidence", "/research-and-evidence"],
          ],
        )}</ul></section>`
      : "";
  const library =
    view === "library"
      ? `<section class="section" id="library-search"><form method="get" action="${portable ? original : ""}/library" role="search">
 <label for="query">Search the full Library</label><div class="flow"><input id="query" name="q" type="search" required maxlength="180" aria-describedby="query-note"><button class="primary">Search</button></div><p class="note" id="query-note">${privateText}</p></form></section>`
      : "";
  const cards = hub.cards.length
    ? `<section class="section" aria-labelledby="group">
 <div class="section-heading"><h2 id="group">${hub.group}</h2><button type="button" data-open="saved" class="saved-link">${icon("saved")} Saved<span id="saved-count"></span></button></div>
 <div class="tiles">${hub.cards
   .map(
     ([title, description, url, image]) => `<article class="tile">
 <img alt="" src="/essentials/${image}-small.avif" srcset="${tileSet(image)}" sizes="(max-width: 39rem) 92vw, (max-width: 66rem) 46vw, 23vw" loading="lazy" decoding="async" width="400" height="216">
 <button class="pin round" aria-pressed="false" data-save="${href(url)}" data-label="${esc(title)}" aria-label="Save ${esc(title)}">${icon("saved")}</button>
 <div class="tile-body"><h3><a href="${href(url)}">${esc(title)}</a></h3><p>${esc(description)}</p></div></article>`,
   )
   .join("")}</div>
 ${view === "learn" ? `<p>In cultural and intercultural education, explore ${link("resistance to equity work", "/culture-navigator#resistance-to-equity-work")} from a staff member’s or a leader’s perspective.</p>` : ""}</section>`
    : "";
  const menu = dialog(
    "program-menu",
    "Menu",
    `<nav aria-label="Program"><ul class="results">${rows([
      ...navigation.map(([key, label]) => [label, paths[key]]),
      ["Begin with equity", paths.start],
      ["Culture Navigator", "/culture-navigator"],
      ["Audio library", "/audio-library"],
      ["Support", "/support"],
    ])}</ul></nav>`,
  );
  const media = dialog(
    "recordings",
    "Watch and listen",
    `<p class="note">You can watch a video, listen to a conversation or read the transcript.</p><ul class="results">${rows(recordings)}</ul>`,
  );
  const resources = [
    ...views.map((k) => [hubs[k].title, paths[k]]),
    ...views.flatMap((k) => hubs[k].cards.map(([title, , u]) => [title, u])),
    ...reference,
    ...recordings,
    ...officeLinks,
    ...topics.map((t) => [t.label, "/topics/" + t.id]),
    ...communities.map((c) => [c.title, "/minnesota-communities/" + c.id]),
  ];
  const unique = Array.from(
    new Map(resources.map(([title, url]) => [url, [title, url]])).values(),
  );
  const search = dialog(
    "search",
    "Search One DHS",
    `<label for="find">Find a topic, resource or tool</label><input type="search" id="find" autofocus aria-describedby="hint" placeholder="Try meetings or equity"><p class="note" id="hint">${privateText}</p><p role="status" id="result-count"></p><ul class="results" id="results">${rows(unique)}</ul><a href="${href(paths.library)}" id="more-search" data-library="${portable ? original : ""}/library">Search the full Library</a>`,
  );
  const saved = dialog(
    "saved",
    "Saved resources",
    '<p class="note">You’ll find your bookmarks in this browser.</p><p id="saved-empty">To save a resource here, select its bookmark.</p><ul class="results" id="saved-list"></ul><p role="status"></p>',
  );
  const [cta, target] = hub.action;
  const withPlaces = !portable && ["home", "learn", "work"].includes(view);
  const withReading = !portable && ["start", "leadership", "workplace", "practice"].includes(view);
  const subnav =
    view === "inside"
      ? link("Amplify Equity", paths.amplify)
      : hub.section === "One DSD Workplace"
        ? link(hub.section, paths.workplace)
        : esc(hub.section);
  return `<!doctype html><html lang="en"><head>
 <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
 <title>${view === "home" ? "" : esc(hub.title) + " · "}One DHS People, Access and Culture</title>
 <meta name="description" content="${esc(hub.lead)}"><link rel="canonical" href="${original + (view === "communities" ? "/library?collection=minnesota-communities" : path)}">
 <link rel="stylesheet" href="/essentials/dhs/style.css"><script src="/essentials/dhs/app.js" defer></script>
 ${withPlaces || withReading ? '<link rel="stylesheet" href="/places.css">' : ""}</head>
 <body data-program="dhs" data-view="${view}" data-path="${path}">
 <a class="skip" href="#main">Skip to main content</a>
 <header class="mast"><div class="wrap top"><a href="${href("/")}" class="brand" aria-label="One DHS People, Access and Culture home">
 <img src="/essentials/logo.webp" srcset="/essentials/logo.webp 1x, /essentials/logo-2x.webp 2x, /essentials/logo-3x.webp 3x" width="340" height="72" alt="Minnesota Department of Human Services">
 <span><b>One DHS</b>People, Access and Culture</span></a>
 <div class="tools"><a class="find media-link" href="${href("/audio-library")}" data-open="recordings" aria-label="Watch and listen" aria-haspopup="dialog">${icon("play")}<span>Watch and listen</span></a>
 <a class="tool ask-link" href="${href("/ask")}">Ask</a>
 <a class="tool" data-open="search" href="${href(paths.library)}" aria-label="Search One DHS" aria-haspopup="dialog">Search</a>
 ${owner ? link("Manage", "/manage") : ""}<button type="button" class="tool" data-open="program-menu" aria-haspopup="dialog" aria-controls="program-menu">Menu</button></div></div>
  <nav aria-label="Main navigation"><div class="wrap nav">${navigation.map(([key, label]) => `<a href="${href(paths[key])}"${key === view ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</div></nav></header>
 ${options.pathways ? `<aside hidden class="wrap return" id="trail" aria-label="Return to learning pathway" data-paths="${esc(JSON.stringify(Object.fromEntries(options.pathways.map((p) => [p.id, p.title]))))}" data-families="${JOB_FAMILIES.map((j) => j.id).join(",")}"><a href="/learn">Return to learning pathway</a></aside>` : ""}
 ${withReading ? '<aside hidden class="save-place" id="pause-here" aria-label="Return to this activity"></aside>' : ""}
 <main tabindex="-1" id="main">${withPlaces && view === "home" ? '<div class="personal-welcome" id="personal-welcome" data-private></div>' : ""}${withPlaces ? '<div class="my-places" id="my-places" data-private></div>' : ""}${view === "home" ? `<section class="program-hero" aria-label="People, Access and Culture">
 <img class="team-photo" src="/images/home/people-access-culture-hero-team-4k.jpg" width="3840" height="2560" fetchpriority="high" alt="Nine colleagues of different ages and backgrounds smile together around a conference table.">
 <div class="program-title"><h1>${esc(hub.title)}</h1>
 <p class="tagline">A place to learn, plan and act.</p>
 <p>${esc(hub.lead)}</p>
 <a class="primary" href="${href(target)}">${icon("grid")}${cta}</a></div>
 </section>` : `<div class="banner"><div class="wrap hero">
 <div class="intro">${view === "inside" || hub.section === "One DSD Workplace" ? `<div class="eyebrow">${subnav}</div>` : ""}<h1>${esc(hub.title)}</h1>
 <p>${esc(hub.lead)}</p><a class="primary" href="${view === "inside" ? full + "#inside-idea" : href(target)}"${view === "inside" ? ' data-open="idea" aria-haspopup="dialog"' : ""}>${icon(view === "inside" ? "idea" : view === "library" ? "search" : view === "work" ? "brief" : view === "learn" ? "book" : "grid")}${cta}</a></div>
 <div class="picture"><img src="/essentials/${hub.image}.avif" srcset="${bannerSet(hub.image)}" sizes="(max-width: 52rem) 92vw, 60vw" fetchpriority="high" width="888" height="592" alt="${hub.image === "team" ? "Nine colleagues gathered around a table." : ""}"></div>
 </div></div>`}
 ${withPlaces ? `<div class="practice-invite">
 <div>${practiceExamples.map(item => link(item.title, item.href)).join("")}<span>${esc(practiceInvitation)}</span></div>
 </div>` : ""}
 <div class="wrap content">${news}${catalog}${fiveValues}${roles}${library}${view === "practice" ? practice() : ""}${cards}${tasks}
 <section class="ask-panel" aria-labelledby="prompt-title">
 <div><h2 id="prompt-title">A question you could bring to Ask</h2><p>“${esc(questions[view])}”</p>
 <p class="note">You can change the question or write your own before sending it.</p></div>
 <a class="primary" href="${href("/ask?draft=" + encodeURIComponent(questions[view]))}">${icon("ask")}Open in Ask</a>
 </section></div>
 </main>
 <footer><div class="wrap"><div class="footer-row"><strong>One DHS <span>People, Access and Culture</span></strong>
 ${link("Support", "/support")}${link("Accessibility", "/accessibility")}<a href="${full}">Full page</a>
 ${feedback ? '<button data-open="feedback-dialog">Page feedback</button>' : ""}
 <details><summary>All resources</summary><ul>${rows(reference)}</ul></details></div><small>Gary Banks, Equity and Inclusion Operations Consultant</small></div></footer>
 ${menu}${search}${media}${idea}${feedback}${saved}<div id="toast" class="toast" role="status"></div>
 </body></html>`;
}
