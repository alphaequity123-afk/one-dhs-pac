"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { UnitId } from "@/lib/unit";
import { practiceExamples, practiceInvitation } from "@/lib/flow-examples";
import { LEARNING_PATHS } from "@/lib/learning/paths";
import { JOB_FAMILY_IDS } from "@/lib/workforce/matrix";
import { ActiveStep, type Activity } from "./use-flow-step";
import { onProfileChange, profile, welcome } from "@/public/profile.js";
import { allowedPlace, changePlace, readPlaces, showPlaces, watchPlaces, type Place } from "@/public/places";

export function MyPlaces({ unit }: { unit: UnitId }) {
  const home = usePathname() === "/";
  const greeting = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (greeting.current) return welcome(greeting.current, unit); }, [unit, home]);
  useEffect(() => { if (box.current) return showPlaces(box.current, unit); }, [unit]);
  return <>{home && <div data-private="" className="personal-welcome" ref={greeting} />}
    <div data-private="" className="my-places" ref={box} /></>;
}

export function StartPractice() {
  return <div className="practice-invite">
    <div>{practiceExamples.map(item => <a key={item.href} href={item.href}>{item.title}</a>)}
      <span>{practiceInvitation}</span></div>
  </div>;
}

// Preserve only published learning pathways. Discard other parameters, including draft context.
function destination(path: string, params: URLSearchParams, unit: UnitId) {
  const query = new URLSearchParams();
  if (path === "/work-through") {
    const examples = params.getAll("example");
    query.set("example", examples.length === 1 && examples[0] === "notice" ? "notice" : "meeting");
  }
  if (path.startsWith("/trainings/")) {
    const version = params.get("version");
    if (version && (version === "all-staff" || JOB_FAMILY_IDS.some(id => id === version))) query.set("version", version);
  }
  if (path === "/learn" || path.startsWith("/r/")) {
    const key = path === "/learn" ? "task" : "path";
    const task = LEARNING_PATHS.find(item => item.id === params.get(key));
    if (task) query.set(key, task.id);
    const family = JOB_FAMILY_IDS.find(id => id === params.get("family"));
    if (family && (path === "/learn" || task)) query.set("family", family);
  }
  if (unit === "dhs" && ["/start", "/learn/leadership", "/one-dsd/workplace", "/one-dsd/workplace/practice"].includes(path))
    query.set("full", "1");
  return path + (query.size ? "?" + query.toString() : "");
}

function chapters() {
  return Array.from(document.querySelectorAll<HTMLElement>("main h1, main h2, main h3"))
    .filter(h => !h.closest("nav, form, details, [data-ask-panel], [hidden], [aria-hidden=true]") && h.getClientRects().length);
}

function currentChapter() {
  let index = 0;
  chapters().forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.3) index = i; });
  return index;
}

function openChapter([index]: number[]) {
  const target = chapters()[index];
  if (!target) return;
  if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start" });
}

export function PlaceBar({ unit, workshop = false }: { unit: UnitId; workshop?: boolean }) {
  const path = usePathname();
  const params = useSearchParams();
  const step = useContext(ActiveStep);
  if ((path === "/") !== workshop) return null;
  const href = destination(path, params, unit);
  const hub = path === "/work" || (path === "/learn" && href === "/learn" && !params.has("q") && !params.has("browse"));
  return <>
    {hub && <><MyPlaces unit={unit} /><StartPractice /></>}
    {allowedPlace(href) && <SavePlace key={href} unit={unit} href={href} step={step?.path === path ? step : null} />}
  </>;
}

