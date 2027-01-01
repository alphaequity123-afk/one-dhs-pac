(() => {
  "use strict";
  const one = <T extends Element = HTMLElement>(selector: string) => document.querySelector(selector) as T;
  const all = <T extends Element = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
  const byId = <K extends string>(id: K) => document.getElementById(id) as CompactPageElement<K>;
  const listen = <E extends keyof HTMLElementEventMap>(id: string, type: E, handle: (event: HTMLElementEventMap[E]) => void) => byId(id)?.addEventListener(type, handle);
  let timer: ReturnType<typeof setTimeout> | undefined;
  function announce(message: string) {
    const toast = byId("toast");
    toast.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => {
      toast.textContent = "";
    }, 2600);
  }
  const normalize = (text: string) =>
    text
      .toLocaleLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "");
  // Every word must match; when nothing matches every word, the entries that match the most words are shown, so a
  // natural search such as "feedback across cultures" still finds something (usability check, 2026-12-21).
  function filter(list: string, query: string, limit: number, count: string) {
    const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
    const items = [...byId(list).children as HTMLCollectionOf<HTMLElement>];
    // Prioritize an exact title or alias over broad matches. Community filtering is separate.
    const exact = list === "results" && query.trim() ? exactPage(query)?.closest("li") : null;
    if (exact) {
      items.splice(items.indexOf(exact), 1);
      items.unshift(exact);
    }
    const scores = items.map((li) => {
      if (li === exact) return words.length;
      // Resource actions such as Word and PDF are not search terms.
      const haystack = normalize((li.querySelector(":scope > a")?.textContent ?? li.textContent) + " " + li.dataset.key);
      return words.filter((word) => haystack.includes(word)).length;
    });
    const best = words.length ? Math.max(0, ...scores) : 0;
    const needed = words.length === 0 ? 0 : best === words.length ? words.length : best;
    let matches = 0;
    items.forEach((li, index) => {
      const found = words.length === 0 || (needed > 0 && scores[index] >= needed);
      li.hidden = !found || ++matches > limit;
    });
    if (exact) {
      previousPosition = exact.nextElementSibling;
      promoted = exact;
      byId("results").prepend(exact);
    }
    if (words.length === 0) matches = items.length;
    const summary =
      matches === 0
        ? list === "results"
          ? "No quick matches. Press Enter to search the full Library."
          : "No matches. Try a different word."
        : (needed < words.length ? "Closest matches: " : "") +
          (matches > limit ? "showing " + limit + " of " : "") +
          matches +
          (matches === 1 ? " result" : " results");
    byId(count).textContent = summary.charAt(0).toUpperCase() + summary.slice(1);
  }
  let promoted: HTMLElement | null = null;
  let previousPosition: Element | null = null;
  function search() {
    if (promoted) {
      byId("results").insertBefore(promoted, previousPosition);
      promoted = null;
    }
    const term = byId("find").value.trim();
    filter("results", term, 10, "result-count");
    const more = byId("more-search");
    more.href = term
      ? more.dataset.library + "?q=" + encodeURIComponent(term)
      : more.dataset.library!;
  }
  // Enter searches the full Library for what was typed, unless what was typed is exactly the name of a page in the
  // list ("Culture Calendar"): then Enter opens that page (usability re-measure, 2026-12-21).
  const words = (text: string) => normalize(text).replace(/[^a-z0-9]+/g, " ").trim();
  function exactPage(term: string) {
    const typed = words(term);
    if (!typed) return null;
    const row = [...byId("results").children as HTMLCollectionOf<HTMLElement>].find(
      (li) =>
        words(li.textContent!) === typed ||
        (li.dataset.exact || "").split("|").includes(typed),
    );
    return row && row.querySelector("a");
  }
  listen("find", "keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing || !byId("find").value.trim()) return;
    event.preventDefault();
    search();
    const page = exactPage(byId("find").value);
    location.assign(page ? page.href : byId("more-search").href);
  });
  listen("find", "input", search);
  listen("filter", "input", (event) =>
    filter("entries", (event.target as HTMLInputElement).value, Infinity, "matches"),
  );
  function open(id: string) {
    if (id === "search") search();
    if (id === "saved") drawSaved();
    (byId(id) as HTMLDialogElement).showModal();
  }
  for (const el of all("[data-open]"))
    el.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      open(el.dataset.open!);
    });
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "/" &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !one("dialog[open]") &&
      !(event.target as Element).matches("input,textarea,select,[contenteditable]")
    ) {
      event.preventDefault();
      open("search");
    }
  });
  for (const dialog of all<HTMLDialogElement>("dialog"))
    dialog.addEventListener("click", (e) => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      )
        dialog.close();
    });
  // Store only explicit bookmarks. Validate against the rendered directory, never stored HTML.
  const known = new Map(
    all("#results a").map((a): [string | null, string | null] => [a.getAttribute("href"), a.textContent]),
  );
  const legacyKey = "dsd-essentials-saved-v1";
  const preview = document.body.hasAttribute("data-preview");
  const key = preview ? "dsd-essentials-preview-saved-v2" : legacyKey;
  // In the first portable review, "/" meant Inside DSD. Keep saved links
  // pointing to the same content when upgrading to the program homepage.
  const previousLinks = new Map([
    ["/", "/inside.html"],
    ["/home.html", "/"],
    ["https://dsd.peopleaccessculture.com/start", "/start.html"],
  ]);
  let saved = new Set<string | null>();
  // Until this browser's choice is known, and on a shared device, saved resources last only for this page.
  let shared = true;
  function restore() {
    saved = new Set();
    if (shared) { drawSaved(); return; }
    try {
      const current = localStorage.getItem(key);
      const migrating = preview && current === null;
      const ids: unknown = JSON.parse((migrating ? localStorage.getItem(legacyKey) : current) || "[]");
      if (Array.isArray(ids)) {
        const links: unknown[] = migrating ? ids.map((id) => previousLinks.get(id) || id) : ids;
        saved = new Set(links.filter((id): id is string | null => known.has(id as string | null)));
      }
    } catch {
      /* storage may be blocked */
    }
    drawSaved();
  }
  function toggle(url: string | null) {
    if (!known.has(url)) return;
    if (saved.has(url)) saved.delete(url);
    else saved.add(url);
    let message = saved.has(url)
      ? "Resource saved"
      : "Removed from saved resources";
    try {
      if (shared) message += ". This change lasts only while you’re on this page";
      else localStorage.setItem(key, JSON.stringify([...saved]));
    } catch {
      message +=
        ". Browser storage is unavailable. Changes last only on this page.";
    }
    drawSaved();
    if (byId("saved").open) one("#saved [role=status]").textContent = message;
    else announce(message);
  }
  function drawSaved() {
    if (byId("saved-count"))
      byId("saved-count").textContent = saved.size
        ? " (" + saved.size + ")"
        : "";
    for (const pin of all("[data-save]")) {
      const kept = saved.has(pin.dataset.save!);
      pin.setAttribute("aria-pressed", String(kept));
      // The button says what it is in words. Its name starts with the same word, then names the resource.
      pin.textContent = kept ? "Saved" : "Save";
      pin.setAttribute("aria-label", (kept ? "Saved " : "Save ") + pin.dataset.label);
      pin.title = (kept ? "Remove " : "Save ") + pin.dataset.label;
    }
    byId("saved-empty").hidden = saved.size > 0;
    const list = byId("saved-list");
    list.replaceChildren();
    for (const id of saved) {
      const row = document.createElement("li");
      const a = document.createElement("a");
      a.href = id!;
      a.textContent = known.get(id)!;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Remove";
      button.setAttribute("aria-label", "Remove " + a.textContent);
      button.addEventListener("click", () => {
        toggle(id);
        (list.querySelector("button") || one<HTMLElement>("#saved .dialog-head button")).focus();
      });
      row.append(a, button);
      list.append(row);
    }
  }
  for (const pin of all("[data-save]"))
    pin.addEventListener("click", () => toggle(pin.dataset.save!));
  restore();
  // The personal welcome and where a person left off: this browser only, never sent anywhere.
  const unit = document.body.dataset.program === "dhs" ? "dhs" : "dsd";
  if (!document.body.hasAttribute("data-preview"))
    import("/profile.js").then((profile) => {
      shared = profile.isShared(unit);
      restore();
      profile.onProfileChange(() => {
        shared = profile.isShared(unit);
        restore();
      }, unit);
      const greeting = byId("personal-welcome");
      if (greeting) profile.welcome(greeting, unit);
      profile.rememberPlace(unit, location.pathname, document.title);
    }).catch(() => {
      shared = false;
      restore();
    });
  else {
    shared = false;
    restore();
  }
  window.addEventListener("pageshow", restore);
  window.addEventListener("storage", (event) => {
    if (event.key === key) restore();
  });
  // Read the existing validated pathway, never store a new reading history.
  const trail = byId("trail");
  if (trail) {
    try {
      const trailKey = "one-dhs-learning-trail-v1";
      if (document.body.dataset.view === "learn")
        sessionStorage.removeItem(trailKey);
      const current: { path?: unknown; family?: unknown } | null = JSON.parse(sessionStorage.getItem(trailKey) || "null");
      const titles: Record<string, string> = JSON.parse(trail.dataset.paths!);
      if (
        typeof current?.path === "string" &&
        Object.hasOwn(titles, current.path)
      ) {
        const params = new URLSearchParams({ task: current.path });
        if (trail.dataset.families!.split(",").includes(current.family as string))
          params.set("family", current.family as string);
        trail.firstElementChild!.textContent =
          "Back to learning pathway · " + titles[current.path];
        (trail.firstElementChild as HTMLAnchorElement).href = "/learn?" + params;
        trail.hidden = false;
      }
    } catch {
      /* A blocked or invalid session never interrupts navigation. */
    }
  }
  const idea = byId("inside-idea");
  function ideaCount() {
    byId("count").textContent =
      idea.value.length.toLocaleString() + " / 3,000 characters · 10 minimum";
    idea.setCustomValidity(
      idea.value.trim().length < 10
        ? "Enter at least 10 characters, excluding outer spaces."
        : "",
    );
  }
  listen("inside-idea", "input", ideaCount);
  listen("copy", "click", async () => {
    ideaCount();
    if (!idea.reportValidity()) return;
    const status = one("#idea-form [role=status]");
    try {
      await navigator.clipboard.writeText(idea.value.trim());
      status.textContent =
        "Copied. Paste your idea in the live form to submit it.";
    } catch {
      idea.select();
      status.textContent =
        "Your idea is selected. Copy it and paste it in the live form.";
    }
  });
  async function send(form: HTMLFormElement, endpoint: string, data: { idea?: string; context?: string; target?: string; category?: FormDataEntryValue | null }) {
    const status = form.querySelector("[role=status]")!;
    if (form.getAttribute("aria-busy") === "true") return;
    form.setAttribute("aria-busy", "true");
    const button = form.querySelector<HTMLButtonElement>(".primary")!;
    button.disabled = true;
    if (form.id === "idea-form") idea.readOnly = true;
    status.textContent = "Sending…";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(20000),
      });
      const json: { saved?: unknown; error?: string } = await response.json();
      if (!response.ok || (data.idea && json.saved !== true)) {
        status.textContent = json.error || "Could not send. Please try again.";
        return;
      }
      if (data.idea) {
        form.reset();
        byId("count").textContent = "10 to 3,000 characters";
        // "Where this fits" (lib/program/where-this-fits.ts): one fixed sentence, written into the form by the page.
        const fits = form.dataset.whereThisFits;
        status.textContent = "Thank you. Your idea was received for review." + (fits ? " Where this fits: " + fits : "");
      } else {
        form.querySelector("fieldset")!.disabled = true;
        status.textContent = "Thank you for your feedback.";
      }
    } catch {
      status.textContent =
        "We couldn’t confirm delivery. Check your connection before trying again.";
    } finally {
      if (form.id === "idea-form") idea.readOnly = false;
      button.disabled = !!form.querySelector("fieldset:disabled");
      form.removeAttribute("aria-busy");
    }
  }
  listen("idea-form", "submit", (event) => {
    event.preventDefault();
    if ((event.target as HTMLFormElement).dataset.enabled !== "true") return;
    ideaCount();
    if (idea.reportValidity())
      send(event.target as HTMLFormElement, "/api/inside-dsd/ideas", { idea: idea.value.trim() });
  });
  listen("feedback-form", "submit", (event) => {
    event.preventDefault();
    send(event.target as HTMLFormElement, "/api/quality/feedback", {
      context: "page",
      target: document.body.dataset.path,
      category: new FormData(event.target as HTMLFormElement).get("category"),
    });
  });
  function reveal() {
    const id = location.hash.slice(1);
    if (
      ["inside-idea", "inside-ideas-title", "idea"].includes(id) &&
      idea &&
      !one("dialog[open]")
    )
      open("idea");
    const section = byId(id);
    // A legacy anchor may belong to a long-form section, such as a leadership style.
    if (
      id &&
      !section &&
      !one("dialog[open]") &&
      location.pathname === document.body.dataset.path &&
      !location.search
    ) {
      location.replace(location.pathname + "?full=1" + location.hash);
      return;
    }
    const situation = section?.closest<HTMLDetailsElement>(".practice-list > details, details#roles");
    if (situation && section) {
      const group = situation.closest<HTMLDetailsElement>("details#other-work-areas");
      if (group) group.open = true;
      situation.open = true;
      situation.scrollIntoView();
    }
  }
  window.addEventListener("hashchange", reveal);
  reveal();
  // A video still is 1200 pixels wide by default. A screen that can show more asks for the full-size one.
  if (window.innerWidth * window.devicePixelRatio > 1400)
    document.querySelectorAll("video[data-poster-large]").forEach((video) => {
      (video as HTMLVideoElement).poster = (video as HTMLVideoElement).dataset.posterLarge!;
    });
})();

