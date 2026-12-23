"use client";

/**
 * The Slide builder's editor: the course map, the slide canvas and the slide details, around one working copy of the
 * course. Every change goes through lib/slides/draft.ts, so the course is always valid, and into Undo and Redo.
 *
 * The course is kept through the host's store a moment after each change (lib/slides/host.ts, saver.ts). When newer
 * work was kept from somewhere else first, the owner chooses: open the newer copy, or keep this one. Until a change is
 * kept, a copy of it is put aside through the store, and offered back the next time the course opens.
 *
 * The editor names no address and keeps nothing itself: the course, its files, the pages in its frames, the file it
 * downloads and the way to the other screens all come from the host.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { allSlides, apply, fileText, findSlide, locate, openCourse, record, redo, seal, startHistory, undo, type Change, type History } from "@/lib/slides/draft";
import { packageBytes, runChecks, type CheckItem } from "@/lib/slides/checks";
import type { SlideHost, SlideStore } from "@/lib/slides/host";
import { learnerCourse } from "@/lib/slides/learner";
import { effectiveOrder } from "@/lib/slides/reading-order";
import type { SlideCourse } from "@/lib/slides/schema";
import { Canvas } from "./canvas";
import { CheckPanel, useOverflow } from "./check";
import type { EditorApi, TabId } from "./context";
import { CourseMap } from "./course-map";
import { AnnounceContext, Dialog, type Tried } from "./fields";
import { sayInDialog, useFocusKeeper } from "./focus";
import { PlaceLink } from "./nav";
import { PublishDialog } from "./publish";
import { createSaver, saveWords, type Saver, type SaveView } from "./saver";
import { SidePanel } from "./side";
import { painterFrom, type Painter, type PlayerWindow } from "./thumbnail";

export type { Saving } from "./saver";

export function SlideEditor({ host, store, start }: {
  host: SlideHost; store: SlideStore;
  /** The slide to open first, for a person who comes back from the preview. Otherwise the course's first slide. */
  start?: string;
}) {
  const initial = useMemo(() => {
    const opened = openCourse(store.file);
    if (!opened.ok) throw new Error(opened.problems.join("\n"));
    return opened.course;
  }, [store]);

  const [history, setHistoryState] = useState<History>(() => startHistory(initial));
  const historyRef = useRef(history);
  const setHistory = useCallback((next: History) => { historyRef.current = next; setHistoryState(next); }, []);
  const course = history.course;

  const [slideId, setSlideId] = useState(() => (start === undefined ? undefined : findSlide(initial, start)?.slide.id) ?? allSlides(initial)[0].id);
  const [selection, setSelection] = useState<string[]>([]);
  const [editingPanel, setEditingPanel] = useState<string | null>(null);
  const [hiddenWhileEditing, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [tab, setTab] = useState<TabId>("properties");
  const [narrationTarget, setNarrationTarget] = useState("");
  const [checkOpen, setCheckOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [numbers, setNumbers] = useState(false);
  const [live, setLive] = useState("");
  const [saveView, setSaveView] = useState<SaveView>({ state: "saved", said: null });
  const [safety, setSafety] = useState<SlideCourse | null>(null);
  const used = useRef(new Set<string>());
  const lastProblem = useRef<string | null>(null);
  // The lowest number a new slide may take: it never goes down in this visit, even when Undo takes slides away, so a
  // number once given is not given to another slide (learners' saved places are kept by slide number).
  const floor = useRef(initial.nextNumber);
  const raise = (next: SlideCourse) => { floor.current = Math.max(floor.current, next.nextNumber); };
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusKeeper(rootRef);
  // The learner player, once the canvas has it: the course map draws its small slides with it.
  const [painter, setPainter] = useState<Painter | null>(null);
  const onPlayer = useCallback((page: PlayerWindow) => setPainter(painterFrom(page)), []);

  // What is announced: set to empty first, so the same words said twice are read twice. While a dialog is open, its
  // own live region says it too, since screen readers hear only the dialog.
  const announce = useCallback((text: string) => {
    setLive("");
    window.setTimeout(() => setLive(text), 30);
    sayInDialog(text);
  }, []);

  const found = findSlide(course, slideId) ?? findSlide(course, allSlides(course)[0].id)!;
  const slide = found.slide;

  // Keep the open slide, the selection and the panel shown for editing pointing at things that still exist.
  //
  // What runs after each change asks for another drawing only when there is something new to show. Keys can come faster
  // than the page draws (one held down, or words put in by dictation), and React stops a page that asks for one more
  // drawing after each of fifty in a row.
  useEffect(() => {
    if (!findSlide(course, slideId)) setSlideId(allSlides(course)[Math.min(found.l, allSlides(course).length - 1)]?.id ?? allSlides(course)[0].id);
    if (selection.some(id => !locate(slide, id))) setSelection(selection.filter(id => locate(slide, id)));
    if (editingPanel && !slide.panels.some(panel => panel.id === editingPanel)) setEditingPanel(null);
  }, [course, slideId, slide, selection, editingPanel, found.l]);

  const openSlide = useCallback((id: string) => {
    setSlideId(id);
    setSelection([]);
    setEditingPanel(null);
    setNarrationTarget("");
  }, []);

  const afterChange = (change: Change, created?: string, select?: string[]) => {
    if (select) setSelection(select);
    if (!created) return;
    if (change.do === "add-slide") openSlide(created);
    else if (change.do === "add-object") setSelection([created]);
    else if (change.do === "add-panel") setEditingPanel(created);
    else if (change.do === "duplicate-slides") openSlide(created);
    else if (change.do === "panel-opened-by") setSelection([created]);
  };

  const change = useCallback((next: Change): Tried => {
    const current = historyRef.current;
    const result = apply(current.course, next, { used: used.current, nextNumber: floor.current });
    if (!result.ok) { announce(result.problem); return result.problem; }
    raise(result.course);
    setHistory(record(seal(current), result.course, result.label));
    announce(result.label);
    afterChange(next, result.created, result.select);
    return null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announce, setHistory]);

  const typed = useCallback((next: Change, field: string): Tried => {
    const current = historyRef.current;
    // Each keystroke in one field is applied to the course as it was before the typing began, so what one keystroke
    // changed in passing (an object's sentence, when the script was shorter for a moment) comes back with the next.
    const merging = current.merge === field && current.past.length > 0;
    const base = merging ? current.past[current.past.length - 1].course : current.course;
    const result = apply(base, next, { used: used.current, nextNumber: floor.current });
    if (!result.ok) {
      if (lastProblem.current !== result.problem) announce(result.problem);
      lastProblem.current = result.problem;
      return result.problem;
    }
    lastProblem.current = null;
    raise(result.course);
    setHistory(record(merging ? current : seal(current), result.course, result.label, field));
    return null;
  }, [announce, setHistory]);

  const done = useCallback(() => { lastProblem.current = null; setHistory(seal(historyRef.current)); }, [setHistory]);

  const undoNow = useCallback(() => {
    const result = undo(seal(historyRef.current));
    if (!result) { announce(WORDS.editor.nothingToUndo); return; }
    setHistory(result.history);
    announce(WORDS.editor.undone(result.label));
  }, [announce, setHistory]);
  const redoNow = useCallback(() => {
    const result = redo(seal(historyRef.current));
    if (!result) { announce(WORDS.editor.nothingToRedo); return; }
    setHistory(result.history);
    announce(WORDS.editor.redone(result.label));
  }, [announce, setHistory]);

  // ---------------------------------------------------------------------------------------------------------------
  // Saving

  // The saver is made once for this editor. It reads the course as it is now, so a save sends the latest.
  const saverRef = useRef<Saver | null>(null);
  saverRef.current ??= createSaver({ store, course: () => historyRef.current.course, show: setSaveView, announce, keptAgain: host.words?.keptAgain, newerBody: host.words?.newer?.body });
  const saver = saverRef.current;

  // The course as the store has it is the one opened. Told once mounted, so a second render in development (which
  // makes the course afresh) is not taken for a change.
  useEffect(() => { saver.start(historyRef.current.course); }, [saver]);
  useEffect(() => { saver.changed(course); }, [course, saver]);

  // While the course is open the host may ask whether it has changes that are not kept (a page or window going away).
  useEffect(() => host.leaving({ unkept: saver.unkept, keep: async () => "kept" in await saver.saveFirst() }), [host, saver]);
  // Leaving the editor: one last try at keeping what is not kept, and no more tries after it.
  useEffect(() => () => { void saver.flush().finally(saver.stop); }, [saver]);

  // Changes from an earlier visit that were never kept, put aside then.
  useEffect(() => {
    let live = true;
    void store.aside.get().then(kept => {
      if (!live || kept === null) return;
      const opened = openCourse(kept);
      if (opened.ok && kept !== store.file) setSafety(opened.course);
      else void store.aside.clear().catch(() => { /* nothing to clear */ });
    }).catch(() => { /* nothing put aside */ });
    return () => { live = false; };
  }, [store]);

  const openNewer = async () => {
    const newer = await saver.openNewer();
    if (!newer) return;
    raise(newer);
    setHistory(record(seal(historyRef.current), newer, WORDS.editor.conflict.openedNewer));
    announce(WORDS.editor.conflict.openedNewer);
  };

  // ---------------------------------------------------------------------------------------------------------------
  // Files

  const fileInput = useRef<HTMLInputElement>(null);
  // What became of saving or opening a file: one line under the tools, until the course changes or a file is tried again.
  const [notice, setNotice] = useState("");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (notice) setNotice(""); }, [course]);
  const tell = (text: string) => { setNotice(text); announce(text); };
  const download = async () => {
    setNotice("");
    // A host that saves the course with its files saves it as it is kept, so what is not kept yet is kept first.
    const first = store.saveFile ? await saver.saveFirst() : null;
    if (first && !("kept" in first)) { tell(WORDS.editor.notDownloaded(first.problem)); return; }
    const saved = await (store.saveFile ? store.saveFile() : host.save(`${course.slug}.slides.json`, "application/json", () => fileText(course)));
    if (!saved.saved && saved.why === "failed") tell(WORDS.editor.notDownloaded(saved.problem));
    else if (saved.saved && store.saveFile) tell(WORDS.editor.downloaded);
  };
  // Where the host opens a course file itself it adds a new course, from the list of courses: nothing here replaces this one.
  const opensHere = !host.courses.openFile;
  const openFile = async (file: File | undefined) => {
    if (!file) return;
    setNotice("");
    let value: unknown;
    try { value = JSON.parse(await file.text()); } catch { tell(WORDS.list.unreadable); return; }
    const opened = openCourse(value);
    if (!opened.ok) { tell(`${WORDS.list.unreadable} ${opened.problems.slice(0, 3).join(" ")}`); return; }
    const problem = change({ do: "replace-course", course: { ...opened.course, id: course.id } });
    if (!problem) { openSlide(allSlides(opened.course)[0].id); announce(WORDS.editor.opened); }
  };

  // ---------------------------------------------------------------------------------------------------------------
  // Keys anywhere in the editor: Undo and Redo, except while typing in a text field (the field keeps its own).

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const typing = (target.tagName === "INPUT" && !["checkbox", "radio", "button", "file"].includes((target as HTMLInputElement).type)) || target.tagName === "TEXTAREA";
    if (typing || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === "z" && !event.shiftKey) { event.preventDefault(); undoNow(); }
    else if ((key === "z" && event.shiftKey) || key === "y") { event.preventDefault(); redoNow(); }
  };

  // Undo and Redo also work when focus has dropped to the page (after something was deleted), unless a dialog is open.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.target !== document.body) return;
      if (document.querySelector("dialog[open]")) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) { event.preventDefault(); undoNow(); }
      else if ((key === "z" && event.shiftKey) || key === "y") { event.preventDefault(); redoNow(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [undoNow, redoNow]);

  const focusLater = (selector: string) => window.setTimeout(() => document.querySelector<HTMLElement>(selector)?.focus(), 40);
  /** Goes to the first field of what is selected: its words, a picture's description, a button's label. */
  const toFields = () => { setTab("properties"); focusLater('#sb-panel-properties :is(input, select, textarea):not(:disabled, [tabindex="-1"])'); };

  const media = store.media;
  const learner = useMemo(() => learnerCourse(course, { src: item => media.address(item.src ?? ""), cues: () => undefined }), [course, media]);
  const learnerSlide = useMemo(() => learner.sections.flatMap(section => section.slides).find(entry => entry.id === slide.id)!, [learner, slide.id]);
  const mediaLookup = useCallback((id: string) => course.media.find(item => item.id === id) as { decorative?: true; alt?: string } | undefined, [course.media]);
  const order = useMemo(() => effectiveOrder(slide, mediaLookup), [slide, mediaLookup]);

  const api: EditorApi = {
    course, slide, selection, select: setSelection, editingPanel, setEditingPanel,
    hiddenWhileEditing, toggleHidden: id => setHidden(set => { const next = new Set(set); if (next.has(id)) next.delete(id); else next.add(id); return next; }),
    change, typed, done, announce, openSlide, host, media, numbers, setNumbers, narrationTarget, setNarrationTarget,
  };

  // ---------------------------------------------------------------------------------------------------------------
  // The check, the preview and publishing

  const { overflow, run: measure, measurer, measuring } = useOverflow(learner, host.frames.canvas);
  const checks = useMemo(() => runChecks(course, { overflow: overflow ?? [] }), [course, overflow]);

  /** Opens an item's slide, tab and field, and moves the focus to the field. */
  const goTo = (item: CheckItem) => {
    const target = item.target;
    if (target.slide) setSlideId(target.slide);
    setEditingPanel(target.panel ?? null);
    setSelection(target.object ? [target.object] : []);
    if (target.narration !== undefined) setNarrationTarget(target.narration);
    setTab(target.tab);
    const focus = (tries: number) => {
      const node = document.querySelector<HTMLElement>(`.sb-side [data-field="${CSS.escape(target.field)}"]`);
      if (!node) {
        if (tries < 20) window.setTimeout(() => focus(tries + 1), 50);
        else announce(WORDS.check.notFound);
        return;
      }
      const field = node.matches("input, select, textarea, button, a[href], [tabindex]") ? node : node.querySelector<HTMLElement>("input:checked, input, select, textarea, button");
      field?.scrollIntoView({ block: "center" });
      field?.focus();
      announce(WORDS.check.went(item.where));
    };
    window.setTimeout(() => focus(0), 30);
  };

  /** Keeps any changes before the preview opens. When they cannot be kept, says why and stays here. */
  const keepBeforePreview = async () => {
    if (!saver.unkept()) return true;
    announce(WORDS.preview.saving);
    const result = await saver.saveFirst();
    if ("kept" in result) return true;
    tell(result.problem);
    return false;
  };
  /** One more try at keeping any changes before the list. The host asks the person when that fails, where it can. */
  const beforeList = async () => {
    await saver.flush();
    return !saver.unkept() || !host.mayLeave || host.mayLeave();
  };

  const saveState = saveView.state;
  const nextUndo = history.past.at(-1)?.label, nextRedo = history.future[0]?.label;

  return <AnnounceContext.Provider value={announce}><div id="slide-builder" ref={rootRef} className="sb-root sb-editor" onKeyDown={onKeyDown}>
    <div className="sb-topbar">
      <p className="sb-back"><PlaceLink host={host} place={{ screen: "list" }} before={beforeList}>{WORDS.editor.backToList}</PlaceLink></p>
      <h1 className="sb-course-title"><span className="sr-only">{WORDS.editor.courseLabel}: </span>{course.title}</h1>
      <p className={`sb-save is-${saveState}`} data-save={saveState}>{saveWords(saveView)}</p>
      <div className="sb-tools" role="group" aria-label={host.words?.product ?? WORDS.product}>
        <button type="button" className="sb-button" onClick={undoNow} aria-disabled={!nextUndo || undefined} title={nextUndo}>{WORDS.editor.undo}</button>
        <button type="button" className="sb-button" onClick={redoNow} aria-disabled={!nextRedo || undefined} title={nextRedo}>{WORDS.editor.redo}</button>
        <PlaceLink host={host} place={{ screen: "preview", course: store.id, slide: slide.id }} before={keepBeforePreview} className="sb-button" data-preview-link="">{WORDS.preview.open}</PlaceLink>
        <button type="button" className="sb-button" aria-expanded={checkOpen} aria-controls={checkOpen ? "sb-check-panel" : undefined} data-check-open
          onClick={() => {
            if (!checkOpen) { measure(); window.setTimeout(() => document.querySelector<HTMLElement>("#sb-check-panel h2")?.focus(), 60); }
            setCheckOpen(!checkOpen);
          }}>{WORDS.check.open}</button>
        <button type="button" className="sb-button is-primary" aria-haspopup="dialog" data-publish-open onClick={() => { measure(); setPublishOpen(true); }}>{WORDS.publish.open}</button>
        <button type="button" className="sb-button" onClick={() => { void download(); }}>{WORDS.editor.download}</button>
        {opensHere ? <>
          <button type="button" className="sb-button" onClick={() => fileInput.current?.click()}>{WORDS.editor.openFile}</button>
          <input ref={fileInput} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-hidden="true"
            onChange={event => { void openFile(event.target.files?.[0]); event.target.value = ""; }} />
        </> : null}
      </div>
    </div>
    {notice ? <p className="sb-notice" data-editor-notice="">{notice}</p> : null}

    {checkOpen ? <CheckPanel items={checks} measuring={measuring} onGo={goTo} onAgain={measure}
      onClose={() => { setCheckOpen(false); window.setTimeout(() => document.querySelector<HTMLElement>("[data-check-open]")?.focus(), 30); }} /> : null}
    {measurer}

    <div className="sb-work">
      <section className="sb-map" aria-labelledby="sb-map-heading" data-focus-home='[data-slide-button][aria-current="true"]'>
        <CourseMap api={api} slideId={slide.id} learner={learner} painter={painter} />
      </section>

      <section className="sb-main" aria-labelledby="sb-slide-heading">
        <h2 id="sb-slide-heading" className="sb-slide-heading">{WORDS.editor.regions.canvas}: {slide.title}</h2>
        <Canvas page={host.frames.canvas} learner={learner} learnerSlide={learnerSlide} slide={slide} media={media} editingPanel={editingPanel} selection={selection}
          hiddenWhileEditing={hiddenWhileEditing} numbers={numbers || tab === "reading" ? order : null}
          select={setSelection} change={change} announce={announce} onPlayer={onPlayer}
          onEscape={() => {
            setTab("objects");
            focusLater(selection.length ? `[data-object-button="${selection[0]}"]` : "#sb-tab-objects");
          }}
          onEnter={toFields} onPicture={toFields} />
      </section>

      <section className="sb-side" aria-label={WORDS.editor.regions.side}>
        <SidePanel api={api} tab={tab} setTab={setTab} order={order} />
      </section>
    </div>

    <div className="sr-only" aria-live="polite" aria-atomic="true" data-live>{live}</div>

    <PublishDialog open={publishOpen} onClose={() => setPublishOpen(false)} publishing={store.publishing} items={checks} measuring={measuring}
      bytes={packageBytes(course)} saveFirst={saver.saveFirst} onGo={goTo} announce={announce} />

    <Dialog open={saveState === "conflict"} title={(host.words?.newer ?? WORDS.editor.conflict).title} onClose={() => { /* a choice is needed */ }} describedBy="sb-conflict-body">
      <p id="sb-conflict-body">{(host.words?.newer ?? WORDS.editor.conflict).body}</p>
      <div className="sb-row">
        <button type="button" className="sb-button is-primary" onClick={() => { void openNewer(); }}>{WORDS.editor.conflict.newer}</button>
        <button type="button" className="sb-button" onClick={() => { void saver.keepThis(); }}>{WORDS.editor.conflict.keep}</button>
      </div>
    </Dialog>

    <Dialog open={safety !== null} title={WORDS.editor.safety.title} onClose={() => setSafety(null)} describedBy="sb-safety-body">
      <p id="sb-safety-body">{host.words?.asideBody ?? WORDS.editor.safety.body}</p>
      <div className="sb-row">
        <button type="button" className="sb-button is-primary" onClick={() => {
          if (safety) { raise(safety); setHistory(record(seal(historyRef.current), safety, WORDS.editor.safety.use)); }
          setSafety(null);
        }}>{WORDS.editor.safety.use}</button>
        <button type="button" className="sb-button" onClick={() => { void store.aside.clear().catch(() => { /* nothing to clear */ }); setSafety(null); }}>{WORDS.editor.safety.leave}</button>
      </div>
    </Dialog>
  </div></AnnounceContext.Provider>;
}
