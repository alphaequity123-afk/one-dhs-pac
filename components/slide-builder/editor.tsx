"use client";

/**
 * The Slide builder's editor: the course map, the slide canvas and the slide details, around one working copy of the
 * course. Every change goes through lib/slides/draft.ts, so the course is always valid, and into Undo and Redo.
 *
 * The draft is saved to the server a moment after each change, naming the revision it started from. When another
 * window saved first, the owner chooses: open the newer copy, or keep this one. Until a change is saved, this browser
 * keeps a safety copy, offered back on the next visit.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { allSlides, apply, fileText, findSlide, locate, openCourse, record, redo, seal, startHistory, toFile, undo, type Change, type History } from "@/lib/slides/draft";
import { packageBytes, runChecks, type CheckItem } from "@/lib/slides/checks";
import { learnerCourse } from "@/lib/slides/learner";
import { effectiveOrder } from "@/lib/slides/reading-order";
import type { SlideCourse } from "@/lib/slides/schema";
import { Canvas } from "./canvas";
import { CheckPanel, useOverflow } from "./check";
import type { EditorApi, TabId } from "./context";
import { CourseMap } from "./course-map";
import { Dialog, type Tried } from "./fields";
import { PublishDialog } from "./publish";
import { SidePanel } from "./side";

type SaveState = "saved" | "waiting" | "saving" | "error" | "conflict";

const safetyKey = (id: string) => `slide-builder-safety:${id}`;
const mediaAddress = (src: string) => (src.startsWith("bucket:") ? `/manage/slide-builder/api/media/${src.slice("bucket:".length)}` : src);

export function SlideEditor({ courseId, initialFile, initialRevision, uploads }: { courseId: string; initialFile: string; initialRevision: number; uploads: boolean }) {
  const initial = useMemo(() => {
    const opened = openCourse(initialFile);
    if (!opened.ok) throw new Error(opened.problems.join("\n"));
    return opened.course;
  }, [initialFile]);

  const [history, setHistoryState] = useState<History>(() => startHistory(initial));
  const historyRef = useRef(history);
  const setHistory = useCallback((next: History) => { historyRef.current = next; setHistoryState(next); }, []);
  const course = history.course;

  const [slideId, setSlideId] = useState(() => allSlides(initial)[0].id);
  const [selection, setSelection] = useState<string[]>([]);
  const [editingPanel, setEditingPanel] = useState<string | null>(null);
  const [hiddenWhileEditing, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [tab, setTab] = useState<TabId>("properties");
  const [narrationTarget, setNarrationTarget] = useState("");
  const [checkOpen, setCheckOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [numbers, setNumbers] = useState(false);
  const [live, setLive] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [conflict, setConflict] = useState<number | null>(null);
  const [safety, setSafety] = useState<SlideCourse | null>(null);
  const used = useRef(new Set<string>());
  const lastProblem = useRef<string | null>(null);

  // What is announced: set to empty first, so the same words said twice are read twice.
  const announce = useCallback((text: string) => {
    setLive("");
    window.setTimeout(() => setLive(text), 30);
  }, []);

  const found = findSlide(course, slideId) ?? findSlide(course, allSlides(course)[0].id)!;
  const slide = found.slide;

  // Keep the open slide, the selection and the panel shown for editing pointing at things that still exist.
  useEffect(() => {
    if (!findSlide(course, slideId)) setSlideId(allSlides(course)[Math.min(found.l, allSlides(course).length - 1)]?.id ?? allSlides(course)[0].id);
    setSelection(ids => { const kept = ids.filter(id => locate(slide, id)); return kept.length === ids.length ? ids : kept; });
    if (editingPanel && !slide.panels.some(panel => panel.id === editingPanel)) setEditingPanel(null);
  }, [course, slideId, slide, editingPanel, found.l]);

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
    const result = apply(current.course, next, { used: used.current });
    if (!result.ok) { announce(result.problem); return result.problem; }
    setHistory(record(seal(current), result.course, result.label));
    announce(result.label);
    afterChange(next, result.created, result.select);
    return null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announce, setHistory]);

  const typed = useCallback((next: Change, field: string): Tried => {
    const current = historyRef.current;
    const result = apply(current.course, next, { used: used.current });
    if (!result.ok) {
      if (lastProblem.current !== result.problem) announce(result.problem);
      lastProblem.current = result.problem;
      return result.problem;
    }
    lastProblem.current = null;
    setHistory(record(current.merge === field ? current : seal(current), result.course, result.label, field));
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

  const revision = useRef(initialRevision);
  // The course as the server has it. Set from the history once mounted, so a second render in development (which
  // makes the course afresh) is not taken for a change.
  const saved = useRef<SlideCourse | null>(null);
  useEffect(() => { saved.current ??= historyRef.current.course; }, []);
  const saving = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const holding = useRef(false);

  const save = useCallback(async (overRevision?: number) => {
    if (saving.current || (holding.current && overRevision === undefined)) return;
    const sending = historyRef.current.course;
    if (sending === saved.current && overRevision === undefined) { setSaveState("saved"); return; }
    saving.current = true;
    setSaveState("saving");
    let again = false;
    try {
      const response = await fetch(`/manage/slide-builder/api/courses/${encodeURIComponent(courseId)}`, {
        method: "PUT", headers: { "content-type": "application/json" },
        body: JSON.stringify({ file: toFile(sending), revision: overRevision ?? revision.current }),
      });
      if (response.status === 409) {
        const body = await response.json() as { revision: number };
        holding.current = true;
        setConflict(body.revision);
        setSaveState("conflict");
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      const body = await response.json() as { revision: number };
      revision.current = body.revision;
      saved.current = sending;
      if (historyRef.current.course === sending) {
        window.localStorage.removeItem(safetyKey(courseId));
        setSaveState("saved");
      } else again = true;
    } catch {
      setSaveState("error");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => { void save(); }, 5000);
    } finally {
      saving.current = false;
    }
    if (again) void save();
  }, [courseId]);

  useEffect(() => {
    if (course === saved.current) return;
    try { window.localStorage.setItem(safetyKey(courseId), JSON.stringify({ revision: revision.current, file: fileText(course) })); } catch { /* storage full or off */ }
    if (holding.current) return;
    setSaveState("waiting");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void save(); }, 700);
  }, [course, courseId, save]);

  useEffect(() => {
    const leaving = (event: BeforeUnloadEvent) => { if (historyRef.current.course !== saved.current) event.preventDefault(); };
    window.addEventListener("beforeunload", leaving);
    return () => window.removeEventListener("beforeunload", leaving);
  }, []);

  // A safety copy from an earlier visit that never reached the server.
  useEffect(() => {
    try {
      const kept = JSON.parse(window.localStorage.getItem(safetyKey(courseId)) ?? "null") as { revision: number; file: string } | null;
      if (!kept) return;
      const opened = openCourse(kept.file);
      if (kept.revision === initialRevision && opened.ok && kept.file !== initialFile) setSafety(opened.course);
      else window.localStorage.removeItem(safetyKey(courseId));
    } catch { /* nothing kept */ }
  }, [courseId, initialFile, initialRevision]);

  const openNewer = async () => {
    try {
      const response = await fetch(`/manage/slide-builder/api/courses/${encodeURIComponent(courseId)}`, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(String(response.status));
      const body = await response.json() as { file: string; revision: number };
      const opened = openCourse(body.file);
      if (!opened.ok) throw new Error(opened.problems.join(" "));
      revision.current = body.revision;
      saved.current = opened.course;
      setHistory(record(seal(historyRef.current), opened.course, WORDS.editor.conflict.openedNewer));
      holding.current = false;
      setConflict(null);
      setSaveState("saved");
      window.localStorage.removeItem(safetyKey(courseId));
      announce(WORDS.editor.conflict.openedNewer);
    } catch {
      announce(WORDS.list.failed);
    }
  };
  const keepThis = async () => {
    const over = conflict;
    holding.current = false;
    setConflict(null);
    if (over !== null) await save(over);
    announce(WORDS.editor.conflict.kept);
  };

  // ---------------------------------------------------------------------------------------------------------------
  // Files

  const fileInput = useRef<HTMLInputElement>(null);
  const download = () => {
    const blob = new Blob([fileText(course)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${course.slug}.slides.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const openFile = async (file: File | undefined) => {
    if (!file) return;
    let value: unknown;
    try { value = JSON.parse(await file.text()); } catch { announce(WORDS.list.unreadable); return; }
    const opened = openCourse(value);
    if (!opened.ok) { announce(`${WORDS.list.unreadable} ${opened.problems.slice(0, 3).join(" ")}`); return; }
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

  const focusLater = (selector: string) => window.setTimeout(() => document.querySelector<HTMLElement>(selector)?.focus(), 40);

  const learner = useMemo(() => learnerCourse(course, { src: item => mediaAddress(item.src ?? ""), cues: () => undefined }), [course]);
  const learnerSlide = useMemo(() => learner.sections.flatMap(section => section.slides).find(entry => entry.id === slide.id)!, [learner, slide.id]);
  const mediaLookup = useCallback((id: string) => course.media.find(item => item.id === id) as { decorative?: true; alt?: string } | undefined, [course.media]);
  const order = useMemo(() => effectiveOrder(slide, mediaLookup), [slide, mediaLookup]);

  const api: EditorApi = {
    course, slide, selection, select: setSelection, editingPanel, setEditingPanel,
    hiddenWhileEditing, toggleHidden: id => setHidden(set => { const next = new Set(set); if (next.has(id)) next.delete(id); else next.add(id); return next; }),
    change, typed, done, announce, openSlide, uploads, mediaAddress, numbers, setNumbers, narrationTarget, setNarrationTarget,
  };

  // ---------------------------------------------------------------------------------------------------------------
  // The check, the preview and publishing

  const { overflow, run: measure, measurer, measuring } = useOverflow(learner);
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

  /** Saves any changes now. Answers the revision the server has, or null when the course could not be saved. */
  const saveFirst = useCallback(async (): Promise<number | null> => {
    for (let tries = 0; tries < 50; tries++) {
      if (holding.current) return null;
      if (historyRef.current.course === saved.current && !saving.current) return revision.current;
      window.clearTimeout(timer.current);
      if (!saving.current) await save();
      await new Promise(resolve => window.setTimeout(resolve, 100));
    }
    return null;
  }, [save]);

  const previewAddress = `/manage/slide-builder/${encodeURIComponent(courseId)}/preview?slide=${encodeURIComponent(slide.id)}`;
  const openPreview = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (historyRef.current.course === saved.current) return;
    event.preventDefault();
    announce(WORDS.preview.saving);
    if (await saveFirst() !== null) window.location.assign(previewAddress);
  };

  const saveWords = saveState === "saved" ? WORDS.editor.saved : saveState === "saving" ? WORDS.editor.saving : saveState === "error" ? WORDS.editor.notSaved : WORDS.editor.unsaved;
  const nextUndo = history.past.at(-1)?.label, nextRedo = history.future[0]?.label;

  return <div id="slide-builder" className="sb-root sb-editor" onKeyDown={onKeyDown}>
    <div className="sb-topbar">
      <p className="sb-back"><Link href="/manage/slide-builder">{WORDS.editor.backToList}</Link></p>
      <h1 className="sb-course-title"><span className="sr-only">{WORDS.editor.courseLabel}: </span>{course.title}</h1>
      <p className={`sb-save is-${saveState}`} data-save={saveState}>{saveWords}</p>
      <div className="sb-tools" role="group" aria-label={WORDS.product}>
        <button type="button" className="sb-button" onClick={undoNow} aria-disabled={!nextUndo || undefined} title={nextUndo}>{WORDS.editor.undo}</button>
        <button type="button" className="sb-button" onClick={redoNow} aria-disabled={!nextRedo || undefined} title={nextRedo}>{WORDS.editor.redo}</button>
        <a className="sb-button" href={previewAddress} onClick={event => { void openPreview(event); }} data-preview-link>{WORDS.preview.open}</a>
        <button type="button" className="sb-button" aria-expanded={checkOpen} aria-controls={checkOpen ? "sb-check-panel" : undefined} data-check-open
          onClick={() => {
            if (!checkOpen) { measure(); window.setTimeout(() => document.querySelector<HTMLElement>("#sb-check-panel h2")?.focus(), 60); }
            setCheckOpen(!checkOpen);
          }}>{WORDS.check.open}</button>
        <button type="button" className="sb-button is-primary" aria-haspopup="dialog" data-publish-open onClick={() => { measure(); setPublishOpen(true); }}>{WORDS.publish.open}</button>
        <button type="button" className="sb-button" onClick={download}>{WORDS.editor.download}</button>
        <button type="button" className="sb-button" onClick={() => fileInput.current?.click()}>{WORDS.editor.openFile}</button>
        <input ref={fileInput} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={event => { void openFile(event.target.files?.[0]); event.target.value = ""; }} />
      </div>
    </div>

    {checkOpen ? <CheckPanel items={checks} measuring={measuring} onGo={goTo} onAgain={measure}
      onClose={() => { setCheckOpen(false); window.setTimeout(() => document.querySelector<HTMLElement>("[data-check-open]")?.focus(), 30); }} /> : null}
    {measurer}

    <div className="sb-work">
      <section className="sb-map" aria-labelledby="sb-map-heading">
        <CourseMap api={api} slideId={slide.id} />
      </section>

      <section className="sb-main" aria-labelledby="sb-slide-heading">
        <h2 id="sb-slide-heading" className="sb-slide-heading">{WORDS.editor.regions.canvas}: {slide.title}</h2>
        <Canvas learner={learner} learnerSlide={learnerSlide} slide={slide} editingPanel={editingPanel} selection={selection}
          hiddenWhileEditing={hiddenWhileEditing} numbers={numbers || tab === "reading" ? order : null}
          select={setSelection} change={change} announce={announce}
          onEscape={() => {
            setTab("objects");
            focusLater(selection.length ? `[data-object-button="${selection[0]}"]` : "#sb-tab-objects");
          }}
          onEnter={() => {
            setTab("properties");
            focusLater("#sb-panel-properties :is(input:not([type=hidden]), select, textarea, button)");
          }} />
      </section>

      <section className="sb-side" aria-label={WORDS.editor.regions.side}>
        <SidePanel api={api} tab={tab} setTab={setTab} order={order} />
      </section>
    </div>

    <div className="sr-only" aria-live="polite" aria-atomic="true" data-live>{live}</div>

    <PublishDialog open={publishOpen} onClose={() => setPublishOpen(false)} courseId={courseId} items={checks} measuring={measuring}
      bytes={packageBytes(course)} saveFirst={saveFirst} onGo={goTo} announce={announce} />

    <Dialog open={conflict !== null} title={WORDS.editor.conflict.title} onClose={() => { /* a choice is needed */ }} describedBy="sb-conflict-body">
      <p id="sb-conflict-body">{WORDS.editor.conflict.body}</p>
      <div className="sb-row">
        <button type="button" className="sb-button is-primary" onClick={() => { void openNewer(); }}>{WORDS.editor.conflict.newer}</button>
        <button type="button" className="sb-button" onClick={() => { void keepThis(); }}>{WORDS.editor.conflict.keep}</button>
      </div>
    </Dialog>

    <Dialog open={safety !== null} title={WORDS.editor.safety.title} onClose={() => setSafety(null)} describedBy="sb-safety-body">
      <p id="sb-safety-body">{WORDS.editor.safety.body}</p>
      <div className="sb-row">
        <button type="button" className="sb-button is-primary" onClick={() => {
          if (safety) setHistory(record(seal(historyRef.current), safety, WORDS.editor.safety.use));
          setSafety(null);
        }}>{WORDS.editor.safety.use}</button>
        <button type="button" className="sb-button" onClick={() => { window.localStorage.removeItem(safetyKey(courseId)); setSafety(null); }}>{WORDS.editor.safety.leave}</button>
      </div>
    </Dialog>
  </div>;
}
