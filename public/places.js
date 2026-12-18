// Shared by the full app and the small, server-rendered One DHS pages.
// Only a known destination and a few numbers can be used to reopen an activity.
const key = unit => "one-" + unit + "-places-v1";
const destinations = [
  /^\/(?:culture-navigator|practice-tracks|work-packets)$/,
  /^\/work-through\?example=(?:meeting|notice)$/,
  /^\/trainings\/[a-z0-9-]+\?version=[a-z0-9-]+$/,
  /^\/learn\?(?:task|family)=[a-z0-9-]+(?:&family=[a-z0-9-]+)?$/,
  /^\/r\/[a-zA-Z0-9_-]+(?:\?path=[a-z0-9-]+(?:&family=[a-z0-9-]+)?)?$/,
  /^\/learn\/(?:adsa-goals|tools|equity-toolkit|racism-and-antiracism|equity-in-practice|leadership)(?:\/[a-zA-Z0-9_-]+){0,3}(?:\?full=1)?$/,
  /^\/(?:minnesota-communities|trainings|practice|decisions|staff-scenarios|equity-review|research-and-evidence|one-dsd\/workplace)(?:\/[a-zA-Z0-9_-]+){0,2}(?:\?full=1)?$/,
  /^\/(?:start|onboarding|equity-centered-practice|understanding-into-action|walkthrough)(?:\?full=1)?$/,
];
export function allowedPlace(href) {
  return typeof href === "string" && href.length <= 220 &&
    (href === "/" || destinations.some(pattern => pattern.test(href)));
}
function valid(place) {
  return place && allowedPlace(place.href) &&
    ["guide", "navigator", "course", "reading", "workshop", "tracks", "packet", "scenario"].includes(place.kind) &&
    typeof place.detail === "string" && place.detail.length > 0 && place.detail.length <= 150 &&
    Array.isArray(place.position) && place.position.length > 0 && place.position.length <= 8 &&
    place.position.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 86400);
}
export function readPlaces(unit) {
  try {
    const items = JSON.parse(localStorage.getItem(key(unit)) || "[]");
    return Array.isArray(items) ? items.filter(valid).slice(0, 3) : [];
  } catch { return []; }
}
export function changePlace(unit, href, next) {
  if (next && (next.href !== href || !valid(next))) return false;
  const items = readPlaces(unit).filter(item => item.href !== href);
  if (next) items.unshift(next);
  try {
    if (items.length) localStorage.setItem(key(unit), JSON.stringify(items.slice(0, 3)));
    else localStorage.removeItem(key(unit));
  } catch { return false; }
  window.dispatchEvent(new Event("places-changed"));
  return true;
}
export function watchPlaces(unit, update) {
  function onStorage(event) {
    if (event.key === null || event.key === key(unit)) update();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener("places-changed", update);
  window.addEventListener("pageshow", update);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("places-changed", update);
    window.removeEventListener("pageshow", update);
  };
}

// Build the same keyboard-accessible return links on both home pages.
// Treat everything read from browser storage as untrusted plain text.
export function showPlaces(root, unit) {
  const element = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  function draw() {
    const items = readPlaces(unit);
    root.replaceChildren();
    if (!items.length) return;
    const list = element("nav", "");
    list.setAttribute("aria-label", "Saved places");
    const heading = element("strong", "Pick up where you left off");
    list.append(heading);
    function row(item) {
      const line = element("div", "");
      const link = element("a", item.detail);
      link.href = item.href + "#pick-up";
      const remove = element("button", "Remove");
      remove.type = "button";
      remove.setAttribute("aria-label", "Remove " + item.detail + " from saved places");
      remove.addEventListener("click", () => {
        const status = element("span", "");
        status.setAttribute("role", "status");
        const removed = changePlace(unit, item.href);
        root.append(status);
        status.textContent = removed ? "Place removed." : "This browser couldn’t remove your place. Please try again.";
        (root.querySelector("a") || document.querySelector('a[href^="/work-through"]') || document.querySelector("main"))?.focus();
      });
      line.append(link, remove);
      return line;
    }
    list.append(row(items[0]));
    if (items.length > 1) {
      const more = element("details", "");
      more.append(element("summary", "Other places you saved"));
      items.slice(1).forEach(item => more.append(row(item)));
      list.append(more);
    }
    root.append(list);
  }
  draw();
  return watchPlaces(unit, draw);
}
