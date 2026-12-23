// A preference for this browser, never an identity or an authorization decision.
// Shared by the full application and the compact pages, which load it without a bundle.
// Nothing here is sent anywhere: it reads and writes this browser's own storage only.

const UNITS = ["dsd", "dhs"];
export function program() {
  const unit = typeof document !== "undefined" ? document.body?.dataset.program : "";
  return unit === "dsd" ? "dsd" : "dhs";
}
const own = unit => (UNITS.includes(unit) ? unit : program());
const profileKey = unit => "one-" + own(unit) + "-welcome-v1";
const placeKey = unit => "one-" + own(unit) + "-place-v1";
export const NAME_LIMIT = 40;
const neutral = mode => ({ mode, name: "", automatic: false, tips: false });

/** A preferred name as plain text: no control or direction-override characters, one line, 40 characters at most. */
export function cleanName(value) {
  if (typeof value !== "string") return "";
  return Array.from(value.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").trim().replace(/\s+/g, " "))
    .slice(0, NAME_LIMIT).join("").trim();
}

export function profile(unit) {
  try {
    const raw = localStorage.getItem(profileKey(unit));
    if (!raw) return neutral("new");
    const item = JSON.parse(raw);
    if (item?.mode === "personal")
      return { mode: "personal", name: cleanName(item.name), automatic: item.automatic !== false, tips: item.tips === true };
    return neutral(item?.mode === "skip" ? "skip" : "shared");
  } catch { return neutral("blocked"); }
}
/** Shared use, or a browser that keeps nothing: personal work is never written to storage. */
export function isShared(unit) {
  return ["shared", "blocked"].includes(profile(unit).mode);
}

// Work kept only for the open tab: practice notes, Ask handoffs and the learning trail.
const TAB_KEYS = /^(?:one-dhs-(?:ask-|applied-return-|learning-trail|journal-handoff)|ask-last-screen|ask-pending-question|leadership-development:|dsd-organizational-culture-workbook-|racism-practice:)/;
export function clearTab() {
  try {
    Object.keys(sessionStorage).filter(k => TAB_KEYS.test(k)).forEach(k => sessionStorage.removeItem(k));
  } catch { /* Storage may be disabled. */ }
}
// Unprotected drafts and progress that tools keep in this browser. Removed only when a person confirms shared use.
const DEVICE_KEYS = /^(?:pac-three-goal-plan:|one-dsd-structural-review-draft|elearning:|slide-course:|one-dsd-equity-everyday-learning-progress-v1|dsd-essentials-(?:preview-)?saved-v|one-dsd-(?:practice-plans|action-plans|decision-records|reflections|clas-planning-draft|requirements-crosswalk-draft)-v1$)/;
export function deviceDrafts() {
  try { return Object.keys(localStorage).filter(k => DEVICE_KEYS.test(k)); } catch { return []; }
}
export function clearDeviceDrafts() {
  try { deviceDrafts().forEach(k => localStorage.removeItem(k)); } catch { /* Storage may be disabled. */ }
}

export function onProfileChange(update, unit) {
  const key = profileKey(unit);
  let current = JSON.stringify(profile(unit));
  function changed() {
    const value = JSON.stringify(profile(unit));
    if (current === value) return;
    current = value;
    if (isShared(unit)) clearTab();
    update();
  }
  function fromTab(e) { if (e.key === null || e.key === key || e.key === placeKey(unit)) changed(); }
  window.addEventListener("storage", fromTab);
  window.addEventListener("pageshow", changed);
  window.addEventListener("profile-changed", changed);
  return () => {
    window.removeEventListener("storage", fromTab);
    window.removeEventListener("pageshow", changed);
    window.removeEventListener("profile-changed", changed);
  };
}

export function setProfile(unit, next) {
  const before = profile(unit);
  const value = next.mode === "personal"
    ? { mode: "personal", name: cleanName(next.name), automatic: next.automatic !== false, tips: !!next.tips }
    : neutral(next.mode === "skip" ? "skip" : "shared");
  try {
    if (value.mode !== "personal" || !value.automatic) localStorage.removeItem(placeKey(unit));
    if (value.mode === "shared" || (value.mode === "skip" && before.mode === "personal")) clearTab();
    localStorage.setItem(profileKey(unit), JSON.stringify(value));
  } catch { return false; }
  window.dispatchEvent(new Event("profile-changed"));
  return true;
}

// Where a person left off: one page of this site, by its address and title. Never a query, which can hold a search.
const NOT_A_PLACE = /^\/(?:$|welcome|ask|journal|personal-settings|manage|login|owner|api|essentials|embedded-tools|share|_next|recording-file|media)(?:\/|$)/;
export function placeFrom(path, title) {
  if (typeof path !== "string" || typeof title !== "string") return null;
  if (path.length > 200 || !/^\/[A-Za-z0-9\-._~/]*$/.test(path) || path.includes("//") || /\/\.\.?(?:\/|$)/.test(path)) return null;
  const href = path.length > 1 ? path.replace(/\/+$/, "").replace(/\.html$/, "") : path;
  if (NOT_A_PLACE.test(href)) return null;
  const name = title.split(" · ")[0].replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
  if (!name || /^Page unavailable$/i.test(name) || /^(?:One D[SH]S\b)/.test(name)) return null;
  return { href, title: name };
}
export function readPlace(unit) {
  const item = profile(unit);
  if (item.mode !== "personal" || !item.automatic) return null;
  try {
    const value = JSON.parse(localStorage.getItem(placeKey(unit)) || "null");
    return value && placeFrom(value.href, value.title);
  } catch { return null; }
}
export function rememberPlace(unit, path, title) {
  const item = profile(unit);
  if (item.mode !== "personal" || !item.automatic) return false;
  const place = placeFrom(path, title);
  if (!place) return false;
  try { localStorage.setItem(placeKey(unit), JSON.stringify(place)); } catch { return false; }
  return true;
}

// One editorial suggestion chosen entirely on this device from where the person left off. Pages exist on both units.
export function suggestionFor(place) {
  if (!place) return null;
  const at = prefix => place.href === prefix || place.href.startsWith(prefix + "/");
  if (["/learn", "/trainings", "/r", "/topics", "/library", "/research-and-evidence", "/understanding-into-action"].some(at))
    return ["Ready to put an idea to work?", "Try a situation in the Culture Navigator", "/culture-navigator"];
  if (["/culture-navigator", "/practice", "/one-dsd", "/equity-review", "/work"].some(at))
    return ["Something worth holding on to?", "Write a reflection in your journal", "/journal"];
  if (["/minnesota-communities", "/calendar", "/areas"].some(at))
    return ["Preparing to work with a community?", "Think it through with Ask", "/ask"];
  return null;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === false || value === undefined || value === null) continue;
    if (name === "className") node.className = value;
    else node.setAttribute(name, value === true ? "" : String(value));
  }
  node.append(...children.filter(child => child !== null && child !== undefined && child !== false));
  return node;
}