function SavePlace({ href, unit, step }: { href: string; unit: UnitId; step: Activity | null }) {
  const [previous, setPrevious] = useState<Place>();
  const [following, setFollowing] = useState(false);
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState("");
  const [resume, setResume] = useState(false);
  const last = useRef<Place | undefined>(undefined);
  const initial = useRef<Activity | null>(null);
  const kind = step?.kind ?? "reading";
  const [ready, setReady] = useState(false);
  const [preferences, setPreferences] = useState<ReturnType<typeof profile>>();
  const dismissed = useRef(false);
  const interactive = ["/", "/work-through", "/culture-navigator", "/practice-tracks", "/work-packets"].includes(href.split("?")[0]);
  const available = step ? !!step.position : !interactive && !!reading;

  useEffect(() => {
    setReady(true);
    const getPreferences = () => {
      const next = profile(unit);
      setPreferences(next);
      if (!next.automatic) {
        last.current = undefined;
        setFollowing(false);
      }
    };
    getPreferences();
    const stopProfile = onProfileChange(getPreferences);
    const update = () => {
      const saved = readPlaces(unit).find(p => p.href === href);
      setPrevious(saved);
      // Don't bring back a place removed or moved in another tab.
      if (JSON.stringify(last.current) !== JSON.stringify(saved)) {
        if (!saved && last.current) dismissed.current = true;
        last.current = undefined;
        setFollowing(false);
        setMessage("");
      }
    };
    const requested = () => setResume(window.location.hash === "#pick-up");
    update();
    requested();
    const stop = watchPlaces(unit, update);
    window.addEventListener("hashchange", requested);
    return () => { stop(); stopProfile(); window.removeEventListener("hashchange", requested); };
  }, [unit, href]);

  useEffect(() => {
    if (step || interactive) return;
    if (document.querySelector("main [data-unavailable]")) return;
    const title = document.querySelector("main h1")?.textContent?.trim();
    if (title && !document.title.includes("404")) setReading(title.slice(0, 120));
  }, [step, interactive, href]);

  useEffect(() => {
    if (!resume || !previous || previous.kind !== kind || (!step && !reading)) return;
    setResume(false);
    if (window.location.hash === "#pick-up")
      history.replaceState(history.state, "", window.location.pathname + window.location.search);
    last.current = previous;
    // The child publishes its restored position on the next render.
    // Never replace it with the initial step while that render is pending.
    initial.current = step;
    setFollowing(true);
    if (step) step.restore(previous.position);
    else requestAnimationFrame(() => openChapter(previous.position));
  }, [resume, previous, kind, step, reading]);

  function store(next: Place) {
    last.current = next;
    if (!changePlace(unit, href, next)) {
      dismissed.current = true;
      last.current = undefined;
      setFollowing(false);
      setMessage("This browser couldn’t save your place. You can keep this tab open and come back to it.");
      return;
    }
    setFollowing(true);
  }

  // Consent is given once on Home. Keep earlier work until the person follows
  // its return link or starts moving through the newly opened activity.
  const entry = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!preferences?.automatic || !available || following || resume || last.current || dismissed.current) return;
    if (window.location.hash === "#pick-up") return;
    const signature = JSON.stringify(step?.position ?? []);
    entry.current ??= signature;
    if (previous && entry.current === signature) return;
    const id = window.setTimeout(() => {
      if (dismissed.current || last.current || !profile(unit).automatic) return;
      store({ href, kind, position: step?.position ?? [currentChapter()], detail: (step?.detail || reading).slice(0, 150) });
    }, step ? 0 : 400);
    return () => window.clearTimeout(id);
  }, [preferences, available, following, resume, previous, href, unit, step, kind, reading]);

  useEffect(() => {
    if (!following || !last.current) return;
    if (step) {
      if (initial.current === step) return;
      initial.current = null;
      if (step.position && JSON.stringify(step.position) !== JSON.stringify(last.current.position))
        store({ href, kind, position: step.position, detail: step.detail.slice(0, 150) });
      return;
    }
    if (!reading) return;
    // Only after opt-in, follow headings on longer readings. No text selection, notes or pixel history.
    let frame = 0;
    function moved() {
      frame = 0;
      if (!last.current) return;
      const index = currentChapter();
      if (index !== last.current.position[0]) store({ href, kind, position: [index], detail: reading });
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(moved); }
    window.addEventListener("scroll", schedule, { passive: true });
    return () => { window.removeEventListener("scroll", schedule); cancelAnimationFrame(frame); };
  }, [following, step, href, kind, reading]);

  function save() {
    setMessage("");
    if (following) {
      dismissed.current = true;
      if (changePlace(unit, href)) setMessage("Your place has been removed.");
      else setMessage("This browser couldn’t remove your place. Please try again.");
    } else if (available) {
      initial.current = null;
      store({ href, kind, position: step?.position ?? [currentChapter()], detail: (step?.detail || reading).slice(0, 150) });
    }
  }

  if (!ready || preferences?.mode === "shared" || (!available && (!previous || following || href === "/" || (!step && !reading)))) return null;
  return <aside data-private="" className="save-place" aria-label="Return to this activity" data-following={following}>
    {!following && previous && <button type="button" onClick={() => setResume(true)}>Continue {previous.detail}</button>}
    {available && <button type="button" onClick={save}>
      {following ? "Remove saved place" : previous ? "Save this place instead" : "Save my place"}
    </button>}
    <span role="status">{message || (following
      ? "Your place updates as you go. Find your last three places on Home in this browser."
      : available ? "Come back from Home in this browser. Save notes and drafts separately." : "")}</span>
  </aside>;
}
