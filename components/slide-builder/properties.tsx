"use client";

/**
 * The Properties tab: the selected object's fields, what it says or shows first (its words, picture, label, cards or
 * question, or the slide's title), then how that is drawn, its looks, when it appears during narration, and last its
 * name and its numeric position and size; then the slide's own fields: title, design, background and whether it is an
 * extra slide.
 */
import { useId, useMemo, useState } from "react";
import { WORDS, SHAPE_NAMES, STYLE_NAMES, BACKGROUND_NAMES, KIND_NAMES } from "@/lib/slides/builder-words";
import { splitSentences } from "@/lib/slides/captions";
import { DESIGN_IDS, DESIGNS, type DesignId } from "@/lib/slides/designs";
import { locate, mediaNames, valueNames, writeLines, type Box, type ObjectPatch, type ParagraphStyle } from "@/lib/slides/draft";
import { BUILT_IN_VALUES } from "@/lib/slides/ids";
import { SLIDE_BACKGROUNDS, SWATCH, SWATCHES, type SlideBackground } from "@/lib/slides/look";
import type { Panel, SlideObject } from "@/lib/slides/schema";
import { ActionsEditor } from "./actions";
import { ChoosePicture } from "./choose-picture";
import type { EditorApi } from "./context";
import { CheckField, MediaPicture, NumberField, SelectField, SwatchField, TextField } from "./fields";
import { QuestionFields } from "./practice";
import { WordsField } from "./words-field";

