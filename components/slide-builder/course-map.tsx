"use client";

/**
 * The course map: each section as a heading with its slides below. Each slide row has a checkbox for choosing several
 * slides, a button that opens the slide (with a small drawing of it, its title and its design), and a menu: Open,
 * Rename, Duplicate, Move up, Move down, Move to section, Change design and Delete (with Undo). Everything here works
 * by keyboard; nothing needs dragging.
 */
import { useId, useState, type FormEvent } from "react";
import { WORDS, BACKGROUND_NAMES } from "@/lib/slides/builder-words";
import { DESIGN_IDS, DESIGNS, type DesignId } from "@/lib/slides/designs";
import { allSlides, findSlide } from "@/lib/slides/draft";
import { STAGE } from "@/lib/slides/look";
import { goesTo } from "@/lib/slides/rules";
import type { Slide } from "@/lib/slides/schema";
import type { EditorApi } from "./context";
import { Dialog, MenuButton, Problem } from "./fields";

type Asking =
  | { what: "rename-slide"; slide: string }
  | { what: "rename-section"; section: string }
  | { what: "move"; slides: string[] }
  | { what: "design"; slides: string[] }
  | null;

/** A small drawing of the slide's boxes, for finding a slide by its shape. Hidden from screen readers. */
function Thumbnail({ slide }: { slide: Slide }) {
  const pct = (value: number, of: number) => `${(value / of) * 100}%`;
  return <span className={`sb-thumb bg-${slide.background}`} aria-hidden="true">
    {slide.objects.map(object => <span key={object.id} className={`sb-thumb-box is-${object.kind}`}
      style={{ left: pct(object.box.x, STAGE.width), top: pct(object.box.y, STAGE.height), width: pct(object.box.w, STAGE.width), height: pct(object.box.h, STAGE.height) }} />)}
  </span>;
}

export function CourseMap({ api, slideId }: { api: EditorApi; slideId: string }) {
  const { course, change, openSlide } = api;
  const [checked, setChecked] = useState<string[]>([]);
  const [design, setDesign] = useState<DesignId>("title-and-text");
  const [asking, setAsking] = useState<Asking>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const designId = useId();
  const fieldId = useId();
  const slides = allSlides(course);
  const stillChecked = checked.filter(id => findSlide(course, id));
  const current = findSlide(course, slideId);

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
    <h2 id="sb-map-heading">{WORDS.map.heading}</h2>
    <div className="sb-map-add">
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

    {stillChecked.length ? <div className="sb-bulk" role="group" aria-label={WORDS.map.withSelected}>
      <p>{WORDS.map.selected(stillChecked.length)}</p>
      <div className="sb-row">
        <button type="button" className="sb-button" onClick={() => change({ do: "duplicate-slides", slides: stillChecked })}>{WORDS.map.duplicate}</button>
        <button type="button" className="sb-button" onClick={() => change({ do: "move-slides", slides: stillChecked, by: -1 })}>{WORDS.map.moveUp}</button>
        <button type="button" className="sb-button" onClick={() => change({ do: "move-slides", slides: stillChecked, by: 1 })}>{WORDS.map.moveDown}</button>
        <button type="button" className="sb-button" aria-disabled={course.sections.length < 2 || undefined} onClick={() => { if (course.sections.length > 1) ask({ what: "move", slides: stillChecked }); }}>{WORDS.map.moveToSection}</button>
        <button type="button" className="sb-button" onClick={() => ask({ what: "design", slides: stillChecked })}>{WORDS.map.changeDesign}</button>
        <button type="button" className="sb-button" onClick={() => { if (!change({ do: "delete-slides", slides: stillChecked })) setChecked([]); }}>{WORDS.map.delete}</button>
        <button type="button" className="sb-button" onClick={() => setChecked([])}>{WORDS.map.clearSelection}</button>
      </div>
    </div> : null}

    {course.sections.map((section, s) => <div className="sb-section" key={section.id}>
      <div className="sb-section-head">
        <h3 id={`sb-section-${section.id}`}>{section.title}</h3>
        <MenuButton label={WORDS.map.sectionMenu(section.title)} focusKey={`section-menu:${section.id}`} items={[
          { label: WORDS.map.renameSection, onSelect: () => ask({ what: "rename-section", section: section.id }) },
          { label: WORDS.map.moveUp, onSelect: () => change({ do: "move-section", section: section.id, by: -1 }), disabled: s === 0 },
          { label: WORDS.map.moveDown, onSelect: () => change({ do: "move-section", section: section.id, by: 1 }), disabled: s === course.sections.length - 1 },
          { label: WORDS.map.deleteSection, onSelect: () => change({ do: "delete-section", section: section.id }), disabled: course.sections.length < 2 },
        ]} />
      </div>
      <ol className="sb-slides" aria-labelledby={`sb-section-${section.id}`}>
        {section.slides.map(slide => {
          const open = slide.id === slideId;
          return <li key={slide.id} className={`sb-slide-row${open ? " is-open" : ""}`}>
            <input type="checkbox" id={`sb-check-${slide.id}`} checked={stillChecked.includes(slide.id)}
              onChange={event => setChecked(list => event.target.checked ? [...list, slide.id] : list.filter(id => id !== slide.id))} />
            <label htmlFor={`sb-check-${slide.id}`} className="sr-only">{WORDS.map.select(slide.title)}</label>
            <button type="button" className="sb-slide-button" aria-current={open ? "true" : undefined} onClick={() => openSlide(slide.id)} data-slide-button={slide.id} data-focus-first data-focus-key={`slide:${slide.id}`}>
              <Thumbnail slide={slide} />
              <span className="sb-slide-words">
                <span className="sb-slide-title">{slide.number}. {slide.title}</span>
                <span className="sb-slide-design">{WORDS.map.designOf(DESIGNS[slide.design].name)}{slide.background !== "white" ? `, ${BACKGROUND_NAMES[slide.background]}` : ""}</span>
                {slide.extra ? <span className="sb-slide-extra">{WORDS.map.extraHelp}</span> : null}
                {goesTo(slide).map(id => findSlide(course, id)?.slide).filter(Boolean).map(target => <span className="sb-slide-goes" key={target!.id}>{WORDS.map.goesTo(target!.title)}</span>)}
              </span>
            </button>
            <MenuButton label={WORDS.map.slideMenu(slide.title)} focusKey={`slide-menu:${slide.id}`} items={slideMenu(slide)} />
          </li>;
        })}
      </ol>
    </div>)}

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
