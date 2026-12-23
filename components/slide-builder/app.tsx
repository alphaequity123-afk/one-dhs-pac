"use client";

/**
 * Every screen of the slide builder in one page: the list of courses, a course's editor and its preview. It is for a
 * host with no address for each screen (lib/slides/host.ts, `PageNav`): a plain page, or the desktop application's
 * window. The website has a page for each screen instead (app/manage/slide-builder).
 *
 * The page shows the screen the host's navigation names. A course is opened through the host each time its editor or
 * preview is shown, so each starts from the course as it is kept. When the screen changes, the page's title changes
 * with it and focus moves to the new screen's heading.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { readVtt } from "@/lib/slides/captions";
import { allSlides, openCourse } from "@/lib/slides/draft";
import type { PageNav, Place, SlideHost, SlideMedia, SlideStore } from "@/lib/slides/host";
import { learnerCourse, type LearnerCourse } from "@/lib/slides/learner";
import type { Cue, SlideCourse } from "@/lib/slides/schema";
import { CourseList } from "./course-list";
import { SlideEditor } from "./editor";
import { PlaceLink } from "./nav";
import { SlidePreview } from "./preview";

export type PageHost = SlideHost & { nav: PageNav };

type Open = { place: Place } & (
  | { state: "failed"; problems: string[] }
  | { state: "open"; opening: number; store: SlideStore; course: SlideCourse; learner?: LearnerCourse }
);

// Each opening of a course has a number, so its screen starts afresh with the store that opening gave.
let openings = 0;

/**
 * The learner's copy of a kept course, for a preview page that asks the builder for it: each file at the address the
 * host loads it from, and the cues of captions kept in files, read through the host.
 */
export async function learnerFor(course: SlideCourse, media: SlideMedia): Promise<LearnerCourse> {
  const cues = new Map<string, Cue[]>();
  await Promise.all(course.media.filter(item => item.kind === "captions" && item.src && !item.cues).map(async item => {
    try {
      const text = await media.captions(item.src ?? "");
      if (text !== null) cues.set(item.id, readVtt(text));
    } catch { /* the captions are left out; the check lists captions that are missing */ }
  }));
  return learnerCourse(course, { src: item => media.address(item.src ?? ""), cues: item => cues.get(item.id) });
}

export function SlideBuilderApp({ host, notes }: { host: PageHost;
  /** What the page around the builder has to say about the courses, shown with the list of them. */
  notes?: ReactNode;
}) {
  const product = host.words?.product ?? WORDS.product;
  const place = useSyncExternalStore(host.nav.watch, host.nav.place, host.nav.place);
  const [open, setOpen] = useState<Open | null>(null);
  // Counts the tries at opening this place, so "Try again" opens it once more.
  const [tries, setTries] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const course = place.screen === "list" ? null : place.course;

  useEffect(() => {
    if (course === null) { setOpen(null); return; }
    let live = true;
    void (async () => {
      let next: Open;
      try {
        const opened = await host.open(course);
        const file = opened.ok ? openCourse(opened.store.file) : null;
        if (!opened.ok) next = { place, state: "failed", problems: opened.problems };
        else if (!file?.ok) next = { place, state: "failed", problems: file?.problems.slice(0, 10) ?? [] };
        else {
          const learner = place.screen === "preview" ? await learnerFor(file.course, opened.store.media) : undefined;
          next = { place, state: "open", opening: ++openings, store: opened.store, course: file.course, ...(learner ? { learner } : {}) };
        }
      } catch {
        next = { place, state: "failed", problems: [] };
      }
      if (live) setOpen(next);
    })();
    return () => { live = false; };
  }, [host, place, course, tries]);

  // What is on the screen for this place: nothing yet while its course opens.
  const here = open?.place === place ? open : null;
  const shown = place.screen === "list" ? "list" : here?.state ?? null;
  const title = place.screen === "list" || here?.state !== "open" ? product
    : `${place.screen === "preview" ? WORDS.preview.title(here.course.title) : here.course.title} - ${product}`;

  // A new screen: the page's title names it, and focus moves to its heading. Not for the screen the page opens on.
  const last = useRef<Place | null>(null);
  useEffect(() => {
    if (shown === null) return;
    document.title = title;
    const moved = last.current !== null && last.current !== place;
    last.current = place;
    if (!moved) return;
    const heading = root.current?.querySelector<HTMLElement>("h1");
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus();
  }, [shown, place, title]);

  let screen;
  if (place.screen === "list") {
    screen = <div className="sb-shell"><CourseList host={host} place={place} notes={notes} /></div>;
  } else if (!here) {
    screen = <div className="sb-root sb-shell" data-opening="">
      <h1>{product}</h1>
      <p role="status">{WORDS.shell.opening}</p>
    </div>;
  } else if (here.state === "failed") {
    screen = <div className="sb-root sb-shell" data-not-opened="">
      <p className="sb-back"><PlaceLink host={host} place={{ screen: "list" }}>{WORDS.editor.backToList}</PlaceLink></p>
      <h1>{product}</h1>
      <div className="sb-problems">
        <p>{WORDS.shell.notOpened}</p>
        {here.problems.length ? <ul>{here.problems.map((problem, index) => <li key={index}>{problem}</li>)}</ul> : null}
      </div>
      <div className="sb-row"><button type="button" className="sb-button" onClick={() => { setOpen(null); setTries(tries + 1); }}>{WORDS.shell.tryAgain}</button></div>
    </div>;
  } else if (place.screen === "preview") {
    const slides = allSlides(here.course).map(slide => ({ id: slide.id, title: slide.title }));
    const start = place.slide !== undefined && slides.some(slide => slide.id === place.slide) ? place.slide : slides[0].id;
    screen = <SlidePreview key={here.opening} host={host} course={{ id: here.store.id, title: here.course.title, slides }} start={start} learner={here.learner} />;
  } else {
    screen = <SlideEditor key={here.opening} host={host} store={here.store} start={place.slide} />;
  }
  return <div ref={root} className="sb-app" data-screen={place.screen}>{screen}</div>;
}