const P = WORDS.properties;
const STYLES = (Object.keys(STYLE_NAMES) as ParagraphStyle[]).map(style => ({ value: style, label: STYLE_NAMES[style] }));
const shortened = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 3).trimEnd()}…` : text);

export function Properties({ api }: { api: EditorApi }) {
  const { slide, selection } = api;
  const found = selection.length === 1 ? locate(slide, selection[0]) : undefined;
  return <div id="sb-properties">
    <h3 className="sr-only">{P.heading}</h3>
    {found ? <ObjectFields key={found.object.id} api={api} object={found.object} panel={found.panel} />
      : selection.length > 1 ? <p>{WORDS.editor.selection.count(selection.length)}</p>
      : <p className="sb-help">{P.none}</p>}
    <SlideFields api={api} titled={found?.object.kind === "title"} />
  </div>;
}

function SlideTitle({ api }: { api: EditorApi }) {
  const { slide, typed, done } = api;
  return <TextField label={P.slideTitle} value={slide.title} required help={P.titleHelp} field="slide-title"
    onType={title => typed({ do: "rename-slide", slide: slide.id, title }, `slide-title:${slide.id}`)} onDone={done} />;
}

/** The slide's own fields. `titled`: the title is with the selected object's fields already. */
function SlideFields({ api, titled }: { api: EditorApi; titled: boolean }) {
  const { slide, change } = api;
  return <fieldset className="sb-group">
    <legend>{P.slide}</legend>
    {titled ? null : <SlideTitle api={api} />}
    <SelectField<DesignId> label={P.design} value={slide.design}
      options={DESIGN_IDS.map(id => ({ value: id, label: DESIGNS[id].name }))}
      onChoose={design => change({ do: "change-design", slides: [slide.id], design })} />
    <SelectField<SlideBackground> label={P.background} value={slide.background}
      options={SLIDE_BACKGROUNDS.map(id => ({ value: id, label: BACKGROUND_NAMES[id] }))}
      onChoose={background => change({ do: "set-background", slide: slide.id, background })} />
    <button type="button" className="sb-button" onClick={() => change({ do: "reset-design", slide: slide.id })}>{P.resetDesign}</button>
    <CheckField label={P.extra} help={P.extraHelp} checked={Boolean(slide.extra)}
      onToggle={extra => change({ do: "set-extra", slide: slide.id, extra })} />
  </fieldset>;
}

function ObjectFields({ api, object, panel }: { api: EditorApi; object: SlideObject; panel: Panel | null }) {
  const { slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  const edit: Edit = (patch, field) =>
    field ? typed({ do: "edit-object", ...at, patch }, `${field}:${object.id}`) : change({ do: "edit-object", ...at, patch });
  const place = (key: keyof Box, value: number) => change({ do: "place", slide: slide.id, boxes: { [object.id]: { ...object.box, [key]: value } } });

  return <fieldset className="sb-group">
    <legend>{object.name} ({KIND_NAMES[object.kind]})</legend>
    {object.kind === "title" ? <SlideTitle api={api} /> : null}
    {object.kind === "text" || object.kind === "shape" ? <WordsOf api={api} object={object} edit={edit} /> : null}
    {object.kind === "shape" ? <>
      <SelectField label={P.shape} value={object.shape} options={Object.entries(SHAPE_NAMES).map(([value, label]) => ({ value: value as typeof object.shape, label }))}
        onChoose={shape => edit({ shape })} />
      <SwatchField legend={P.fill} value={object.fill ?? null}
        options={[{ value: null, label: P.noColour }, ...SWATCHES.map(id => ({ value: id, label: SWATCH[id].name, hex: SWATCH[id].hex }))]}
        onChoose={fill => edit({ fill })} field="fill" />
      <SwatchField legend={P.outline} value={object.outline ?? null}
        options={[{ value: null, label: P.noColour }, ...SWATCHES.map(id => ({ value: id, label: SWATCH[id].name, hex: SWATCH[id].hex }))]}
        onChoose={outline => edit({ outline })} />
      <SelectField label={P.stroke} value={object.stroke ? String(object.stroke) : ""}
        options={[{ value: "", label: P.strokeUsual }, ...unitOptions([1, 2, 3, 4, 6, 8, 12, 16], object.stroke)]}
        onChoose={stroke => edit({ stroke: stroke ? Number(stroke) : null })} />
      <CheckField label={P.dashed} help={P.dashedHelp} checked={Boolean(object.dashed)} onToggle={dashed => edit({ dashed })} />
      {object.shape === "arrow" ? <SelectField label={P.direction} value={object.direction ?? "right"}
        options={(["right", "left", "up", "down"] as const).map(value => ({ value, label: P.directions[value] }))}
        onChoose={direction => edit({ direction: direction === "right" ? null : direction })} /> : null}
      <TextField label={P.description} value={object.description ?? ""} help={P.shapeDescriptionHelp} multiline rows={2} field="description"
        onType={text => edit({ description: text.trim() ? text : null }, "description")} onDone={done} />
    </> : null}
    {object.kind === "picture" ? <PictureKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "button" ? <ButtonKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "cards" ? <CardsKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "question" ? <QuestionFields api={api} object={object} /> : null}
    {object.kind === "button" || object.kind === "text" || object.kind === "picture" || (object.kind === "shape" && object.paragraphs) ? <Looks api={api} object={object} /> : null}
    {object.kind !== "title" ? <AppearsAt api={api} object={object} panel={panel} edit={edit} /> : null}
    <TextField label={P.name} value={object.name} onType={name => edit({ name }, "name")} onDone={done} />
    <fieldset className="sb-group sb-position">
      <legend>{P.position}</legend>
      <p className="sb-help">{P.unitsHelp}</p>
      <div className="sb-grid4">
        <NumberField label={P.x} value={object.box.x} onCommit={value => place("x", value)} field="x" />
        <NumberField label={P.y} value={object.box.y} onCommit={value => place("y", value)} field="y" />
        <NumberField label={P.width} value={object.box.w} onCommit={value => place("w", value)} field="w" />
        <NumberField label={P.height} value={object.box.h} onCommit={value => place("h", value)} field="h" />
      </div>
    </fieldset>
  </fieldset>;
}

type Edit = (patch: ObjectPatch, field?: string) => string | null;

/** Numbers of units to choose from, with the one in use among them even when it is not one of ours. */
function unitOptions(offered: number[], now: unknown): { value: string; label: string }[] {
  const all = typeof now === "number" && !offered.includes(now) ? [...offered, now].sort((a, b) => a - b) : offered;
  return all.map(n => ({ value: String(n), label: P.sizeUnits(n) }));
}

/** The size and alignment of the words in a text or in a shape. */
function WordsLook({ object, edit }: { object: Extract<SlideObject, { kind: "text" | "shape" }>; edit: Edit }) {
  return <>
    <SelectField label={P.size} value={String(object.size ?? "body")}
      options={[{ value: "body", label: P.sizes.body }, { value: "large", label: P.sizes.large }, ...unitOptions([24, 36, 40, 48, 64, 88, 120, 160, 240], object.size)]}
      onChoose={size => edit({ size: size === "body" ? null : size === "large" ? size : Number(size) })} />
    <SelectField label={P.align} value={object.align ?? "start"}
      options={[{ value: "start", label: P.aligns.start }, { value: "center", label: P.aligns.center }]}
      onChoose={align => edit({ align: align === "start" ? null : align })} />
  </>;
}

/** The rows of a text, or of a shape with words: a line between them, open boxes before them, and the first number. */
function RowsLook({ object, edit }: { object: Extract<SlideObject, { kind: "text" | "shape" }>; edit: Edit }) {
  const has = (style: ParagraphStyle) => (object.paragraphs ?? []).some(paragraph => paragraph.style === style);
  return <>
    <CheckField label={P.ruled} help={P.ruledHelp} checked={Boolean(object.ruled)} onToggle={ruled => edit({ ruled })} />
    {object.ruled && has("list") ? <CheckField label={P.boxes} help={P.boxesHelp} checked={object.marks === "box"} onToggle={boxes => edit({ marks: boxes ? "box" : null })} /> : null}
    {has("numbered") ? <NumberField label={P.firstNumber} help={P.firstNumberHelp} value={object.start ?? 1} min={1} max={999}
      onCommit={start => edit({ start: start === 1 ? null : start })} /> : null}
  </>;
}

/**
 * The words of a text, or of a shape: all of them in one box, a line for each paragraph or list row, then how they are
 * drawn. One style is for every line; "Style of each line" is for a text that mixes them, and is open from the start on
 * one that does. A shape with no words has the box alone.
 */
function WordsOf({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "text" | "shape" }>; edit: Edit }) {
  const { course, slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  const lines = object.paragraphs ?? [], words = writeLines(course, lines);
  const mixed = lines.some(line => line.style !== lines[0].style);
  const [each, setEach] = useState(mixed);
  return <>
    <WordsField label={P.words} value={words} grows rows={3} help={P.wordsHelp} required={object.kind === "text"} field="words" names={valueNames(course)}
      onType={text => typed({ do: "set-words", ...at, text }, `words:${object.id}`)} onDone={done} />
    {lines.length ? <>
      <SelectField<ParagraphStyle | ""> label={P.style} value={mixed ? "" : lines[0].style} options={mixed ? [{ value: "", label: P.styleMixed }, ...STYLES] : STYLES}
        onChoose={style => (style ? change({ do: "line-style", ...at, style }) : null)} />
      {lines.length > 1 ? <details className="sb-lines" open={each} onToggle={event => setEach(event.currentTarget.open)}>
        <summary>{P.lineStyles}</summary>
        {lines.map((line, n) => <SelectField<ParagraphStyle> key={n} label={P.line(n + 1, shortened(line.runs.map(run => run.text).join(""), 40))} value={line.style} options={STYLES}
          onChoose={style => change({ do: "line-style", ...at, line: n, style })} />)}
      </details> : null}
      <WordsLook object={object} edit={edit} />
      <RowsLook object={object} edit={edit} />
      <InsertValue api={api} onInsert={name => change({ do: "set-words", ...at, text: `${words}{{${name}}}` })} />
    </> : null}
  </>;
}

function PictureKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "picture" }>; edit: Edit }) {
  const { course, done } = api;
  const pictures = course.media.filter(item => item.kind === "picture");
  const item = course.media.find(entry => entry.id === object.media);
  const names = useMemo(() => mediaNames(course), [course]);
  return <>
    <div className="sb-picture-now">
      {item?.src ? <MediaPicture src={api.media.address(item.src)} /> : null}
      {api.media.adding ? <div><ChoosePicture api={api} object={object.id} label={P.changePicture} /></div> : null}
    </div>
    <TextField label={P.pictureDescription} value={object.alt ?? item?.alt ?? ""} help={P.pictureDescriptionHelp} multiline rows={2} field="alt"
      onType={text => edit({ alt: text.trim() ? text : null }, "alt")} onDone={done} disabled={Boolean(object.decorative)} />
    <CheckField label={P.decorative} checked={Boolean(object.decorative)} onToggle={decorative => edit({ decorative })} />
    <SelectField label={P.picture} value={object.media} options={pictures.map(entry => ({ value: entry.id, label: names.get(entry.id)! }))}
      onChoose={media => edit({ media })} help={WORDS.media.lead} />
    <SelectField label={P.fitLabel} value={object.fit}
      options={[{ value: "fill", label: P.fit.fill }, { value: "fit", label: P.fit.fit }]}
      onChoose={fit => edit({ fit })} />
    <TextField label={P.focus} value={object.focus ?? ""} help={P.focusHelp}
      onType={text => edit({ focus: text.trim() ? text.trim() : null }, "focus")} onDone={done} />
  </>;
}

function ButtonKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "button" }>; edit: Edit }) {
  const { done } = api;
  return <>
    <TextField label={P.label} value={object.label} onType={label => edit({ label }, "label")} onDone={done} required field="label" />
    <SelectField label={P.buttonStyle} value={object.style}
      options={[{ value: "primary", label: P.buttonStyles.primary }, { value: "secondary", label: P.buttonStyles.secondary }]}
      onChoose={style => edit({ style })} />
    <ActionsEditor api={api} object={object} />
  </>;
}

/** "Insert a value": puts {{Value name}} at the end of the words. */
function InsertValue({ api, onInsert }: { api: EditorApi; onInsert: (name: string) => string | null }) {
  const id = useId();
  const names = [...api.course.values.map(value => value.name), ...Object.values(BUILT_IN_VALUES)];
  const [name, setName] = useState(names[0]);
  const chosen = names.includes(name) ? name : names[0];
  return <div className="sb-insert">
    <div className="sb-field">
      <label htmlFor={id}>{P.insertValue}</label>
      <select id={id} value={chosen} onChange={event => setName(event.target.value)} aria-describedby={`${id}-help`}>
        {names.map(entry => <option key={entry} value={entry}>{entry}</option>)}
      </select>
      <p className="sb-help" id={`${id}-help`}>{P.insertHelp}</p>
    </div>
    <button type="button" className="sb-button sb-small" onClick={() => onInsert(chosen)}>{P.insertButton}</button>
  </div>;
}

/** "Appears at": a sentence of the slide's narration, while it plays. Panel objects show when their panel opens. */
function AppearsAt({ api, object, panel, edit }: { api: EditorApi; object: SlideObject; panel: Panel | null; edit: Edit }) {
  const { slide } = api;
  if (panel) return <p className="sb-help">{P.appearsInPanel}</p>;
  // With no narration, a time set earlier can still be cleared here.
  if (!slide.narration && !object.cue) return <p className="sb-help">{P.appearsNoScript}</p>;
  const sentences = slide.narration ? splitSentences(slide.narration.script) : [];
  const kept = object.cue && object.cue > sentences.length ? [{ value: String(object.cue), label: P.sentence(object.cue, "") }] : [];
  return <SelectField label={P.appearsAt} value={String(object.cue ?? 0)} help={slide.narration ? P.appearsHelp : P.appearsNoScript} field="cue"
    options={[{ value: "0", label: P.fromStart }, ...sentences.map((sentence, n) => ({ value: String(n + 1), label: P.sentence(n + 1, shortened(sentence, 60)) })), ...kept]}
    onChoose={value => edit({ cue: value === "0" ? null : Number(value) })} />;
}

function CardsKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "cards" }>; edit: Edit }) {
  const { slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  return <>
    <TextField label={P.cardsPrompt} value={object.prompt ?? ""} multiline rows={2} field="cards-prompt" onType={text => edit({ prompt: text.trim() ? text : null }, "prompt")} onDone={done} />
    {object.cards.map((card, index) => <fieldset className="sb-group" key={card.id}>
      <legend>{P.card(index + 1)}</legend>
      <TextField label={P.front} value={card.front} field={`card-front:${card.id}`} onType={front => typed({ do: "edit-card", ...at, card: card.id, front }, `card-front:${card.id}`)} onDone={done} />
      <TextField label={P.back} value={card.back} multiline rows={2} field={`card-back:${card.id}`} onType={back => typed({ do: "edit-card", ...at, card: card.id, back }, `card-back:${card.id}`)} onDone={done} />
      <div className="sb-row">
        <button type="button" className="sb-button" aria-disabled={index === 0 || undefined} aria-label={`${P.moveUp}: ${P.card(index + 1)}`}
          onClick={() => { if (index > 0) change({ do: "move-card", ...at, card: card.id, by: -1 }); }}>{P.moveUp}</button>
        <button type="button" className="sb-button" aria-disabled={index === object.cards.length - 1 || undefined} aria-label={`${P.moveDown}: ${P.card(index + 1)}`}
          onClick={() => { if (index < object.cards.length - 1) change({ do: "move-card", ...at, card: card.id, by: 1 }); }}>{P.moveDown}</button>
        <button type="button" className="sb-button" aria-label={`${P.remove}: ${P.card(index + 1)}`} onClick={() => change({ do: "remove-card", ...at, card: card.id })}>{P.remove}</button>
      </div>
    </fieldset>)}
    <button type="button" className="sb-button" onClick={() => change({ do: "add-card", ...at })}>{P.addCard}</button>
  </>;
}

function Looks({ api, object }: { api: EditorApi; object: SlideObject }) {
  const { course, slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  const pictures = course.media.filter(item => item.kind === "picture");
  const names = useMemo(() => mediaNames(course), [course]);
  return <fieldset className="sb-group">
    <legend>{P.looks}</legend>
    <p className="sb-help">{P.looksLead}</p>
    {(object.looks ?? []).map(look => <fieldset className="sb-group" key={look.id}>
      <legend>{look.name}</legend>
      <TextField label={P.lookName} value={look.name} onType={name => typed({ do: "edit-look", ...at, look: look.id, name }, `look-name:${look.id}`)} onDone={done} />
      {object.kind === "button" ? <TextField label={P.lookLabel} value={look.label ?? ""} onType={label => typed({ do: "edit-look", ...at, look: look.id, label }, `look-label:${look.id}`)} onDone={done} /> : null}
      {object.kind === "text" || object.kind === "shape" ? <TextField label={P.lookWords} value={writeLines(course, look.paragraphs)} multiline grows rows={2} help={P.wordsHelp}
        onType={text => typed({ do: "edit-look", ...at, look: look.id, text }, `look-text:${look.id}`)} onDone={done} /> : null}
      {object.kind === "picture" ? <SelectField label={P.lookPicture} value={look.media ?? ""}
        options={[{ value: "", label: P.actionNone }, ...pictures.map(item => ({ value: item.id, label: names.get(item.id)! }))]}
        onChoose={media => media ? change({ do: "edit-look", ...at, look: look.id, media }) : null} /> : null}
      {object.kind === "picture" && look.media ? <TextField label={P.lookDescription} value={look.alt ?? ""} help={P.lookDescriptionHelp} multiline rows={2} field={`look-alt:${look.id}`}
        onType={alt => typed({ do: "edit-look", ...at, look: look.id, alt }, `look-alt:${look.id}`)} onDone={done} /> : null}
      <button type="button" className="sb-button" onClick={() => change({ do: "remove-look", ...at, look: look.id })}>{P.removeLook}</button>
    </fieldset>)}
    <button type="button" className="sb-button" onClick={() => change({ do: "add-look", ...at })}>{P.addLook}</button>
  </fieldset>;
}
