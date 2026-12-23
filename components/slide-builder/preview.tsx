"use client";

/**
 * The owner's preview: the learner player with the kept course in a frame the size of a chosen screen, opened at a
 * chosen slide in slide view or reading view. The player keeps the visit in memory only (data-preview), so nothing a
 * preview does changes a place a learner has saved. The way back opens the editor at the slide chosen here.
 *
 * The framed page is the host's (lib/slides/host.ts). On the website a server makes it for the course. Where the
 * page is one fixed file, it asks the page that frames it for the course: this screen offers the learner's copy as
 * `window.slideBuilderPreview()` whenever it is given one.
 *
 * The wide screen is larger than the room most windows have. It is then drawn smaller, whole: the learner's page still
 * has the size chosen and is laid out for it. In an application's window the preview fills the window (the sheet's
 * --sb-held), so the whole screen is always in sight there. On a page that scrolls, in a window so low that its words
 * would be too small to read, it takes the width there is. In a window so narrow that even that is too small (or with
 * larger text, which makes a window small), it keeps its size and scrolls inside its own area, as the others do.
 */
import { useEffect, useId, useRef, useState } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { PREVIEW_GIVE, type PreviewGive, type SlideHost, type View } from "@/lib/slides/host";
import type { LearnerCourse } from "@/lib/slides/learner";
import { PlaceLink } from "./nav";

const W = WORDS.preview;

/** The sizes: three screens, and the widths a 1280-pixel screen has at 200 and 400 percent zoom. */
export const PREVIEW_SIZES = {
  wide: { width: 1280, height: 800 },
  tablet: { width: 820, height: 1180 },
  phone: { width: 390, height: 844 },
  zoomed: { width: 640, height: 400 },
  narrow: { width: 320, height: 256 },
} as const;
type SizeId = keyof typeof PREVIEW_SIZES;
/** The line around the frame, the room around it in its area, the room under that area, and the least a screen is drawn at: on a page that scrolls, and where the area has the window's height. */
const LINE = 2, AROUND = 24, UNDER = 26, LEAST = 0.55, LEAST_HELD = 0.4;

/** How large the wide screen is drawn, 1 being its own size: all of it in sight under the controls, or else all of its width. */
function useWhole(size: SizeId) {
  const area = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const node = area.current;
    if (!node || size !== "wide" || typeof ResizeObserver === "undefined") { setScale(1); return; }
    const fit = () => {
      const { width, height } = PREVIEW_SIZES[size], top = node.getBoundingClientRect().top + window.scrollY;
      // The area's own size is read with its line and without what is in it, so a scroll bar never changes the answer.
      const held = getComputedStyle(node).getPropertyValue("--sb-held").trim() === "1", least = held ? LEAST_HELD : LEAST;
      const across = (node.offsetWidth - LINE - AROUND) / (width + LINE), down = ((held ? node.offsetHeight - LINE : window.innerHeight - top - UNDER) - AROUND) / (height + LINE);
      const most = down < least ? across : Math.min(across, down);
      setScale(most >= 1 || most < least ? 1 : Math.floor(most * 1000) / 1000);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(document.documentElement);
    watch.observe(node);
    if (node.previousElementSibling) watch.observe(node.previousElementSibling);
    window.addEventListener("resize", fit);
    return () => { watch.disconnect(); window.removeEventListener("resize", fit); };
  }, [size]);
  return { area, scale };
}

export function SlidePreview({ host, course, start, learner }: {
  host: SlideHost;
  course: { id: string; title: string; slides: { id: string; title: string }[] };
  start: string;
  /** The learner's copy of the course, for a framed page that asks this one for it. */
  learner?: LearnerCourse;
}) {
  const [size, setSize] = useState<SizeId>("wide");
  const [view, setView] = useState<View>("slide");
  const [slide, setSlide] = useState(start);
  const [download, setDownload] = useState(false);
  const sizeName = useId(), viewName = useId(), slideId = useId(), areaId = useId();
  const { width, height } = PREVIEW_SIZES[size];
  const { area, scale } = useWhole(size);
  const src = host.frames.preview({ course: course.id, start: slide, view });

  // What the framed page is given when it asks: the course, and the slide and view chosen now.
  const give = useRef<PreviewGive | null>(null);
  give.current = learner ? { course: learner, start: slide, view, pressed: setDownload } : null;
  useEffect(() => setDownload(false), [src]);
  useEffect(() => {
    if (!learner) return;
    const page = window as unknown as Record<string, unknown>;
    const offer = () => give.current;
    page[PREVIEW_GIVE] = offer;
    return () => { if (page[PREVIEW_GIVE] === offer) delete page[PREVIEW_GIVE]; };
  }, [learner]);

  return <div id="slide-builder" className="sb-root sb-preview">
    <div className="sb-topbar">
      <p className="sb-back"><PlaceLink host={host} place={{ screen: "editor", course: course.id, slide }}>{W.back}</PlaceLink></p>
      <h1 className="sb-course-title">{W.title(course.title)}</h1>
    </div>
    <div className="sb-preview-controls">
      <fieldset>
        <legend>{W.size}</legend>
        {(Object.keys(PREVIEW_SIZES) as SizeId[]).map(id => <div className="sb-radio" key={id}>
          <input type="radio" id={`${sizeName}-${id}`} name={sizeName} value={id} checked={size === id} onChange={() => setSize(id)} data-size={id} />
          <label htmlFor={`${sizeName}-${id}`}>{W.sizes[id]}</label>
        </div>)}
      </fieldset>
      <fieldset>
        <legend>{W.view}</legend>
        {(["slide", "reading"] as View[]).map(id => <div className="sb-radio" key={id}>
          <input type="radio" id={`${viewName}-${id}`} name={viewName} value={id} checked={view === id} onChange={() => setView(id)} data-view={id} />
          <label htmlFor={`${viewName}-${id}`}>{W.views[id]}</label>
        </div>)}
      </fieldset>
      <div className="sb-field">
        <label htmlFor={slideId}>{W.slide}</label>
        <select id={slideId} value={slide} onChange={event => setSlide(event.target.value)} data-start>
          {course.slides.map((entry, index) => <option key={entry.id} value={entry.id}>{`${index + 1}. ${entry.title}`}</option>)}
        </select>
      </div>
      <p className={download ? "sb-notice" : "sb-help"} role="status" data-preview-says="">{download ? W.notSaved : W.lead}</p>
    </div>
    <section ref={area} className="sb-preview-area" aria-labelledby={areaId} tabIndex={0}>
      <h2 id={areaId} className="sr-only">{W.area}</h2>
      <div className="sb-preview-screen" style={{ width: (width + LINE) * scale, height: (height + LINE) * scale }}>
        <iframe key={src} src={src} title={W.frame(course.title)} width={width} height={height} style={{ width, height, ...(scale < 1 ? { transform: `scale(${scale})` } : {}) }} data-preview-frame />
      </div>
    </section>
  </div>;
}
