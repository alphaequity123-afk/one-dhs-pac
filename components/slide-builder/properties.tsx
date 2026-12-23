"use client";

/**
 * The Properties tab: the selected object's fields, from its name and its numeric position and size to what its kind
 * has (words, shape, picture, what a button does, cards, practice, looks) and when it appears during narration, then
 * the slide's own fields: title, design, background and whether it is an extra slide.
 */
import { useId, useMemo, useState } from "react";
import { WORDS, SHAPE_NAMES, STYLE_NAMES, BACKGROUND_NAMES, KIND_NAMES } from "@/lib/slides/builder-words";
import { splitSentences } from "@/lib/slides/captions";
import { DESIGN_IDS, DESIGNS, type DesignId } from "@/lib/slides/designs";
import { locate, mediaNames, type Box, type ObjectPatch, type ParagraphStyle } from "@/lib/slides/draft";
import { BUILT_IN_VALUES } from "@/lib/slides/ids";
import { writeMarks } from "@/lib/slides/inline";
import { valueName } from "@/lib/slides/rules";
import { SLIDE_BACKGROUNDS, SWATCH, SWATCHES, type SlideBackground } from "@/lib/slides/look";
import type { Panel, SlideObject } from "@/lib/slides/schema";
import { ActionsEditor } from "./actions";
import type { EditorApi } from "./context";
import { CheckField, MediaPicture, NumberField, SelectField, SwatchField, TextField } from "./fields";
import { QuestionFields } from "./practice";

const STYLES = Object.keys(STYLE_NAMES) as ParagraphStyle[];

export function Properties({ api }: { api: EditorApi }) {
  const { slide, selection } = api;
  const found = selection.length === 1 ? locate(slide, selection[0]) : undefined;
  return <div id="sb-properties">
    <h3 className="sr-only">{WORDS.properties.heading}</h3>
    {found ? <ObjectFields api={api} object={found.object} panel={found.panel} />
      : selection.length > 1 ? <p>{WORDS.editor.selection.count(selection.length)}</p>
      : <p className="sb-help">{WORDS.properties.none}</p>}
    <SlideFields api={api} />
  </div>;
}