/**
 * The welcome on a home page. First visit: one quiet line offering a greeting by name (owner, 2026-12-21: a calmer
 * landing page). Choosing it opens the card that asks whose device this is and, optionally, what to call the
 * person. Neither takes focus on arrival, covers the page or stays after Not now or Escape.
 * On a personal device afterwards: a greeting, where they left off and one suggestion. Otherwise nothing.
 */
export function welcome(root, unit) {
  let note = "";
  function draw(focus) {
    const item = profile(unit);
    root.replaceChildren();
    root.className = "personal-welcome";
    if (note) {
      const thanks = el("p", { className: "pw-note", tabindex: "-1" }, note);
      root.append(thanks);
      if (focus) thanks.focus();
      return;
    }
    if (item.mode === "new") return firstVisit();
    if (item.mode === "personal") return greeting(item, focus);
    // Nothing replaces the card, so keep the keyboard on the page rather than losing it.
    if (focus) document.getElementById("main")?.focus({ preventScroll: true });
  }

  function firstVisit() {
    const id = "pw-" + Math.random().toString(36).slice(2, 8);
    const open = el("button", { type: "button", className: "pw-primary" }, "Set up a greeting");
    const skip = el("button", { type: "button", className: "pw-quiet" }, "Not now");
    const invite = el("section", { className: "pw-invite", "aria-labelledby": id + "-invite" },
      el("p", { id: id + "-invite", className: "pw-invite-text" }, el("strong", {}, "Welcome. "), "On a device that’s yours, we can greet you by name. It stays in this browser."),
      el("div", { className: "pw-actions" }, open, skip));
    root.append(invite);
    skip.addEventListener("click", () => { if (setProfile(unit, { mode: "skip" })) draw(true); });
    invite.addEventListener("keydown", event => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (setProfile(unit, { mode: "skip" })) draw(true);
    });
    open.addEventListener("click", () => { invite.remove(); fullCard(id); root.querySelector("input[name=device]")?.focus(); });
  }

  function fullCard(id) {
    const status = el("p", { className: "pw-status", role: "status" });
    const name = el("input", { id: id + "-name", name: "name", type: "text", maxlength: String(NAME_LIMIT), autocomplete: "off", spellcheck: "false", dir: "auto", "aria-describedby": id + "-hint" });
    const option = (value, title, detail, checked) => el("label", { className: "pw-option" },
      el("input", { type: "radio", name: "device", value, checked }),
      el("span", { className: "pw-option-text" }, el("span", { className: "pw-option-title" }, title), el("span", { className: "pw-option-detail" }, detail)));
    const nameRow = el("div", { className: "pw-field" },
      el("label", { for: id + "-name" }, "What should we call you?"),
      name,
      el("p", { className: "pw-hint", id: id + "-hint" }, "Optional. A first name or a nickname works well."));
    const save = el("button", { type: "submit", className: "pw-primary" }, "Save");
    const later = el("button", { type: "button", className: "pw-quiet" }, "Not now");
    const form = el("form", { className: "pw-form", autocomplete: "off", novalidate: true },
      el("fieldset", { className: "pw-device" },
        el("legend", {}, "Whose device is this?"),
        el("div", { className: "pw-options" },
          option("personal", "My own device", "Only I use this browser.", true),
          option("shared", "A shared device", "Others use it too, so nothing personal is kept.", false))),
      nameRow,
      el("div", { className: "pw-actions" }, save, later),
      status);
    const card = el("section", { className: "pw-card", "aria-labelledby": id + "-title" },
      el("div", { className: "pw-intro" },
        el("h2", { id: id + "-title", className: "pw-title" }, "Welcome"),
        el("p", { className: "pw-lead" }, "On a device that’s yours, we can greet you by name and help you pick up where you left off. It all stays in this browser.")),
      form);
    root.append(card);
    function device() { return form.querySelector("input[name=device]:checked")?.value === "shared" ? "shared" : "personal"; }
    form.addEventListener("change", () => {
      const shared = device() === "shared";
      nameRow.hidden = shared;
      name.disabled = shared;
      save.textContent = shared ? "Continue" : "Save";
    });
    function finish(value, thanks) {
      if (!setProfile(unit, value)) {
        status.textContent = "This browser isn’t keeping preferences right now, so we can’t remember this choice. You can still use the whole site.";
        return;
      }
      note = thanks;
      draw(true);
    }
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (device() === "shared") return finish({ mode: "shared" }, "Thank you. Nothing personal will be kept on this device.");
      finish({ mode: "personal", name: cleanName(name.value), automatic: true, tips: true }, "");
    });
    later.addEventListener("click", () => finish({ mode: "skip" }, ""));
    card.addEventListener("keydown", event => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      finish({ mode: "skip" }, "");
    });
  }

  function greeting(item, focus) {
    const id = "pw-" + Math.random().toString(36).slice(2, 8);
    const hello = el("h2", { id: id + "-hello", className: "pw-hello", tabindex: "-1" }, item.name ? "Good to see you, " + item.name + "." : "Good to see you again.");
    const place = readPlace(unit);
    const idea = item.tips ? suggestionFor(place) : null;
    const text = el("div", { className: "pw-greeting-text" }, hello,
      el("p", { className: "pw-links" },
        el("a", { href: "/journal" }, "Your journal"),
        el("a", { href: "/personal-settings" }, "Your name and privacy")));
    const aside = place ? el("div", { className: "pw-next" },
      el("a", { className: "pw-resume", href: place.href },
        el("span", { className: "pw-resume-label" }, "Pick up where you left off"),
        el("span", { className: "pw-sr" }, ": "),
        el("span", { className: "pw-resume-title" }, place.title)),
      idea ? el("p", { className: "pw-idea" }, idea[0] + " ", el("a", { href: idea[2] }, idea[1])) : null) : null;
    root.append(el("section", { className: "pw-greeting", "aria-labelledby": id + "-hello" }, text, aside));
    if (focus) hello.focus();
  }

  draw(false);
  return onProfileChange(() => { note = ""; draw(false); }, unit);
}
