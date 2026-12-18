import { changePlace, readPlaces, watchPlaces } from "/places.js";
import { isShared, profile } from "/profile.js";

// These pages have no React bundle. Remember only the public section or practice
// being read. The choices inside a situation are never part of the saved place.
export function offerReturn(root) {
  const href = location.pathname;
  const title = document.querySelector("main h1").textContent.trim();
  const sections = [...document.querySelectorAll("main h1, main h2, .practice-list > details > summary")]
    .filter(node => !node.closest(".ask-panel, dialog"));
  const button = document.createElement("button");
  button.type = "button";
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  root.append(button, status);
  root.hidden = false;
  let active;
  const saved = () => readPlaces("dhs").find(item => item.href === href && item.kind === "reading");

  function display() {
    root.hidden = isShared("dhs");
    button.textContent = active ? "Remove saved place" : saved() ? "Save this place instead" : "Save my place";
    status.textContent = active ? "Your place updates as you go. Find your last three places on Home in this browser."
      : "Come back from Home in this browser. Save notes and drafts separately.";
  }
  function current() {
    let index = 0;
    sections.forEach((node, i) => {
      if (node.getBoundingClientRect().top < innerHeight * .3) index = i;
    });
    // A short case may open near the end of the page without crossing that line.
    const open = sections.findIndex(node => node.matches("details[open] > summary"));
    if (open >= 0 && sections[open].getBoundingClientRect().top < innerHeight &&
      sections[open].parentElement.getBoundingClientRect().bottom > 0) return open;
    return index;
  }
  function update(index) {
    if (active?.position[0] === index) return;
    const label = sections[index].textContent.trim();
    active = { href, kind: "reading", position: [index], detail: (index ? title + " · " + label : title).slice(0, 150) };
    if (!changePlace("dhs", href, active)) {
      active = undefined;
      display();
      status.textContent = "This browser couldn’t save your place. You can keep this tab open and come back to it.";
    }
  }
  button.addEventListener("click", () => {
    if (!active) update(current());
    else if (changePlace("dhs", href)) status.textContent = "Your place has been removed.";
    else status.textContent = "This browser couldn’t remove your place. Please try again.";
  });
  watchPlaces("dhs", () => {
    if (JSON.stringify(saved()) !== JSON.stringify(active)) active = undefined;
    display();
  });
  display();
  const place = saved();
  if (!place && profile("dhs").automatic) update(current());
  if (place && location.hash === "#pick-up") {
    const node = sections[place.position[0]];
    if (node) {
      active = place;
      display();
      history.replaceState(history.state, "", href);
      if (node.matches("summary")) node.parentElement.open = true;
      else node.tabIndex = -1;
      node.focus({ preventScroll: true });
      node.scrollIntoView({ block: "start" });
    }
  }
  sections.forEach((node, i) => {
    if (node.matches("summary")) node.parentElement.addEventListener("toggle", () => {
      if (active && node.parentElement.open) update(i);
    });
  });
  let frame;
  window.addEventListener("scroll", () => {
    if (!active || frame) return;
    frame = requestAnimationFrame(() => { frame = 0; if (active) update(current()); });
  }, { passive: true });
}