function SlideFields({ api }: { api: EditorApi }) {
  const { slide, change, typed, done } = api;
  return <fieldset className="sb-group">
    <legend>{WORDS.properties.slide}</legend>
    <TextField label={WORDS.properties.slideTitle} value={slide.title} required field="slide-title"
      onType={title => typed({ do: "rename-slide", slide: slide.id, title }, `slide-title:${slide.id}`)} onDone={done} />
    <SelectField<DesignId> label={WORDS.properties.design} value={slide.design}
      options={DESIGN_IDS.map(id => ({ value: id, label: DESIGNS[id].name }))}
      onChoose={design => change({ do: "change-design", slides: [slide.id], design })} />
    <SelectField<SlideBackground> label={WORDS.properties.background} value={slide.background}
      options={SLIDE_BACKGROUNDS.map(id => ({ value: id, label: BACKGROUND_NAMES[id] }))}
      onChoose={background => change({ do: "set-background", slide: slide.id, background })} />
    <button type="button" className="sb-button" onClick={() => change({ do: "reset-design", slide: slide.id })}>{WORDS.properties.resetDesign}</button>
    <CheckField label={WORDS.properties.extra} help={WORDS.properties.extraHelp} checked={Boolean(slide.extra)}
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
    <TextField label={WORDS.properties.name} value={object.name} onType={name => edit({ name }, "name")} onDone={done} />
    <fieldset className="sb-group sb-position">
      <legend>{WORDS.properties.position}</legend>
      <p className="sb-help">{WORDS.properties.unitsHelp}</p>
      <div className="sb-grid4">
        <NumberField label={WORDS.properties.x} value={object.box.x} onCommit={value => place("x", value)} field="x" />
        <NumberField label={WORDS.properties.y} value={object.box.y} onCommit={value => place("y", value)} field="y" />
        <NumberField label={WORDS.properties.width} value={object.box.w} onCommit={value => place("w", value)} field="w" />
        <NumberField label={WORDS.properties.height} value={object.box.h} onCommit={value => place("h", value)} field="h" />
      </div>
    </fieldset>
    {object.kind === "title" ? <p className="sb-help">{WORDS.properties.titleNote}</p> : null}
    {object.kind === "text" ? <TextKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "shape" ? <>
      <SelectField label={WORDS.properties.shape} value={object.shape} options={Object.entries(SHAPE_NAMES).map(([value, label]) => ({ value: value as typeof object.shape, label }))}
        onChoose={shape => edit({ shape })} />
      <SwatchField legend={WORDS.properties.fill} value={object.fill ?? null}
        options={[{ value: null, label: WORDS.properties.noColour }, ...SWATCHES.map(id => ({ value: id, label: SWATCH[id].name, hex: SWATCH[id].hex }))]}
        onChoose={fill => edit({ fill })} field="fill" />
      <SwatchField legend={WORDS.properties.outline} value={object.outline ?? null}
        options={[{ value: null, label: WORDS.properties.noColour }, ...SWATCHES.map(id => ({ value: id, label: SWATCH[id].name, hex: SWATCH[id].hex }))]}
        onChoose={outline => edit({ outline })} />
      <SelectField label={WORDS.properties.stroke} value={object.stroke ? String(object.stroke) : ""}
        options={[{ value: "", label: WORDS.properties.strokeUsual }, ...unitOptions([1, 2, 3, 4, 6, 8, 12, 16], object.stroke)]}
        onChoose={stroke => edit({ stroke: stroke ? Number(stroke) : null })} />
      <CheckField label={WORDS.properties.dashed} help={WORDS.properties.dashedHelp} checked={Boolean(object.dashed)} onToggle={dashed => edit({ dashed })} />
      {object.shape === "arrow" ? <SelectField label={WORDS.properties.direction} value={object.direction ?? "right"}
        options={(["right", "left", "up", "down"] as const).map(value => ({ value, label: WORDS.properties.directions[value] }))}
        onChoose={direction => edit({ direction: direction === "right" ? null : direction })} /> : null}
      {object.paragraphs ? <><WordsLook object={object} edit={edit} /><RowsLook object={object} edit={edit} /></> : null}
      <TextField label={WORDS.properties.description} value={object.description ?? ""} help={WORDS.properties.shapeDescriptionHelp} multiline rows={2} field="description"
        onType={text => edit({ description: text.trim() ? text : null }, "description")} onDone={done} />
    </> : null}
    {object.kind === "picture" ? <PictureKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "button" ? <ButtonKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "cards" ? <CardsKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "question" ? <QuestionFields api={api} object={object} /> : null}
    {object.kind === "button" || object.kind === "text" || object.kind === "picture" ? <Looks api={api} object={object} /> : null}
    {object.kind !== "title" ? <AppearsAt api={api} object={object} panel={panel} edit={edit} /> : null}
  </fieldset>;
}

type Edit = (patch: ObjectPatch, field?: string) => string | null;

/** Numbers of units to choose from, with the one in use among them even when it is not one of ours. */
function unitOptions(offered: number[], now: unknown): { value: string; label: string }[] {
  const all = typeof now === "number" && !offered.includes(now) ? [...offered, now].sort((a, b) => a - b) : offered;
  return all.map(n => ({ value: String(n), label: WORDS.properties.sizeUnits(n) }));
}

/** The size and alignment of the words in a text or in a shape. */
function WordsLook({ object, edit }: { object: Extract<SlideObject, { kind: "text" | "shape" }>; edit: Edit }) {
  return <>
    <SelectField label={WORDS.properties.size} value={String(object.size ?? "body")}
      options={[{ value: "body", label: WORDS.properties.sizes.body }, { value: "large", label: WORDS.properties.sizes.large }, ...unitOptions([24, 36, 40, 48, 64, 88, 120, 160, 240], object.size)]}
      onChoose={size => edit({ size: size === "body" ? null : size === "large" ? size : Number(size) })} />
    <SelectField label={WORDS.properties.align} value={object.align ?? "start"}
      options={[{ value: "start", label: WORDS.properties.aligns.start }, { value: "center", label: WORDS.properties.aligns.center }]}
      onChoose={align => edit({ align: align === "start" ? null : align })} />
  </>;
}

