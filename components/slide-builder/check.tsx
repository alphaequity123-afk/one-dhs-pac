"use client";

/**
 * The check before publishing (lib/slides/checks.ts), as a panel beside the editor and at the top of the Publish
 * dialog. Items that stop publishing come first. Each item is a button that opens its slide, tab and field and moves
 * the focus there. Words that run past their box are measured in a hidden copy of the canvas page, where each slide
 * is drawn at full size by the learner player.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import type { CheckItem, Overflow } from "@/lib/slides/checks";
import type { LearnerCourse, LearnerSlide } from "@/lib/slides/learner";
import { STAGE } from "@/lib/slides/look";

const C = WORDS.check;

type PlayerWindow = Window & { SlidePlayer?: { drawSlide(container: HTMLElement, slide: LearnerSlide, options?: Record<string, unknown>): HTMLElement } };

/**
 * Measures, slide by slide, the objects whose words run past their box. `run` starts a measurement of the course as it
 * is; the answer comes back through `overflow` (null while measuring). `page` is the host's canvas page.
 */
export function useOverflow(learner: LearnerCourse, page: string) {
  const [overflow, setOverflow] = useState<Overflow[] | null>(null);
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const [asked, setAsked] = useState(0);
  const latest = useRef(learner);
  latest.current = learner;
  const run = useCallback(() => { setOverflow(null); setAsked(n => n + 1); }, []);

  useEffect(() => {
    if (!asked || !frame) return;
    let live = true;
    const measure = async () => {
      const win = frame.contentWindow as PlayerWindow | null;
      const container = win?.document.getElementById("frame");
      if (!win?.SlidePlayer || !container) return false;
      await win.document.fonts?.ready;
      const found: Overflow[] = [];
      const course = latest.current;
      for (const section of course.sections) for (const slide of section.slides) {
        win.SlidePlayer.drawSlide(container, slide, { course, inert: true, view: "slide", site: "" });
        for (const node of container.querySelectorAll<HTMLElement>("[data-panel]")) { node.hidden = false; if (node.tagName === "DIALOG") node.setAttribute("open", ""); }
        for (const node of container.querySelectorAll<HTMLElement>("[data-object][hidden]")) node.hidden = false;
        // Titles are left out, as in the player: a title's box is drawn by its design.
        for (const node of container.querySelectorAll<HTMLElement>(".o[data-object]:not(.decor):not(.o-title)")) {
          if (node.scrollHeight > node.clientHeight + 2 || node.scrollWidth > node.clientWidth + 2) found.push({ slide: slide.id, object: node.dataset.object! });
        }
      }
      container.replaceChildren();
      if (live) setOverflow(found);
      return true;
    };
    const start = () => { void measure().then(done => { if (!done && live) window.setTimeout(start, 100); }); };
    start();
    return () => { live = false; };
  }, [asked, frame]);

  // The hidden page the slides are measured in: full stage size, off screen, out of the Tab order and away from
  // assistive technology.
  const measurer = asked ? <iframe ref={setFrame} src={page} title={C.measuring} aria-hidden="true" tabIndex={-1}
    className="sb-measure" width={STAGE.width} height={STAGE.height} /> : null;
  return { overflow, run, measurer, measuring: asked > 0 && overflow === null };
}

/** The two lists: what stops publishing, then the suggestions. */
export function CheckList({ items, onGo, adviceOpen = true }: { items: CheckItem[]; onGo: (item: CheckItem) => void; adviceOpen?: boolean }) {
  const stopsId = useId(), adviceId = useId();
  const stops = items.filter(item => item.stops), advice = items.filter(item => !item.stops);
  const entry = (item: CheckItem) => <li key={item.key} data-check={item.kind}>
    <button type="button" className="sb-link-button" onClick={() => onGo(item)}>
      <span className="sb-checks-where">{item.where}:</span> {item.words}
    </button>
  </li>;
  const adviceList = <ul className="sb-plain-list sb-checks-list" aria-labelledby={adviceId}>{advice.map(entry)}</ul>;
  return <>
    {stops.length ? <>
      <h3 id={stopsId} className="sb-checks-stops">{C.stopsHeading}</h3>
      <ul className="sb-plain-list sb-checks-list" aria-labelledby={stopsId}>{stops.map(entry)}</ul>
    </> : null}
    {advice.length ? adviceOpen
      ? <><h3 id={adviceId}>{C.adviceHeading}</h3>{adviceList}</>
      : <details className="sb-checks-advice"><summary><span id={adviceId}>{C.adviceHeading}</span> ({advice.length})</summary>{adviceList}</details>
      : null}
  </>;
}

/** The Check panel: a summary, both lists and "Check again". */
export function CheckPanel({ items, measuring, onGo, onAgain, onClose }: {
  items: CheckItem[]; measuring: boolean; onGo: (item: CheckItem) => void; onAgain: () => void; onClose: () => void;
}) {
  const headingId = useId();
  const stops = items.filter(item => item.stops).length;
  return <section id="sb-check-panel" className="sb-checks" aria-labelledby={headingId}>
    <div className="sb-checks-top">
      <h2 id={headingId} tabIndex={-1}>{C.heading}</h2>
      <div className="sb-row">
        <button type="button" className="sb-button" onClick={onAgain}>{C.again}</button>
        <button type="button" className="sb-button" onClick={onClose}>{C.close}</button>
      </div>
    </div>
    <p className="sb-help">{C.lead}</p>
    <p role="status" data-check-summary>{measuring ? C.measuring : items.length ? C.counts(stops, items.length - stops) : C.none}</p>
    {!measuring ? <CheckList items={items} onGo={onGo} /> : null}
  </section>;
}