/* Ask about this page (owner, 2026-12-21: Ask reads the page the person is on, on every page). These pages load no
   other script, so when a link to Ask is pressed this keeps the page for the Ask page, in the same form and place
   the full pages use (lib/ask/screen-context.ts): this browser tab only, read by Ask for 20 minutes. Menus, buttons,
   forms, closed sections, personal content and the Ask panel itself are left out. A page that shows an email
   address or a phone number is not kept at all, as on the full pages. */
(() => {
  "use strict";
  const PRIVATE = /^\/(ask|embedded-tools|journal|personal-settings|manage|login|owner|api|search|work-packets|practice-tracks|document-review|my-work)(\/|$)/i;
  const IDENTIFIER = /\b\d{3}-\d{2}-\d{4}\b|\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b|[\w.+-]+@[\w-]+\.[\w.]+/;
  const clean = (text: string | null | undefined, max: number) => (text || "").replace(/\s+/g, " ").trim().slice(0, max);
  function pageText() {
    const main = document.querySelector("main#main") || document.querySelector("main");
    if (!main || main.closest("[data-private],[data-ask-private],[hidden],[inert],[aria-hidden='true']") || main.querySelector("[data-ask-search-results]")) return "";
    const copy = main.cloneNode(true) as Element;
    copy.querySelectorAll("input, textarea, select, button, script, style, noscript, [hidden], [aria-hidden='true'], nav, dialog, .ask-panel, [data-ask-panel], [data-private], [data-ask-private], [contenteditable], [inert], iframe, .personal-welcome")
      .forEach((node) => node.remove());
    copy.querySelectorAll("details:not([open]) > :not(summary)").forEach((node) => node.remove());
    copy.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, div, section, article, figure, figcaption, summary, td, th, br, dt, dd, a")
      .forEach((node) => node.after(" "));
    return clean(copy.textContent, 24000);
  }
  const clear = () => { try { sessionStorage.removeItem("ask-last-screen"); } catch { /* storage is optional */ } };
  window.addEventListener("pageshow", clear);
  function keep() {
    clear();
    const path = location.pathname;
    if (PRIVATE.test(path) || [...new URLSearchParams(location.search).keys()].some(key => /^(?:q|query|search|term|keywords?)$/i.test(key))) return;
    const screen = { path: path.slice(0, 300), title: clean(document.title, 300), text: pageText() || undefined };
    if (!screen.text || IDENTIFIER.test([screen.title, screen.text].join("\n"))) return;
    try {
      sessionStorage.setItem("ask-last-screen", JSON.stringify({ at: Date.now(), screen }));
    } catch {
      /* storage is optional */
    }
  }
  function leadsToAsk(target: EventTarget | null) {
    const link = target instanceof Element ? target.closest("a[href]") : null;
    if (!link) return false;
    try {
      return /^\/(ask|embedded-tools\/ask)(\/|$)/.test(new URL(link.getAttribute("href")!, location.href).pathname);
    } catch {
      return false;
    }
  }
  window.addEventListener("pointerdown", (event) => { if (leadsToAsk(event.target)) keep(); }, { capture: true, passive: true });
  window.addEventListener("click", (event) => { if (leadsToAsk(event.target)) keep(); }, { capture: true });
  window.addEventListener("keydown", (event) => { if ((event.key === "Enter" || event.key === " ") && leadsToAsk(event.target)) keep(); }, { capture: true });
})();

/* Page visit totals (owner decision, 2026-12-21): adds one to this page's monthly total. Only the page address is
   sent; nothing about the person. Automated browsers (our own checks) are not counted. */
(() => {
  "use strict";
  if (navigator.webdriver) return;
  try {
    fetch("/api/visits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ target: location.pathname }), keepalive: true }).catch(() => {});
  } catch {
    /* counting is optional */
  }
})();
