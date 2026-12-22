"use client";

/**
 * The Properties tab: the selected object's fields, from its name and its numeric position and size to what its kind
 * has (words, shape, picture, button, cards, looks), then the slide's own fields: title, design and background.
 */
import { WORDS, SHAPE_NAMES, STYLE_NAMES, BACKGROUND_NAMES, KIND_NAMES } from "@/lib/slides/builder-words";
import { DESIGN_IDS, DESIGNS, type DesignId } from "@/lib/slides/designs";
import { allSlides, locate, mediaName, type Box, type ObjectPatch, type ParagraphStyle, type SimpleAction } from "@/lib/slides/draft";
import { writeMarks } from "@/lib/slides/inline";
import { SLIDE_BACKGROUNDS, SWATCH, SWATCHES, type SlideBackground } from "@/lib/slides/look";
import type { Panel, SlideObject } from "@/lib/slides/schema";
import type { EditorApi } from "./context";
import { CheckField, NumberField, SelectField, SwatchField, TextField } from "./fields";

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
    <TextField label={WORDS.properties.slideTitle} value={slide.title} required
      onType={title => typed({ do: "rename-slide", slide: slide.id, title }, `slide-title:${slide.id}`)} onDone={done} />
    <SelectField<DesignId> label={WORDS.properties.design} value={slide.design}
      options={DESIGN_IDS.map(id => ({ value: id, label: DESIGNS[id].name }))}
      onChoose={design => change({ do: "change-design", slides: [slide.id], design })} />
    <SelectField<SlideBackground> label={WORDS.properties.background} value={slide.background}
      options={SLIDE_BACKGROUNDS.map(id => ({ value: id, label: BACKGROUND_NAMES[id] }))}
      onChoose={background => change({ do: "set-background", slide: slide.id, background })} />
    <button type="button" className="sb-button" onClick={() => change({ do: "reset-design", slide: slide.id })}>{WORDS.properties.resetDesign}</button>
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
        <NumberField label={WORDS.properties.x} value={object.box.x} onCommit={value => place("x", value)} />
        <NumberField label={WORDS.properties.y} value={object.box.y} onCommit={value => place("y", value)} />
        <NumberField label={WORDS.properties.width} value={object.box.w} onCommit={value => place("w", value)} />
        <NumberField label={WORDS.properties.height} value={object.box.h} onCommit={value => place("h", value)} />
      </div>
    </fieldset>
    {object.kind === "title" ? <p className="sb-help">{WORDS.properties.titleNote}</p> : null}
    {object.kind === "text" ? <TextKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "shape" ? <>
      <SelectField label={WORDS.properties.shape} value={object.shape} options={Object.entries(SHAPE_NAMES).map(([value, label]) => ({ value: value as typeof object.shape, label }))}
        onChoose={shape => edit({ shape })} />
      <SwatchField legend={WORDS.properties.fill} value={object.fill ?? null}
        options={[{ value: null, label: WORDS.properties.noColour }, ...SWATCHES.map(id => ({ value: id, label: SWATCH[id].name, hex: SWATCH[id].hex }))]}
        onChoose={fill => edit({ fill })} />
      <SwatchField legend={WORDS.properties.outline} value={object.outline ?? null}
        options={[{ value: null, label: WORDS.properties.noColour }, ...SWATCHES.map(id => ({ value: id, label: SWATCH[id].name, hex: SWATCH[id].hex }))]}
        onChoose={outline => edit({ outline })} />
      <TextField label={WORDS.properties.description} value={object.description ?? ""} help={WORDS.properties.shapeDescriptionHelp} multiline rows={2}
        onType={text => edit({ description: text.trim() ? text : null }, "description")} onDone={done} />
    </> : null}
    {object.kind === "picture" ? <PictureKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "button" ? <ButtonKind api={api} object={object} panel={panel} edit={edit} /> : null}
    {object.kind === "cards" ? <CardsKind api={api} object={object} edit={edit} /> : null}
    {object.kind === "button" || object.kind === "text" || object.kind === "picture" ? <Looks api={api} object={object} /> : null}
  </fieldset>;
}

type Edit = (patch: ObjectPatch, field?: string) => string | null;

function TextKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "text" }>; edit: Edit }) {
  const { slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  return <>
    <SelectField label={WORDS.properties.size} value={typeof object.size === "string" ? object.size : "body"}
      options={[{ value: "body", label: WORDS.properties.sizes.body }, { value: "large", label: WORDS.properties.sizes.large }]}
      onChoose={size => edit({ size: size === "body" ? null : size })} />
    <SelectField label={WORDS.properties.align} value={object.align ?? "start"}
      options={[{ value: "start", label: WORDS.properties.aligns.start }, { value: "center", label: WORDS.properties.aligns.center }]}
      onChoose={align => edit({ align: align === "start" ? null : align })} />
    {object.paragraphs.map((paragraph, index) => <fieldset className="sb-group" key={index}>
      <legend>{WORDS.properties.paragraph(index + 1)}</legend>
      <SelectField<ParagraphStyle> label={WORDS.properties.style} value={paragraph.style as ParagraphStyle}
        options={STYLES.map(style => ({ value: style, label: STYLE_NAMES[style] }))}
        onChoose={style => change({ do: "set-paragraph", ...at, index, style })} />
      <TextField label={WORDS.properties.words} value={writeMarks(paragraph.runs)} multiline rows={3} help={WORDS.properties.marks}
        onType={text => typed({ do: "set-paragraph", ...at, index, text }, `paragraph:${object.id}:${index}`)} onDone={done} />
      {object.paragraphs.length > 1 ? <button type="button" className="sb-button" onClick={() => change({ do: "remove-paragraph", ...at, index })}>{WORDS.properties.removeParagraph}</button> : null}
    </fieldset>)}
    <button type="button" className="sb-button" onClick={() => change({ do: "add-paragraph", ...at, after: object.paragraphs.length - 1 })}>{WORDS.properties.addParagraph}</button>
  </>;
}

function PictureKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "picture" }>; edit: Edit }) {
  const { course, done } = api;
  const pictures = course.media.filter(item => item.kind === "picture");
  const item = course.media.find(entry => entry.id === object.media);
  return <>
    <SelectField label={WORDS.properties.picture} value={object.media} options={pictures.map(entry => ({ value: entry.id, label: mediaName(entry) }))}
      onChoose={media => edit({ media })} help={WORDS.media.lead} />
    <TextField label={WORDS.properties.pictureDescription} value={object.alt ?? item?.alt ?? ""} help={WORDS.properties.pictureDescriptionHelp} multiline rows={2}
      onType={text => edit({ alt: text.trim() ? text : null }, "alt")} onDone={done} disabled={Boolean(object.decorative)} />
    <CheckField label={WORDS.properties.decorative} checked={Boolean(object.decorative)} onToggle={decorative => edit({ decorative })} />
    <SelectField label={WORDS.properties.fitLabel} value={object.fit}
      options={[{ value: "fill", label: WORDS.properties.fit.fill }, { value: "fit", label: WORDS.properties.fit.fit }]}
      onChoose={fit => edit({ fit })} />
    <TextField label={WORDS.properties.focus} value={object.focus ?? ""} help={WORDS.properties.focusHelp}
      onType={text => edit({ focus: text.trim() ? text.trim() : null }, "focus")} onDone={done} />
  </>;
}

function ButtonKind({ api, object, panel, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "button" }>; panel: Panel | null; edit: Edit }) {
  const { course, slide, change, done } = api;
  const single = object.when.length === 1 && object.when[0].then.length === 1 && !object.when[0].onlyIf ? object.when[0].then[0] : undefined;
  const current = !object.when.length ? "none"
    : single?.do === "show-panel" ? `panel:${single.panel}`
    : single?.do === "go-to" && single.slide ? `slide:${single.slide}` : "more";
  const options = [
    { value: "none", label: WORDS.properties.actionNone },
    ...(current === "more" ? [{ value: "more", label: WORDS.properties.actionMore }] : []),
    ...(panel ? [] : slide.panels.map(entry => ({ value: `panel:${entry.id}`, label: WORDS.properties.actionPanel(entry.name) }))),
    { value: "slide:next", label: WORDS.properties.actionNext },
    { value: "slide:previous", label: WORDS.properties.actionPrevious },
    ...allSlides(course).filter(entry => entry.id !== slide.id).map(entry => ({ value: `slide:${entry.id}`, label: WORDS.properties.actionSlide(entry.title) })),
  ];
  return <>
    <TextField label={WORDS.properties.label} value={object.label} onType={label => edit({ label }, "label")} onDone={done} required />
    <SelectField label={WORDS.properties.buttonStyle} value={object.style}
      options={[{ value: "primary", label: WORDS.properties.buttonStyles.primary }, { value: "secondary", label: WORDS.properties.buttonStyles.secondary }]}
      onChoose={style => edit({ style })} />
    <SelectField label={WORDS.properties.action} value={current} options={options}
      onChoose={value => {
        if (value === "more") return null;
        const [kind, id] = value.split(":");
        const action: SimpleAction | null = kind === "panel" ? { do: "show-panel", panel: id } : kind === "slide" ? { do: "go-to", slide: id } : null;
        return change({ do: "button-action", slide: slide.id, object: object.id, action });
      }} />
  </>;
}

