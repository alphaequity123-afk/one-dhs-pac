"use client";

/**
 * The slide details beside the canvas, as tabs: Properties, Objects, Panels, Reading order, Narration, Values, Course
 * media and Course.
 * Arrow keys move between the tabs; each tab's panel follows in the Tab order.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { WORDS, KIND_NAMES, MEDIA_KIND_NAMES, withKind } from "@/lib/slides/builder-words";
import { ADD_KINDS, addKindName, locate, mediaName, mediaNames, mediaUse, type AddKind } from "@/lib/slides/draft";
import type { Added, LibraryFile } from "@/lib/slides/host";
import { automaticOrder, panelsOpenedBy } from "@/lib/slides/reading-order";
import type { MediaItem, Panel, SlideObject } from "@/lib/slides/schema";
import { addFile, ChooseFile } from "./choose-file";
import type { EditorApi, TabId } from "./context";
import { CourseApplication } from "./course-application";
import { CheckField, MediaPicture, NumberField, SelectField, TextField } from "./fields";
import { NarrationTab } from "./narration";
import { Properties } from "./properties";
import { Values } from "./values";

export const TABS: TabId[] = ["properties", "objects", "panels", "reading", "narration", "values", "media", "course"];

export function SidePanel({ api, tab, setTab, order }: { api: EditorApi; tab: TabId; setTab: (tab: TabId) => void; order: string[] }) {
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = TABS.indexOf(tab);
    let next = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (at + 1) % TABS.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (at - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    if (next < 0) return;
    event.preventDefault();
    setTab(TABS[next]);
    document.getElementById(`sb-tab-${TABS[next]}`)?.focus();
  };
  return <>
    <h2 className="sr-only">{WORDS.editor.regions.side}</h2>
    <div className="sb-tabs" role="tablist" aria-label={WORDS.editor.regions.side} onKeyDown={onKey}>
      {TABS.map(id => <button key={id} type="button" role="tab" id={`sb-tab-${id}`} aria-selected={tab === id} aria-controls={`sb-panel-${id}`}
        tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>{WORDS.editor.tabs[id]}</button>)}
    </div>
    <div className="sb-tabpanel" role="tabpanel" id={`sb-panel-${tab}`} aria-labelledby={`sb-tab-${tab}`}>
      {tab === "properties" ? <Properties api={api} /> : null}
      {tab === "objects" ? <Objects api={api} toMedia={() => { setTab("media"); document.getElementById("sb-tab-media")?.focus(); }} /> : null}
      {tab === "panels" ? <Panels api={api} /> : null}
      {tab === "reading" ? <Reading api={api} order={order} /> : null}
      {tab === "narration" ? <NarrationTab api={api} /> : null}
      {tab === "values" ? <Values api={api} /> : null}
      {tab === "media" ? <Media api={api} /> : null}
      {tab === "course" ? <CourseDetails api={api} /> : null}
    </div>
  </>;
}

// ---------------------------------------------------------------------------------------------------------------
// Objects

function Objects({ api, toMedia }: { api: EditorApi; toMedia: () => void }) {
  const { course, slide, editingPanel, change, media } = api;
  const [kind, setKind] = useState<AddKind>("text");
  const [chosen, setChosen] = useState("");
  const takes = kind === "picture" ? "picture" : kind === "download" ? "document" : null, says = takes && WORDS.objects.file[takes];
  const files = takes ? course.media.filter(item => item.kind === takes) : [], file = (files.find(item => item.id === chosen) ?? files[0])?.id;
  const kindId = useId(), fileId = useId();
  const panel = slide.panels.find(entry => entry.id === editingPanel);
  const kinds = ADD_KINDS.filter(entry => entry !== "title" || (!panel && !slide.objects.some(object => object.kind === "title")));
  const add = () => change({ do: "add-object", slide: slide.id, kind, ...(panel ? { panel: panel.id } : {}), ...(file ? { media: file } : {}) });
  const names = useMemo(() => mediaNames(course), [course]);
  return <div>
    <h3>{WORDS.objects.heading}</h3>
    <p className="sb-help">{WORDS.objects.lead}</p>
    <div className="sb-add">
      <div className="sb-field">
        <label htmlFor={kindId}>{WORDS.objects.addWhat}</label>
        <select id={kindId} value={kind} data-field="add-object" onChange={event => setKind(event.target.value as AddKind)}>
          {kinds.map(entry => <option key={entry} value={entry}>{addKindName(entry)}</option>)}
        </select>
      </div>
      {says && file ? <div className="sb-field">
        <label htmlFor={fileId}>{says.fromCourse}</label>
        <select id={fileId} value={file} onChange={event => setChosen(event.target.value)}>
          {files.map(item => <option key={item.id} value={item.id}>{names.get(item.id)}</option>)}
        </select>
      </div> : null}
      {takes && !file ? null : <button type="button" className="sb-button is-primary" onClick={add}>
        {WORDS.objects.addButton}{panel ? ` (${WORDS.objects.inPanel(panel.name)})` : ""}
      </button>}
      {!says ? null : media.adding ? <div className="sb-add-file">
        {file ? <p>{WORDS.objects.orFile}</p> : null}
        <ChooseFile key={`${takes}${slide.id}${panel?.id}`} api={api} kind={takes!} panel={panel?.id} label={says.choose} />
      </div> : file ? null : <>
        <p className="sb-help">{says.none}</p>
        <div className="sb-row"><button type="button" className="sb-button" data-to-media="" onClick={toMedia}>{WORDS.objects.toMedia}</button></div>
      </>}
    </div>
    <ObjectGroup api={api} title={WORDS.objects.onBase} objects={slide.objects} panel={null} />
    {slide.panels.map(entry => <ObjectGroup key={entry.id} api={api} title={WORDS.objects.inPanel(entry.name)} objects={entry.objects} panel={entry} />)}
  </div>;
}

function ObjectGroup({ api, title, objects, panel }: { api: EditorApi; title: string; objects: SlideObject[]; panel: Panel | null }) {
  const { slide, selection, select, change, typed, done, hiddenWhileEditing, toggleHidden, setEditingPanel } = api;
  const headingId = useId();
  const frontToBack = [...objects].reverse();
  return <div className="sb-object-group">
    <h4 id={headingId}>{title}</h4>
    {!objects.length ? <p className="sb-help">{panel ? WORDS.objects.noneInPanel : WORDS.objects.none}</p> : null}
    <ul className="sb-objects" aria-labelledby={headingId}>
      {frontToBack.map((object, index) => {
        const chosen = selection.includes(object.id);
        const at = { slide: slide.id, object: object.id };
        return <li key={object.id} className={chosen ? "is-selected" : undefined}>
          <div className="sb-object-row">
            <button type="button" className="sb-object-button" aria-pressed={chosen} data-object-button={object.id}
              onClick={event => {
                if (panel) setEditingPanel(panel.id);
                select(event.shiftKey ? (chosen ? selection.filter(id => id !== object.id) : [...selection, object.id]) : [object.id]);
              }}>
              <span className="sr-only">{WORDS.objects.select(object.name)}: </span>
              <span aria-hidden="true">{object.name}</span> <span className="sb-kind">({KIND_NAMES[object.kind]})</span>
            </button>
            <button type="button" className="sb-button sb-small" aria-disabled={index === 0 || undefined} aria-label={`${WORDS.objects.forward}: ${object.name}`}
              onClick={() => { if (index > 0) change({ do: "restack", slide: slide.id, object: object.id, to: "forward" }); }}>{WORDS.objects.forward}</button>
            <button type="button" className="sb-button sb-small" aria-disabled={index === frontToBack.length - 1 || undefined} aria-label={`${WORDS.objects.back}: ${object.name}`}
              onClick={() => { if (index < frontToBack.length - 1) change({ do: "restack", slide: slide.id, object: object.id, to: "back" }); }}>{WORDS.objects.back}</button>
          </div>
          {chosen && selection.length === 1 ? <div className="sb-object-more">
            <TextField label={WORDS.objects.rename} value={object.name} onType={name => typed({ do: "edit-object", ...at, patch: { name } }, `name:${object.id}`)} onDone={done} />
            <CheckField label={WORDS.objects.lock} checked={Boolean(object.locked)} onToggle={locked => change({ do: "edit-object", ...at, patch: { locked } })} />
            <CheckField label={WORDS.objects.hideWhileEditing} checked={hiddenWhileEditing.has(object.id)} onToggle={() => { toggleHidden(object.id); return null; }} />
            <CheckField label={WORDS.objects.skip} checked={object.reading === "skip"} onToggle={skip => change({ do: "edit-object", ...at, patch: { skip } })} />
            <CheckField label={WORDS.objects.hiddenAtStart} checked={Boolean(object.startHidden)} field="start-hidden" onToggle={startHidden => change({ do: "edit-object", ...at, patch: { startHidden } })} />
            <div className="sb-row">
              <button type="button" className="sb-button" onClick={() => change({ do: "duplicate-objects", slide: slide.id, objects: [object.id] })}>{WORDS.objects.duplicate}</button>
              <button type="button" className="sb-button" onClick={() => change({ do: "delete-objects", slide: slide.id, objects: [object.id] })}>{WORDS.objects.delete}</button>
            </div>
          </div> : null}
        </li>;
      })}
    </ul>
  </div>;
}

// ---------------------------------------------------------------------------------------------------------------
// Panels

function Panels({ api }: { api: EditorApi }) {
  const { slide, editingPanel, setEditingPanel, change, typed, done } = api;
  const buttons = slide.objects.filter(object => object.kind === "button");
  return <div>
    <h3>{WORDS.panels.heading}</h3>
    <p className="sb-help">{WORDS.panels.lead}</p>
    <div className="sb-panel-row">
      <span>{WORDS.panels.base}</span>
      <button type="button" className="sb-button" aria-pressed={editingPanel === null} onClick={() => setEditingPanel(null)}>
        {editingPanel === null ? WORDS.panels.showing : WORDS.panels.show}<span className="sr-only">: {WORDS.panels.base}</span>
      </button>
    </div>
    {!slide.panels.length ? <p className="sb-help">{WORDS.panels.none}</p> : null}
    {slide.panels.map(panel => {
      const opener = slide.objects.find(object => panelsOpenedBy(object).includes(panel.id));
      const at = { slide: slide.id, panel: panel.id };
      return <fieldset className="sb-group" key={panel.id}>
        <legend>{panel.name} ({WORDS.panels.kinds[panel.kind]})</legend>
        <button type="button" className="sb-button" aria-pressed={editingPanel === panel.id} onClick={() => setEditingPanel(editingPanel === panel.id ? null : panel.id)}>
          {editingPanel === panel.id ? WORDS.panels.showing : WORDS.panels.show}<span className="sr-only">: {panel.name}</span>
        </button>
        <TextField label={WORDS.panels.name} value={panel.name} onType={name => typed({ do: "edit-panel", ...at, name }, `panel-name:${panel.id}`)} onDone={done} />
        <TextField label={WORDS.panels.heading2} value={panel.heading} field={`panel-heading:${panel.id}`} onType={heading => typed({ do: "edit-panel", ...at, heading }, `panel-heading:${panel.id}`)} onDone={done} />
        <SelectField label={WORDS.panels.kind} value={panel.kind} options={[{ value: "panel", label: WORDS.panels.kinds.panel }, { value: "dialog", label: WORDS.panels.kinds.dialog }]}
          onChoose={kind => change({ do: "edit-panel", ...at, kind })} />
        <fieldset className="sb-group sb-position">
          <legend>{WORDS.panels.area}</legend>
          <div className="sb-grid4">
            <NumberField label={WORDS.properties.x} value={panel.area.x} onCommit={x => change({ do: "edit-panel", ...at, area: { ...panel.area, x } })} />
            <NumberField label={WORDS.properties.y} value={panel.area.y} onCommit={y => change({ do: "edit-panel", ...at, area: { ...panel.area, y } })} />
            <NumberField label={WORDS.properties.width} value={panel.area.w} onCommit={w => change({ do: "edit-panel", ...at, area: { ...panel.area, w } })} />
            <NumberField label={WORDS.properties.height} value={panel.area.h} onCommit={h => change({ do: "edit-panel", ...at, area: { ...panel.area, h } })} />
          </div>
        </fieldset>
        <SelectField label={WORDS.panels.openedBy} value={opener?.id ?? ""} field={`opened-by:${panel.id}`}
          options={[{ value: "", label: WORDS.panels.noButton }, ...buttons.map(button => ({ value: button.id, label: button.name })), { value: "new", label: WORDS.panels.newButton }]}
          onChoose={value => change({ do: "panel-opened-by", ...at, button: value === "" ? null : value })} />
        <button type="button" className="sb-button" onClick={() => change({ do: "delete-panel", ...at })}>{WORDS.panels.delete}<span className="sr-only">: {panel.name}</span></button>
      </fieldset>;
    })}
    <div className="sb-row">
      <button type="button" className="sb-button is-primary" onClick={() => change({ do: "add-panel", slide: slide.id, kind: "panel" })}>{WORDS.panels.add}</button>
      <button type="button" className="sb-button" onClick={() => change({ do: "add-panel", slide: slide.id, kind: "dialog" })}>{WORDS.panels.addDialog}</button>
    </div>
  </div>;
}

// ---------------------------------------------------------------------------------------------------------------
// Reading order

function Reading({ api, order }: { api: EditorApi; order: string[] }) {
  const { course, slide, change, typed, done, numbers, setNumbers } = api;
  const lookup = (id: string) => course.media.find(item => item.id === id) as { decorative?: true; alt?: string } | undefined;
  const automatic = !slide.readingOrder || automaticOrder(slide, lookup).join() === slide.readingOrder.join();
  const everything = [...slide.objects.map(object => ({ object, panel: null as Panel | null })), ...slide.panels.flatMap(panel => panel.objects.map(object => ({ object, panel })))];
  const notRead = everything.filter(entry => !order.includes(entry.object.id));
  const description = (object: SlideObject) => {
    const at = { slide: slide.id, object: object.id };
    if (object.kind === "picture" && !object.decorative) {
      const item = course.media.find(entry => entry.id === object.media);
      return <TextField label={`${WORDS.reading.description}: ${object.name}`} value={object.alt ?? item?.alt ?? ""} multiline rows={2}
        onType={text => typed({ do: "edit-object", ...at, patch: { alt: text.trim() ? text : null } }, `alt:${object.id}`)} onDone={done} />;
    }
    if (object.kind === "shape" && !object.paragraphs) {
      return <TextField label={`${WORDS.reading.description}: ${object.name}`} value={object.description ?? ""} multiline rows={2}
        onType={text => typed({ do: "edit-object", ...at, patch: { description: text.trim() ? text : null } }, `description:${object.id}`)} onDone={done} />;
    }
    return null;
  };
  return <div>
    <h3>{WORDS.reading.heading}</h3>
    <p className="sb-help">{WORDS.reading.lead}</p>
    <p>{automatic ? WORDS.reading.automatic : WORDS.reading.custom}</p>
    <div className="sb-row">
      <button type="button" className="sb-button" data-field="reading-automatic" aria-disabled={automatic || undefined} onClick={() => { if (!automatic) change({ do: "reading-automatic", slide: slide.id }); }}>{WORDS.reading.useAutomatic}</button>
    </div>
    <CheckField label={WORDS.canvas.numbers} checked={numbers} onToggle={on => { setNumbers(on); return null; }} />
    {!order.length ? <p className="sb-help">{WORDS.reading.none}</p> : null}
    <ol className="sb-reading">
      {order.map((id, index) => {
        const found = locate(slide, id);
        if (!found) return null;
        const object = found.object;
        return <li key={id}>
          <div className="sb-object-row">
            <span className="sb-reading-name">{object.name} <span className="sb-kind">({KIND_NAMES[object.kind]}{found.panel ? `, ${WORDS.reading.inPanel(found.panel.name)}` : ""})</span></span>
            <button type="button" className="sb-button sb-small" aria-disabled={index === 0 || undefined} aria-label={`${WORDS.reading.moveUp}: ${object.name}`}
              onClick={() => { if (index > 0) change({ do: "reading-move", slide: slide.id, object: id, by: -1 }); }}>{WORDS.reading.moveUp}</button>
            <button type="button" className="sb-button sb-small" aria-disabled={index === order.length - 1 || undefined} aria-label={`${WORDS.reading.moveDown}: ${object.name}`}
              onClick={() => { if (index < order.length - 1) change({ do: "reading-move", slide: slide.id, object: id, by: 1 }); }}>{WORDS.reading.moveDown}</button>
          </div>
          <CheckField label={`${WORDS.reading.skip}: ${object.name}`} checked={false} onToggle={skip => change({ do: "edit-object", slide: slide.id, object: id, patch: { skip } })} />
          {description(object)}
        </li>;
      })}
    </ol>
    {notRead.length ? <>
      <h4>{WORDS.reading.skipped}</h4>
      <ul className="sb-reading">
        {notRead.map(({ object }) => <li key={object.id}>
          <CheckField label={`${WORDS.reading.skip}: ${object.name}`} checked={object.reading === "skip"} disabled={object.reading !== "skip"}
            onToggle={skip => change({ do: "edit-object", slide: slide.id, object: object.id, patch: { skip } })} />
        </li>)}
      </ul>
    </> : null}
  </div>;
}

// ---------------------------------------------------------------------------------------------------------------
// Course media

function Media({ api }: { api: EditorApi }) {
  const { course, change, typed, done, announce, media } = api;
  const [files, setFiles] = useState<LibraryFile[] | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const fileId = useId(), filterId = useId();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let live = true;
    media.library().then(found => { if (live) setFiles(found); }).catch(() => { if (live) setFiles([]); });
    return () => { live = false; };
  }, [media]);
  const matches = useMemo(() => {
    const words = filter.trim().toLowerCase();
    return (files ?? []).filter(file => !words || file.src.toLowerCase().includes(words)).slice(0, 40);
  }, [files, filter]);

  const added = (item: Omit<MediaItem, "id">) => {
    const tried = change({ do: "add-media", item });
    if (!tried) announce(WORDS.media.added(mediaName({ ...item })));
    return tried;
  };
  /** Adds a file of the owner's own: the one chosen in the field, or one chosen in the host's own window. */
  const upload = async () => {
    if (busy) return;
    const file = media.adding === "field" ? input.current?.files?.[0] ?? null : null;
    if (media.adding === "field" && !file) { setProblem(WORDS.uploads.noFile); announce(WORDS.uploads.noFile); return; }
    setBusy(true); setProblem(null);
    const result = await addFile(media, file);
    setBusy(false);
    if (!result) return;
    if ("problem" in result) { setProblem(result.problem); announce(result.problem); return; }
    added(result.item);
    if (input.current) input.current.value = "";
  };
  const useSiteFile = async (src: string) => {
    let result: Added;
    try { result = await media.fromLibrary(src); } catch { result = { ok: false, why: "refused", problems: [WORDS.uploads.failed] }; }
    if (result.ok) added(result.item);
    else if (result.why === "refused") announce(result.problems.join(" ") || WORDS.uploads.notSiteFile);
  };

  // The names stay while a file is described, and are given again when one comes or goes: a name taken from a picture's
  // description would otherwise change under the person who is typing it.
  const listed = course.media.map(item => item.id).join();
  const names = useMemo(() => mediaNames(course), [listed]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div>
    <h3>{WORDS.media.heading}</h3>
    <p className="sb-help">{WORDS.media.lead}</p>
    {!course.media.length ? <p>{WORDS.media.none}</p> : null}
    <ul className="sb-media" data-field="media-list" tabIndex={-1} aria-label={WORDS.media.heading}>
      {course.media.map(item => {
        const uses = mediaUse(course, item.id);
        const name = withKind(item.title || names.get(item.id)!, item.type), offered = course.downloads.some(entry => entry.media === item.id);
        return <li key={item.id} data-media={item.id}>
          {item.kind === "picture" && item.src ? <MediaPicture src={media.address(item.src)} /> : null}
          <p className="sb-media-name"><strong>{name}</strong> <span className="sb-kind">({MEDIA_KIND_NAMES[item.kind]}{item.width && item.height ? `, ${item.width} by ${item.height}` : ""}{item.seconds ? `, ${Math.round(item.seconds)} seconds` : ""})</span></p>
          <p className="sb-help">{uses ? WORDS.media.usedOn(uses) : WORDS.media.notUsed}</p>
          {item.kind === "document" ? <p className="sb-help">{offered ? WORDS.media.offered : WORDS.media.notOffered}</p> : null}
          {item.kind === "picture" ? <>
            <TextField label={WORDS.media.description} of={name} value={item.alt ?? ""} multiline rows={2} disabled={Boolean(item.decorative)} field={`media-alt:${item.id}`}
              onType={alt => typed({ do: "edit-media", media: item.id, alt: alt.trim() ? alt : null }, `media-alt:${item.id}`)} onDone={done} />
            <CheckField label={WORDS.media.decorative} of={name} checked={Boolean(item.decorative)} onToggle={decorative => change({ do: "edit-media", media: item.id, decorative })} />
          </> : null}
          {item.kind === "video" ? <>
            <TextField label={WORDS.media.transcript} of={name} value={(item.transcript ?? []).join("\n\n")} multiline rows={4} help={WORDS.media.transcriptHelp} field={`media-transcript:${item.id}`}
              onType={transcript => typed({ do: "edit-media", media: item.id, transcript: transcript.trim() ? transcript : null }, `media-transcript:${item.id}`)} onDone={done} />
            <SelectField label={WORDS.media.captions} of={name} value={item.captions ?? ""} help={WORDS.media.captionsHelp} field={`media-captions:${item.id}`}
              options={[{ value: "", label: WORDS.media.noCaptions }, ...course.media.filter(entry => entry.kind === "captions").map(entry => ({ value: entry.id, label: names.get(entry.id)! }))]}
              onChoose={captions => change({ do: "edit-media", media: item.id, captions: captions || null })} />
          </> : null}
          {item.kind === "document" ? <TextField label={WORDS.media.title} of={name} value={item.title ?? ""} field={`media-title:${item.id}`}
            onType={title => typed({ do: "edit-media", media: item.id, title: title.trim() ? title : null }, `media-title:${item.id}`)} onDone={done} /> : null}
          <button type="button" className="sb-button" onClick={() => change({ do: "remove-media", media: item.id })}>{WORDS.media.remove}<span className="sr-only">: {name}</span></button>
        </li>;
      })}
    </ul>

    <h4>{media.adding === "window" ? WORDS.media.add : WORDS.media.upload}</h4>
    {media.adding === "field" ? <div className="sb-upload">
      <div className="sb-field">
        <label htmlFor={fileId}>{WORDS.media.upload}</label>
        <input id={fileId} ref={input} type="file" aria-describedby={`${fileId}-help${problem ? ` ${fileId}-problem` : ""}`}
          accept=".jpg,.jpeg,.png,.webp,.avif,.mp3,.m4a,.vtt,.srt,.pdf,.docx,.xlsx,.pptx" />
        <p className="sb-help" id={`${fileId}-help`}>{WORDS.media.uploadHelp}</p>
        {problem ? <p className="sb-problem" id={`${fileId}-problem`}>{problem}</p> : null}
      </div>
      <button type="button" className="sb-button is-primary" onClick={() => { void upload(); }} aria-disabled={busy || undefined}>{busy ? WORDS.media.uploading : WORDS.media.upload}</button>
    </div> : media.adding === "window" ? <div className="sb-upload">
      {/* The host opens the system's own window: the page never holds the file or learns where it was. */}
      <p className="sb-help" id={`${fileId}-help`}>{WORDS.media.uploadHelp}</p>
      <button type="button" className="sb-button is-primary" data-choose-file="" aria-describedby={`${fileId}-help${problem ? ` ${fileId}-problem` : ""}`}
        onClick={() => { void upload(); }} aria-disabled={busy || undefined}>{busy ? WORDS.media.adding : WORDS.media.chooseFile}</button>
      {problem ? <p className="sb-problem" id={`${fileId}-problem`}>{problem}</p> : null}
    </div> : <p>{WORDS.media.noBucket}</p>}

    {/* The files the host already has. A host with none shows nothing here. */}
    {files === null || files.length ? <>
      <h4>{WORDS.media.siteFiles}</h4>
      <div className="sb-field">
        <label htmlFor={filterId}>{WORDS.media.siteFilter}</label>
        <input id={filterId} type="search" value={filter} onChange={event => setFilter(event.target.value)} aria-describedby={`${filterId}-count`} />
        <p className="sb-help" id={`${filterId}-count`} aria-live="polite">{files ? WORDS.media.siteCount(matches.length) : ""}</p>
      </div>
      <ul className="sb-site-files" data-library="">
        {matches.map(file => <li key={file.src}>
          <span className="sb-site-file">{file.src}</span>
          <button type="button" className="sb-button sb-small" onClick={() => { void useSiteFile(file.src); }}>{WORDS.media.choose}<span className="sr-only">: {file.src}</span></button>
        </li>)}
      </ul>
    </> : null}
  </div>;
}

