"use client";

/**
 * The course map: each section as a heading with its slides below. Each slide row has a checkbox for choosing several
 * slides, a button that opens the slide (with a small drawing of it, its title and its design), and a menu: Open,
 * Rename, Duplicate, Move up, Move down, Move to section, Change design and Delete (with Undo). Everything here works
 * by keyboard; nothing needs dragging.
 *
 * A section's heading opens and closes its slides, so a long course can be looked over and moved through a section at
 * a time. A course of more than FOLDED_FROM slides starts with only the section of the slide being worked on open;
 * going to a slide opens the section it is in. The controls for adding stay in place above the list as it scrolls.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { WORDS, BACKGROUND_NAMES } from "@/lib/slides/builder-words";
import { DESIGN_IDS, DESIGNS, type DesignId } from "@/lib/slides/designs";
import { allSlides, findSlide } from "@/lib/slides/draft";
import type { LearnerCourse } from "@/lib/slides/learner";
import { goesTo } from "@/lib/slides/rules";
import type { Slide } from "@/lib/slides/schema";
import type { EditorApi } from "./context";
import { Dialog, MenuButton, Problem } from "./fields";
import { Thumbnail, type Painter } from "./thumbnail";

/** A course with more slides than this starts with its other sections closed. */
export const FOLDED_FROM = 40;

type Asking =
  | { what: "rename-slide"; slide: string }
  | { what: "rename-section"; section: string }
  | { what: "move"; slides: string[] }
  | { what: "design"; slides: string[] }
  | null;