function CardsKind({ api, object, edit }: { api: EditorApi; object: Extract<SlideObject, { kind: "cards" }>; edit: Edit }) {
  const { slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  return <>
    <TextField label={WORDS.properties.cardsPrompt} value={object.prompt ?? ""} multiline rows={2} onType={text => edit({ prompt: text.trim() ? text : null }, "prompt")} onDone={done} />
    {object.cards.map((card, index) => <fieldset className="sb-group" key={card.id}>
      <legend>{WORDS.properties.card(index + 1)}</legend>
      <TextField label={WORDS.properties.front} value={card.front} onType={front => typed({ do: "edit-card", ...at, card: card.id, front }, `card-front:${card.id}`)} onDone={done} />
      <TextField label={WORDS.properties.back} value={card.back} multiline rows={2} onType={back => typed({ do: "edit-card", ...at, card: card.id, back }, `card-back:${card.id}`)} onDone={done} />
      <div className="sb-row">
        <button type="button" className="sb-button" disabled={index === 0} onClick={() => change({ do: "move-card", ...at, card: card.id, by: -1 })}>{WORDS.properties.moveUp}</button>
        <button type="button" className="sb-button" disabled={index === object.cards.length - 1} onClick={() => change({ do: "move-card", ...at, card: card.id, by: 1 })}>{WORDS.properties.moveDown}</button>
        <button type="button" className="sb-button" onClick={() => change({ do: "remove-card", ...at, card: card.id })}>{WORDS.properties.remove}</button>
      </div>
    </fieldset>)}
    <button type="button" className="sb-button" onClick={() => change({ do: "add-card", ...at })}>{WORDS.properties.addCard}</button>
  </>;
}

function Looks({ api, object }: { api: EditorApi; object: SlideObject }) {
  const { course, slide, change, typed, done } = api;
  const at = { slide: slide.id, object: object.id };
  const pictures = course.media.filter(item => item.kind === "picture");
  return <fieldset className="sb-group">
    <legend>{WORDS.properties.looks}</legend>
    <p className="sb-help">{WORDS.properties.looksLead}</p>
    {(object.looks ?? []).map(look => <fieldset className="sb-group" key={look.id}>
      <legend>{look.name}</legend>
      <TextField label={WORDS.properties.lookName} value={look.name} onType={name => typed({ do: "edit-look", ...at, look: look.id, name }, `look-name:${look.id}`)} onDone={done} />
      {object.kind === "button" ? <TextField label={WORDS.properties.lookLabel} value={look.label ?? ""} onType={label => typed({ do: "edit-look", ...at, look: look.id, label }, `look-label:${look.id}`)} onDone={done} /> : null}
      {object.kind === "text" ? <TextField label={WORDS.properties.lookWords} value={look.paragraphs ? writeMarks(look.paragraphs[0].runs) : ""} multiline rows={2}
        onType={text => typed({ do: "edit-look", ...at, look: look.id, text }, `look-text:${look.id}`)} onDone={done} help={WORDS.properties.marks} /> : null}
      {object.kind === "picture" ? <SelectField label={WORDS.properties.lookPicture} value={look.media ?? ""}
        options={[{ value: "", label: WORDS.properties.actionNone }, ...pictures.map(item => ({ value: item.id, label: mediaName(item) }))]}
        onChoose={media => media ? change({ do: "edit-look", ...at, look: look.id, media }) : null} /> : null}
      <button type="button" className="sb-button" onClick={() => change({ do: "remove-look", ...at, look: look.id })}>{WORDS.properties.removeLook}</button>
    </fieldset>)}
    <button type="button" className="sb-button" onClick={() => change({ do: "add-look", ...at })}>{WORDS.properties.addLook}</button>
  </fieldset>;
}