// ---------------------------------------------------------------------------------------------------------------
// Course details

function CourseDetails({ api }: { api: EditorApi }) {
  const { course, typed, done } = api;
  const cover = course.cover ? course.media.find(item => item.id === course.cover?.media) : undefined;
  return <div>
    <h3>{WORDS.course.heading}</h3>
    <TextField label={WORDS.course.title} value={course.title} required field="course-title" onType={title => typed({ do: "course-details", title }, "course-title")} onDone={done} />
    <TextField label={WORDS.course.slug} value={course.slug} help={WORDS.course.slugHelp} onType={slug => typed({ do: "course-details", slug }, "course-slug")} onDone={done} />
    <TextField label={WORDS.course.summary} value={course.summary} multiline rows={3} field="course-summary" onType={summary => typed({ do: "course-details", summary }, "course-summary")} onDone={done} />
    <CourseApplication api={api} />
    {cover ? <TextField label={WORDS.course.coverDescription} value={course.cover?.alt ?? cover.alt ?? ""} multiline rows={2} help={WORDS.course.coverDescriptionHelp} field="cover-alt"
      onType={coverAlt => typed({ do: "course-details", coverAlt: coverAlt.trim() ? coverAlt : null }, "cover-alt")} onDone={done} /> : null}
  </div>;
}
