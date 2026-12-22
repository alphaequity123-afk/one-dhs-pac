"use client";

/**
 * The owner's preview: the learner player with the saved course in a frame the size of a chosen screen, opened at a
 * chosen slide in slide view or reading view. The player keeps the visit in memory only (data-preview), so nothing a
 * preview does changes a place saved in this browser.
 */
import Link from "next/link";
import { useId, useState } from "react";
import { WORDS } from "@/lib/slides/builder-words";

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
type View = "slide" | "reading";

export function SlidePreview({ courseId, title, slides, start }: { courseId: string; title: string; slides: { id: string; title: string }[]; start: string }) {
  const [size, setSize] = useState<SizeId>("wide");
  const [view, setView] = useState<View>("slide");
  const [slide, setSlide] = useState(start);
  const sizeName = useId(), viewName = useId(), slideId = useId(), areaId = useId();
  const { width, height } = PREVIEW_SIZES[size];
  const src = `/manage/slide-builder/api/courses/${encodeURIComponent(courseId)}/preview?start=${encodeURIComponent(slide)}&view=${view}`;
  return <div id="slide-builder" className="sb-root sb-preview">
    <p className="sb-back"><Link href={`/manage/slide-builder/${encodeURIComponent(courseId)}`}>{W.back}</Link></p>
    <h1>{W.title(title)}</h1>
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
          {slides.map((entry, index) => <option key={entry.id} value={entry.id}>{`${index + 1}. ${entry.title}`}</option>)}
        </select>
      </div>
    </div>
    <section className="sb-preview-area" aria-labelledby={areaId} tabIndex={0}>
      <h2 id={areaId} className="sr-only">{W.area}</h2>
      <iframe key={src} src={src} title={W.frame(title)} width={width} height={height} style={{ width, height }} data-preview-frame />
    </section>
  </div>;
}
