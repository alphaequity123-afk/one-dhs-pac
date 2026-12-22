"use client";

/**
 * The owner's preview: the learner player with the kept course in a frame the size of a chosen screen, opened at a
 * chosen slide in slide view or reading view. The player keeps the visit in memory only (data-preview), so nothing a
 * preview does changes a place a learner has saved.
 *
 * The framed page is the host's (lib/slides/host.ts). On the website a server makes it for the course. Where the
 * page is one fixed file, it asks the page that frames it for the course: this screen offers the learner's copy as
 * `window.slideBuilderPreview()` whenever it is given one.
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
  const sizeName = useId(), viewName = useId(), slideId = useId(), areaId = useId();
  const { width, height } = PREVIEW_SIZES[size];
  const src = host.frames.preview({ course: course.id, start: slide, view });

  // What the framed page is given when it asks: the course, and the slide and view chosen now.
  const give = useRef<PreviewGive | null>(null);
  give.current = learner ? { course: learner, start: slide, view } : null;
  useEffect(() => {
    if (!learner) return;
    const page = window as unknown as Record<string, unknown>;
    const offer = () => give.current;
    page[PREVIEW_GIVE] = offer;
    return () => { if (page[PREVIEW_GIVE] === offer) delete page[PREVIEW_GIVE]; };
  }, [learner]);

  return <div id="slide-builder" className="sb-root sb-preview">
    <p className="sb-back"><PlaceLink host={host} place={{ screen: "editor", course: course.id }}>{W.back}</PlaceLink></p>
    <h1>{W.title(course.title)}</h1>
    <p className="sb-help">{W.lead}</p>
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
    </div>
    <section className="sb-preview-area" aria-labelledby={areaId} tabIndex={0}>
      <h2 id={areaId} className="sr-only">{W.area}</h2>
      <iframe key={src} src={src} title={W.frame(course.title)} width={width} height={height} style={{ width, height }} data-preview-frame />
    </section>
  </div>;
}
