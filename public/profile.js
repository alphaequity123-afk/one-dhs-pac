// A preference for this browser, never an identity or an authorization decision.
const program = () => typeof document !== "undefined" && document.body?.dataset.program === "dsd" ? "dsd" : "dhs";
const profileKey = unit => "one-" + unit + "-welcome-v1";
const neutral = mode => ({ mode, name: "", automatic: false, tips: false });
function clean(value) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").trim().replace(/\s+/g, " ").slice(0, 40) : "";
}
export function profile(unit = program()) {
  try {
    const raw = localStorage.getItem(profileKey(unit));
    if (!raw) return neutral("new");
    const item = JSON.parse(raw);
    if (item?.mode === "personal" && typeof item.name === "string")
      return { mode: "personal", name: clean(item.name), automatic: item.automatic === true, tips: item.tips === true };
    return neutral(item?.mode === "skip" ? "skip" : "shared");
  } catch { return neutral("blocked"); }
}
export function isShared(unit = program()) {
  return ["shared", "blocked"].includes(profile(unit).mode);
}
function clearTab() {
  try {
    const pattern = /^(?:one-dhs-(?:ask-|applied-return-|learning-trail)|ask-last-screen|ask-pending-question|work-lens-|leadership-development:|dsd-organizational-culture-workbook-|racism-practice:)/;
    Object.keys(sessionStorage).filter(k => pattern.test(k)).forEach(k => sessionStorage.removeItem(k));
  } catch { /* Storage may be disabled. */ }
}
export function onProfileChange(update) {
  const key = profileKey(program());
  let current = JSON.stringify(profile());
  function changed() {
    const value = JSON.stringify(profile());
    if (current === value) return;
    current = value;
    if (isShared()) clearTab();
    update();
  }
  function fromTab(e) { if (e.key === null || e.key === key) changed(); }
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
  const value = next.mode === "personal"
    ? { mode: "personal", name: clean(next.name), automatic: !!next.automatic, tips: !!next.tips }
    : neutral(next.mode === "skip" ? "skip" : "shared");
  try {
    if (value.mode === "shared" || (value.mode === "skip" && profile(unit).mode === "personal")) {
      clearTab();
      localStorage.removeItem("one-" + unit + "-places-v1");
    }
    localStorage.setItem(profileKey(unit), JSON.stringify(value));
  } catch { return false; }
  window.dispatchEvent(new Event("profile-changed"));
  return true;
}

function el(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}
export function welcome(root, unit) {
  function draw(edit = false, focus = false) {
    const item = profile(unit);
    root.replaceChildren();
    const title = el("strong");
    title.tabIndex = -1;
    const status = el("span");
    status.setAttribute("role", "status");
    const action = (label, handle) => {
      const button = el("button", label);
      button.type = "button";
      button.addEventListener("click", handle);
      return button;
    };
    const save = value => {
      if (!setProfile(unit, value)) {
        status.textContent = "Your browser couldn’t keep that preference. You can still explore the site.";
        return;
      }
      draw(false, true);
    };
    root.append(title);
    if (item.mode === "blocked") {
      title.textContent = "Welcome. What would you like to work on today?";
      return;
    }
    if (item.mode === "new" || edit) {
      const name = el("input");
      name.id = "preferred-name";
      name.maxLength = 40;
      name.autocomplete = "off";
      name.value = item.name;
      name.dir = "auto";
      name.placeholder = "First name or nickname (optional)";
      const label = el("label", "What would you like us to call you?");
      label.htmlFor = name.id;
      title.append(label);
      const form = el("form");
      form.autocomplete = "off";
      const remember = el("button", edit ? "Save preferences" : "Remember me here");
      remember.type = "submit";
      const options = el("details");
      options.append(el("summary", "What this browser remembers"));
      function toggle(copy, enabled) {
        const field = el("input");
        field.type = "checkbox";
        field.checked = enabled;
        const row = el("label");
        row.append(field, document.createTextNode(" " + copy));
        options.append(row);
        return field;
      }
      const automatic = toggle("Keep my last three places automatically", item.mode !== "personal" || item.automatic);
      const tips = toggle("Offer a suggestion based on my last activity", item.mode !== "personal" || item.tips);
      options.append(el("p", "Your greeting and places are visible to anyone using this browser profile. Your answers and writing are kept separate."));
      if (item.mode === "personal") options.append(action("Forget my name and recent places", () => {
        if (window.confirm("Clear your name and recent places for this site? Your protected folio will stay here.")) save({ mode: "skip" });
      }));
      const shared = action("Use a shared device", () => {
        if (item.mode !== "new" || root.parentElement?.querySelector(".my-places nav")) {
          if (!window.confirm("Switch to shared use? This clears your greeting and recent places on this site. Your folio will lock. Keep a copy of unsaved work in other tabs first.")) return;
        }
        save({ mode: "shared" });
      });
      name.setAttribute("aria-describedby", "remember-here");
      const help = el("p", item.mode === "shared" ? "Only personalize a browser you use alone. Earlier bookmarks and learning progress may reappear." : "On your own device, we can greet you and keep your place automatically.");
      help.id = "remember-here";
      form.append(name, remember, action(edit ? "Cancel" : "Skip", () => edit ? draw(false, true) : save({ mode: "skip" })), shared, help, options);
      form.addEventListener("submit", event => {
        event.preventDefault();
        save({ mode: "personal", name: name.value, automatic: automatic.checked, tips: tips.checked });
      });
      root.append(form);
      if (focus) name.focus();
    } else {
      title.textContent = item.mode === "personal" ? (item.name ? "Hi, " + item.name + ". Welcome back." : "Welcome back.")
        : "Welcome. What would you like to work on today?";
      if (item.mode === "personal") {
        const work = el("a", "My Work Folio");
        work.href = "/work-packets?view=folio";
        root.append(work);
      }
      root.append(action(item.mode === "personal" ? "Change preferences" : item.mode === "shared" ? "Shared device settings" : "Personalize this browser", () => draw(true, true)));
      if (focus) title.focus();
    }
    root.append(status);
  }
  draw();
  return onProfileChange(() => draw());
}