/** The rows of a text, or of a shape with words: a line between them, open boxes before them, and the first number. */
function RowsLook({ object, edit }: { object: Extract<SlideObject, { kind: "text" | "shape" }>; edit: Edit }) {
  const has = (style: ParagraphStyle) => (object.paragraphs ?? []).some(paragraph => paragraph.style === style);
  return <>
    <CheckField label={WORDS.properties.ruled} help={WORDS.properties.ruledHelp} checked={Boolean(object.ruled)} onToggle={ruled => edit({ ruled })} />
    {object.ruled && has("list") ? <CheckField label={WORDS.properties.boxes} help={WORDS.properties.boxesHelp} checked={object.marks === "box"} onToggle={boxes => edit({ marks: boxes ? "box" : null })} /> : null}
    {has("numbered") ? <NumberField label={WORDS.properties.firstNumber} help={WORDS.properties.firstNumberHelp} value={object.start ?? 1} min={1} max={999}
      onCommit={start => edit({ start: start === 1 ? null : start })} /> : null}
  </>;
}

function TextKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "text" }>; edit: Edit }) {
  const { slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  return <>
    <WordsLook object={object} edit={edit} />
    <RowsLook object={object} edit={edit} />
    {object.paragraphs.map((paragraph, index) => <fieldset className="sb-group" key={index}>
      <legend>{WORDS.properties.paragraph(index + 1)}</legend>
      <SelectField<ParagraphStyle> label={WORDS.properties.style} value={paragraph.style as ParagraphStyle}
        options={STYLES.map(style => ({ value: style, label: STYLE_NAMES[style] }))}
        onChoose={style => change({ do: "set-paragraph", ...at, index, style })} />
      <TextField label={WORDS.properties.words} value={writeMarks(paragraph.runs, id => valueName(api.course, id))} multiline rows={3} help={WORDS.properties.marksWithValues} field={`paragraph-${index}`}
        onType={text => typed({ do: "set-paragraph", ...at, index, text }, `paragraph:${object.id}:${index}`)} onDone={done} />
      <InsertValue api={api} onInsert={name => change({ do: "set-paragraph", ...at, index, text: `${writeMarks(paragraph.runs, id => valueName(api.course, id))}{{${name}}}` })} />
      {object.paragraphs.length > 1 ? <button type="button" className="sb-button" onClick={() => change({ do: "remove-paragraph", ...at, index })}>{WORDS.properties.removeParagraph}</button> : null}
    </fieldset>)}
    <button type="button" className="sb-button" onClick={() => change({ do: "add-paragraph", ...at, after: object.paragraphs.length - 1 })}>{WORDS.properties.addParagraph}</button>
  </>;
}

function PictureKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "picture" }>; edit: Edit }) {
  const { course, done } = api;
  const pictures = course.media.filter(item => item.kind === "picture");
  const item = course.media.find(entry => entry.id === object.media);
  const names = useMemo(() => mediaNames(course), [course]);
  return <>
    {item?.src ? <MediaPicture src={api.media.address(item.src)} /> : null}
    <SelectField label={WORDS.properties.picture} value={object.media} options={pictures.map(entry => ({ value: entry.id, label: names.get(entry.id)! }))}
      onChoose={media => edit({ media })} help={WORDS.media.lead} />
    <TextField label={WORDS.properties.pictureDescription} value={object.alt ?? item?.alt ?? ""} help={WORDS.properties.pictureDescriptionHelp} multiline rows={2} field="alt"
      onType={text => edit({ alt: text.trim() ? text : null }, "alt")} onDone={done} disabled={Boolean(object.decorative)} />
    <CheckField label={WORDS.properties.decorative} checked={Boolean(object.decorative)} onToggle={decorative => edit({ decorative })} />
    <SelectField label={WORDS.properties.fitLabel} value={object.fit}
      options={[{ value: "fill", label: WORDS.properties.fit.fill }, { value: "fit", label: WORDS.properties.fit.fit }]}
      onChoose={fit => edit({ fit })} />
    <TextField label={WORDS.properties.focus} value={object.focus ?? ""} help={WORDS.properties.focusHelp}
      onType={text => edit({ focus: text.trim() ? text.trim() : null }, "focus")} onDone={done} />
  </>;
}

function ButtonKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "button" }>; edit: Edit }) {
  const { done } = api;
  return <>
    <TextField label={WORDS.properties.label} value={object.label} onType={label => edit({ label }, "label")} onDone={done} required field="label" />
    <SelectField label={WORDS.properties.buttonStyle} value={object.style}
      options={[{ value: "primary", label: WORDS.properties.buttonStyles.primary }, { value: "secondary", label: WORDS.properties.buttonStyles.secondary }]}
      onChoose={style => edit({ style })} />
    <ActionsEditor api={api} object={object} />
  </>;
}

/** "Insert a value": puts {{Value name}} at the end of a paragraph's words. */
function InsertValue({ api, onInsert }: { api: EditorApi; onInsert: (name: string) => string | null }) {
  const id = useId();
  const names = [...api.course.values.map(value => value.name), ...Object.values(BUILT_IN_VALUES)];
  const [name, setName] = useState(names[0]);
  const chosen = names.includes(name) ? name : names[0];
  return <div className="sb-insert">
    <div className="sb-field">
      <label htmlFor={id}>{WORDS.properties.insertValue}</label>
      <select id={id} value={chosen} onChange={event => setName(event.target.value)} aria-describedby={`${id}-help`}>
        {names.map(entry => <option key={entry} value={entry}>{entry}</option>)}
      </select>
      <p className="sb-help" id={`${id}-help`}>{WORDS.properties.insertHelp}</p>
    </div>
    <button type="button" className="sb-button sb-small" onClick={() => onInsert(chosen)}>{WORDS.properties.insertButton}</button>
  </div>;
}

/** "Appears at": a sentence of the slide's narration, while it plays. Panel objects show when their panel opens. */
function AppearsAt({ api, object, panel, edit }: { api: EditorApi; object: SlideObject; panel: Panel | null; edit: Edit }) {
  const { slide } = api;
  if (panel) return <p className="sb-help">{WORDS.properties.appearsInPanel}</p>;
  // With no narration, a time set earlier can still be cleared here.
  if (!slide.narration && !object.cue) return <p className="sb-help">{WORDS.properties.appearsNoScript}</p>;
  const sentences = slide.narration ? splitSentences(slide.narration.script) : [];
  const short = (text: string) => (text.length > 60 ? `${text.slice(0, 57).trimEnd()}…` : text);
  const kept = object.cue && object.cue > sentences.length ? [{ value: String(object.cue), label: WORDS.properties.sentence(object.cue, "") }] : [];
  return <SelectField label={WORDS.properties.appearsAt} value={String(object.cue ?? 0)} help={slide.narration ? WORDS.properties.appearsHelp : WORDS.properties.appearsNoScript} field="cue"
    options={[{ value: "0", label: WORDS.properties.fromStart }, ...sentences.map((sentence, n) => ({ value: String(n + 1), label: WORDS.properties.sentence(n + 1, short(sentence)) })), ...kept]}
    onChoose={value => edit({ cue: value === "0" ? null : Number(value) })} />;
}

function CardsKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "cards" }>; edit: Edit }) {
  const { slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  return <>
    <TextField label={WORDS.properties.cardsPrompt} value={object.prompt ?? ""} multiline rows={2} field="cards-prompt" onType={text => edit({ prompt: text.trim() ? text : null }, "prompt")} onDone={done} />
    {object.cards.map((card, index) => <fieldset className="sb-group" key={card.id}>
      <legend>{WORDS.properties.card(index + 1)}</legend>
      <TextField label={WORDS.properties.front} value={card.front} field={`card-front:${card.id}`} onType={front => typed({ do: "edit-card", ...at, card: card.id, front }, `card-front:${card.id}`)} onDone={done} />
      <TextField label={WORDS.properties.back} value={card.back} multiline rows={2} field={`card-back:${card.id}`} onType={back => typed({ do: "edit-card", ...at, card: card.id, back }, `card-back:${card.id}`)} onDone={done} />
      <div className="sb-row">
        <button type="button" className="sb-button" aria-disabled={index === 0 || undefined} aria-label={`${WORDS.properties.moveUp}: ${WORDS.properties.card(index + 1)}`}
          onClick={() => { if (index > 0) change({ do: "move-card", ...at, card: card.id, by: -1 }); }}>{WORDS.properties.moveUp}</button>
        <button type="button" className="sb-button" aria-disabled={index === object.cards.length - 1 || undefined} aria-label={`${WORDS.properties.moveDown}: ${WORDS.properties.card(index + 1)}`}
          onClick={() => { if (index < object.cards.length - 1) change({ do: "move-card", ...at, card: card.id, by: 1 }); }}>{WORDS.properties.moveDown}</button>
        <button type="button" className="sb-button" aria-label={`${WORDS.properties.remove}: ${WORDS.properties.card(index + 1)}`} onClick={() => change({ do: "remove-card", ...at, card: card.id })}>{WORDS.properties.remove}</button>
      </div>
    </fieldset>)}
    <button type="button" className="sb-button" onClick={() => change({ do: "add-card", ...at })}>{WORDS.properties.addCard}</button>
  </>;
}

function Looks({ api, object }: { api: EditorApi; object: SlideObject }) {
  const { course, slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  const pictures = course.media.filter(item => item.kind === "picture");
  const names = useMemo(() => mediaNames(course), [course]);
  return <fieldset className="sb-group">
    <legend>{WORDS.properties.looks}</legend>
    <p className="sb-help">{WORDS.properties.looksLead}</p>
    {(object.looks ?? []).map(look => <fieldset className="sb-group" key={look.id}>
      <legend>{look.name}</legend>
      <TextField label={WORDS.properties.lookName} value={look.name} onType={name => typed({ do: "edit-look", ...at, look: look.id, name }, `look-name:${look.id}`)} onDone={done} />
      {object.kind === "button" ? <TextField label={WORDS.properties.lookLabel} value={look.label ?? ""} onType={label => typed({ do: "edit-look", ...at, look: look.id, label }, `look-label:${look.id}`)} onDone={done} /> : null}
      {object.kind === "text" ? <TextField label={WORDS.properties.lookWords} value={look.paragraphs ? look.paragraphs.map(paragraph => writeMarks(paragraph.runs, id => valueName(course, id))).join("\n\n") : ""} multiline rows={2}
        onType={text => typed({ do: "edit-look", ...at, look: look.id, text }, `look-text:${look.id}`)} onDone={done} help={WORDS.properties.marksWithValues} /> : null}
      {object.kind === "picture" ? <SelectField label={WORDS.properties.lookPicture} value={look.media ?? ""}
        options={[{ value: "", label: WORDS.properties.actionNone }, ...pictures.map(item => ({ value: item.id, label: names.get(item.id)! }))]}
        onChoose={media => media ? change({ do: "edit-look", ...at, look: look.id, media }) : null} /> : null}
      {object.kind === "picture" && look.media ? <TextField label={WORDS.properties.lookDescription} value={look.alt ?? ""} help={WORDS.properties.lookDescriptionHelp} multiline rows={2} field={`look-alt:${look.id}`}
        onType={alt => typed({ do: "edit-look", ...at, look: look.id, alt }, `look-alt:${look.id}`)} onDone={done} /> : null}
      <button type="button" className="sb-button" onClick={() => change({ do: "remove-look", ...at, look: look.id })}>{WORDS.properties.removeLook}</button>
    </fieldset>)}
    <button type="button" className="sb-button" onClick={() => change({ do: "add-look", ...at })}>{WORDS.properties.addLook}</button>
  </fieldset>;
}