export function CourseMap({ api, slideId, learner, painter }: { api: EditorApi; slideId: string; learner: LearnerCourse; painter: Painter | null }) {
  const { course, change, openSlide } = api;
  const [checked, setChecked] = useState<string[]>([]);
  const [design, setDesign] = useState<DesignId>("title-and-text");
  const [asking, setAsking] = useState<Asking>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const designId = useId();
  const fieldId = useId();
  const slides = allSlides(course);
  /** Each slide's place in the course, which is what it is called by everywhere here. (Its own `number` is for a learner's saved progress, and stays with it wherever it goes.) */
  const placeOf = new Map(slides.map((slide, n) => [slide.id, n + 1]));
  const stillChecked = checked.filter(id => findSlide(course, id));
  const current = findSlide(course, slideId);

  // The sections whose slides are not shown. One added later is not among them, so it starts open.
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set(slides.length > FOLDED_FROM ? course.sections.filter(section => section.id !== current?.section.id).map(section => section.id) : []));
  const fold = (id: string, away: boolean) => setFolded(set => { if (set.has(id) === away) return set; const next = new Set(set); if (away) next.add(id); else next.delete(id); return next; });
  const here = current?.section.id;
  useEffect(() => { if (here) fold(here, false); }, [here, slideId]);
  // The open slide's row is brought into sight in the list, where the list is what scrolls. The page is left alone.
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = list.current?.querySelector(`[data-slide-button="${CSS.escape(slideId)}"]`)?.closest("li");
    if (!row || !list.current || list.current.scrollHeight <= list.current.clientHeight) return;
    const view = list.current.getBoundingClientRect(), at = row.getBoundingClientRect(), top = view.top + (row.closest(".sb-section")?.firstElementChild?.clientHeight ?? 0);
    if (at.top < top) list.current.scrollTop -= top - at.top + 8;
    else if (at.bottom > view.bottom) list.current.scrollTop += at.bottom - view.bottom + 8;
  }, [slideId, folded]);

  // What can be done with the chosen slides takes its room from the list. The rows stay where they are on the screen, so
  // the next check box is still under the pointer.
  const choosing = stillChecked.length > 0, bulk = useRef<HTMLDivElement>(null), taken = useRef(0);
  useLayoutEffect(() => {
    const height = bulk.current?.offsetHeight ?? 0;
    if (list.current) list.current.scrollTop += height - taken.current;
    taken.current = height;
  }, [choosing]);

  const ask = (next: Asking) => { setProblem(null); setAsking(next); };
  const finish = (tried: string | null) => { setProblem(tried); if (!tried) setAsking(null); };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("value") ?? "");
    if (!asking) return;
    if (asking.what === "rename-slide") finish(change({ do: "rename-slide", slide: asking.slide, title: value }));
    else if (asking.what === "rename-section") finish(change({ do: "rename-section", section: asking.section, title: value }));
    else if (asking.what === "move") finish(change({ do: "move-slides-to-section", slides: asking.slides, section: value }));
    else if (asking.what === "design") finish(change({ do: "change-design", slides: asking.slides, design: value as DesignId }));
  };

  const slideMenu = (slide: Slide) => [
    { label: WORDS.map.open, onSelect: () => openSlide(slide.id) },
    { label: WORDS.map.rename, onSelect: () => ask({ what: "rename-slide", slide: slide.id }) },
    { label: WORDS.map.duplicate, onSelect: () => change({ do: "duplicate-slides", slides: [slide.id] }) },
    { label: WORDS.map.moveUp, onSelect: () => change({ do: "move-slides", slides: [slide.id], by: -1 }), disabled: slides[0].id === slide.id },
    { label: WORDS.map.moveDown, onSelect: () => change({ do: "move-slides", slides: [slide.id], by: 1 }), disabled: slides.at(-1)!.id === slide.id },
    { label: WORDS.map.moveToSection, onSelect: () => ask({ what: "move", slides: [slide.id] }), disabled: course.sections.length < 2 },
    { label: WORDS.map.changeDesign, onSelect: () => ask({ what: "design", slides: [slide.id] }) },
    { label: WORDS.map.delete, onSelect: () => change({ do: "delete-slides", slides: [slide.id] }) },
  ];

  const askingTitle = asking?.what === "rename-slide" ? WORDS.map.renameTitle : asking?.what === "rename-section" ? WORDS.map.renameSection
    : asking?.what === "move" ? WORDS.map.moveTitle : asking?.what === "design" ? WORDS.map.designTitle : "";
  const askingSlide = asking && "slide" in asking ? findSlide(course, asking.slide)?.slide : undefined;
  const askingSection = asking?.what === "rename-section" ? course.sections.find(section => section.id === asking.section) : undefined;

  return <>
    <div className="sb-map-add">
      <h2 id="sb-map-heading">{WORDS.map.heading}</h2>
      <div className="sb-field">
        <label htmlFor={designId}>{WORDS.map.addSlideDesign}</label>
        <select id={designId} value={design} onChange={event => setDesign(event.target.value as DesignId)}>
          {DESIGN_IDS.map(id => <option key={id} value={id}>{DESIGNS[id].name}</option>)}
        </select>
      </div>
      <div className="sb-row">
        <button type="button" className="sb-button is-primary" onClick={() => change({ do: "add-slide", design, after: slideId })}>{WORDS.map.addSlide}</button>
        <button type="button" className="sb-button" onClick={() => change({ do: "add-section", after: current?.section.id })}>{WORDS.map.addSection}</button>
      </div>
    </div>

    {stillChecked.length ? <div ref={bulk} className="sb-bulk" role="group" aria-label={WORDS.map.withSelected}>
      <p>{WORDS.map.selected(stillChecked.length)}</p>
      <MenuButton label={WORDS.map.selectedMenu} items={[
        { label: WORDS.map.duplicate, onSelect: () => change({ do: "duplicate-slides", slides: stillChecked }) },
        { label: WORDS.map.moveToSection, onSelect: () => ask({ what: "move", slides: stillChecked }), disabled: course.sections.length < 2 },
        { label: WORDS.map.changeDesign, onSelect: () => ask({ what: "design", slides: stillChecked }) },
        { label: WORDS.map.delete, onSelect: () => { if (!change({ do: "delete-slides", slides: stillChecked })) setChecked([]); } },
      ]} />
      <button type="button" className="sb-button" onClick={() => setChecked([])}>{WORDS.map.clear}<span className="sr-only"> {WORDS.map.clearWhat}</span></button>
      <div className="sb-row">
        <button type="button" className="sb-button" onClick={() => change({ do: "move-slides", slides: stillChecked, by: -1 })}>{WORDS.map.moveUp}</button>
        <button type="button" className="sb-button" onClick={() => change({ do: "move-slides", slides: stillChecked, by: 1 })}>{WORDS.map.moveDown}</button>
      </div>
    </div> : null}

    <div ref={list} className="sb-map-list" data-map-list="">
      {course.sections.map((section, s) => <div className={`sb-section${folded.has(section.id) ? " is-folded" : ""}`} key={section.id}>
        <div className="sb-section-head">
          <h3 id={`sb-section-${section.id}`}>
            <button type="button" className="sb-section-button" data-focus-key={`section:${section.id}`} aria-expanded={!folded.has(section.id)}
              aria-controls={folded.has(section.id) ? undefined : `sb-slides-${section.id}`} onClick={() => fold(section.id, !folded.has(section.id))}>
              <span className="sb-section-title">{section.title}</span> <span className="sb-section-count">{WORDS.map.slides(section.slides.length)}</span>
            </button>
          </h3>
          <MenuButton label={WORDS.map.sectionMenu(section.title)} focusKey={`section-menu:${section.id}`} items={[
            { label: WORDS.map.renameSection, onSelect: () => ask({ what: "rename-section", section: section.id }) },
            { label: WORDS.map.moveUp, onSelect: () => change({ do: "move-section", section: section.id, by: -1 }), disabled: s === 0 },
            { label: WORDS.map.moveDown, onSelect: () => change({ do: "move-section", section: section.id, by: 1 }), disabled: s === course.sections.length - 1 },
            { label: WORDS.map.deleteSection, onSelect: () => change({ do: "delete-section", section: section.id }), disabled: course.sections.length < 2 },
          ]} />
        </div>
        {folded.has(section.id) ? null : <ol className="sb-slides" id={`sb-slides-${section.id}`} aria-labelledby={`sb-section-${section.id}`}>
          {section.slides.map(slide => {
            const open = slide.id === slideId;
            return <li key={slide.id} className={`sb-slide-row${open ? " is-open" : ""}`}>
              <input type="checkbox" id={`sb-check-${slide.id}`} checked={stillChecked.includes(slide.id)}
                onChange={event => setChecked(list => event.target.checked ? [...list, slide.id] : list.filter(id => id !== slide.id))} />
              <label htmlFor={`sb-check-${slide.id}`} className="sr-only">{WORDS.map.select(slide.title)}</label>
              <button type="button" className="sb-slide-button" aria-current={open ? "true" : undefined} onClick={() => openSlide(slide.id)} data-slide-button={slide.id} data-focus-first data-focus-key={`slide:${slide.id}`}>
                <Thumbnail slide={slide} learner={learner} painter={painter} />
                <span className="sb-slide-words">
                  <span className="sb-slide-title">{placeOf.get(slide.id)}. {slide.title}</span>
                  <span className="sb-slide-design sr-only">{WORDS.map.designOf(DESIGNS[slide.design].name)}{slide.background !== "white" ? `, ${BACKGROUND_NAMES[slide.background]}` : ""}</span>
                  {slide.extra ? <span className="sb-slide-extra">{WORDS.map.extraHelp}</span> : null}
                  {goesTo(slide).map(id => findSlide(course, id)?.slide).filter(Boolean).map(target => <span className="sb-slide-goes" key={target!.id}>{WORDS.map.goesTo(target!.title)}</span>)}
                </span>
              </button>
              <MenuButton label={WORDS.map.slideMenu(slide.title)} focusKey={`slide-menu:${slide.id}`} items={slideMenu(slide)} />
            </li>;
          })}
        </ol>}
      </div>)}
    </div>

    <Dialog open={asking !== null} title={askingTitle} onClose={() => setAsking(null)}>
      {asking ? <form onSubmit={submit} noValidate>
        {asking.what === "rename-slide" || asking.what === "rename-section" ? <div className="sb-field">
          <label htmlFor={fieldId}>{asking.what === "rename-slide" ? WORDS.map.renameLabel : WORDS.map.sectionTitle}</label>
          <input id={fieldId} name="value" type="text" defaultValue={askingSlide?.title ?? askingSection?.title ?? ""} autoFocus
            aria-invalid={problem ? true : undefined} aria-describedby={problem ? `${fieldId}-problem` : undefined} />
        </div> : null}
        {asking.what === "move" ? <div className="sb-field">
          <label htmlFor={fieldId}>{WORDS.map.moveLabel}</label>
          <select id={fieldId} name="value" autoFocus defaultValue={course.sections.find(section => !section.slides.some(slide => asking.slides.includes(slide.id)))?.id}>
            {course.sections.map(section => <option key={section.id} value={section.id}>{section.title}</option>)}
          </select>
        </div> : null}
        {asking.what === "design" ? <div className="sb-field">
          <label htmlFor={fieldId}>{WORDS.map.designLabel}</label>
          <select id={fieldId} name="value" autoFocus defaultValue={findSlide(course, asking.slides[0])?.slide.design}>
            {DESIGN_IDS.map(id => <option key={id} value={id}>{DESIGNS[id].name}</option>)}
          </select>
        </div> : null}
        <Problem id={`${fieldId}-problem`} text={problem} />
        <div className="sb-row">
          <button type="submit" className="sb-button is-primary">{WORDS.map.apply}</button>
          <button type="button" className="sb-button" onClick={() => setAsking(null)}>{WORDS.map.cancel}</button>
        </div>
      </form> : null}
    </Dialog>
  </>;
}
