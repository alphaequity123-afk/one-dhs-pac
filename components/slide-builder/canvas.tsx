"use client";

/**
 * The slide canvas. The slide is drawn by the learner player's own drawSlide() in a frame of its own, inert, so the
 * owner sees exactly what learners will see. Over it sits one focusable layer that takes the mouse and the keyboard:
 * selection outlines, eight resize handles, snapping guides and, when asked, reading-order numbers. Over that, where
 * the slide's design keeps a place for a picture and the slide has none there yet, stands the button that chooses one.
 *
 * Mouse: click selects, a double click goes to the object's first field, Shift+click adds to the selection, drag moves (snapping to the 8-unit grid and to guides; Alt
 * turns snapping off), a handle resizes (Shift keeps a picture's shape). Keyboard: arrows move by 1 (Shift by 10),
 * Alt+arrows resize, Delete removes, Ctrl+D duplicates, Esc returns to the Objects list, Enter opens the first field.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { openPicturePlace } from "@/lib/slides/designs";
import { areaOf, locate, type Box, type Change } from "@/lib/slides/draft";
import { HANDLES, resizeFrom, snapMove, type Guide, type Handle } from "@/lib/slides/layout";
import type { LearnerCourse, LearnerSlide } from "@/lib/slides/learner";
import { MIN_BUTTON_UNITS, STAGE } from "@/lib/slides/look";
import type { Panel, Slide, SlideObject } from "@/lib/slides/schema";
import { ChoosePicture } from "./choose-picture";
import type { EditorApi } from "./context";
import type { Tried } from "./fields";
import type { PlayerWindow } from "./thumbnail";

type Drag =
  | { mode: "move"; pointer: number; startX: number; startY: number; lead: string; starts: Record<string, Box>; moved: boolean; boxes?: Record<string, Box> }
  | { mode: "resize"; pointer: number; startX: number; startY: number; id: string; handle: Handle; start: Box; moved: boolean; boxes?: Record<string, Box> };

export type CanvasProps = {
  /** The host's canvas page: the learner player, drawn in a frame under the canvas. */
  page: string;
  learner: LearnerCourse;
  learnerSlide: LearnerSlide;
  slide: Slide;
  /** The open course's files, to add a picture to. */
  media: EditorApi["media"];
  editingPanel: string | null;
  selection: string[];
  hiddenWhileEditing: ReadonlySet<string>;
  numbers: string[] | null;
  select: (ids: string[]) => void;
  change: (change: Change) => Tried;
  announce: (text: string) => void;
  onEscape: () => void;
  onEnter: () => void;
  /** A picture was chosen for the place the design keeps for one, and is selected. */
  onPicture: () => void;
  /** Given the canvas page once it has loaded, so the course map can draw its slides with the same player. */
  onPlayer: (page: PlayerWindow) => void;
};

/** Every object on the slide with the panel it is in, top-most first: the panel shown for editing, then the slide. */
function hitOrder(slide: Slide, editingPanel: string | null): { object: SlideObject; panel: Panel | null }[] {
  const panel = slide.panels.find(entry => entry.id === editingPanel) ?? null;
  const fromPanel = panel ? [...panel.objects].reverse().map(object => ({ object, panel })) : [];
  return [...fromPanel, ...[...slide.objects].reverse().map(object => ({ object, panel: null }))];
}

const inside = (box: Box, x: number, y: number) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;

export function Canvas(props: CanvasProps) {
  const { page, learner, learnerSlide, slide, media, editingPanel, selection, hiddenWhileEditing, numbers, select, change, announce, onEscape, onEnter, onPicture, onPlayer } = props;
  const frame = useRef<HTMLIFrameElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const helpId = useId();
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState<Record<string, Box> | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [redraw, setRedraw] = useState(0);
  const drag = useRef<Drag | null>(null);

  const draw = useCallback(() => {
    const win = frame.current?.contentWindow as PlayerWindow | null;
    const container = win?.document.getElementById("frame");
    if (!win?.SlidePlayer || !container) return;
    win.SlidePlayer.drawSlide(container, learnerSlide, { course: learner, inert: true, view: "slide", site: "" });
    for (const node of container.querySelectorAll<HTMLElement>("[data-object][hidden]")) {
      node.hidden = false;
      node.style.opacity = "0.55";
    }
    for (const node of container.querySelectorAll<HTMLElement>("[data-panel]")) {
      if (node.dataset.panel !== editingPanel) continue;
      node.hidden = false;
      if (node.tagName === "DIALOG") node.setAttribute("open", "");
    }
    for (const id of hiddenWhileEditing) {
      const node = container.querySelector<HTMLElement>(`[data-object="${id}"]`);
      if (node) node.style.visibility = "hidden";
    }
  }, [learner, learnerSlide, editingPanel, hiddenWhileEditing]);

  // The frame can finish loading before this page's scripts start, when its load event has already passed.
  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const loaded = () => {
      const page = node.contentWindow as PlayerWindow | null;
      if (page?.SlidePlayer) { setReady(true); onPlayer(page); }
    };
    loaded();
    node.addEventListener("load", loaded);
    return () => node.removeEventListener("load", loaded);
  }, [onPlayer]);

  useEffect(() => { if (ready) draw(); }, [ready, draw, redraw]);

  const unit = () => (layer.current?.getBoundingClientRect().width ?? STAGE.width) / STAGE.width;
  const toUnits = (event: { clientX: number; clientY: number }) => {
    const rect = layer.current!.getBoundingClientRect();
    const scale = rect.width / STAGE.width;
    return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale };
  };

  /** Moves drawn objects while dragging, before the change is made. */
  const showBoxes = (boxes: Record<string, Box>) => {
    const container = frame.current?.contentWindow?.document.getElementById("frame");
    for (const [id, box] of Object.entries(boxes)) {
      const node = container?.querySelector<HTMLElement>(`[data-object="${id}"]`);
      const found = locate(slide, id);
      if (!node || !found) continue;
      const origin = found.panel ? found.panel.area : { x: 0, y: 0 };
      node.style.setProperty("--x", String(box.x - origin.x));
      node.style.setProperty("--y", String(box.y - origin.y));
      node.style.setProperty("--w", String(box.w));
      node.style.setProperty("--h", String(box.h));
    }
  };

  const objectsBeside = (ids: string[], panel: Panel | null) =>
    (panel ? panel.objects : slide.objects).filter(object => !ids.includes(object.id) && !hiddenWhileEditing.has(object.id)).map(object => object.box);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    layer.current?.focus();
    const point = toUnits(event);
    const handle = (event.target as HTMLElement).dataset.handle as Handle | undefined;
    if (handle && selection.length === 1) {
      const found = locate(slide, selection[0]);
      if (!found || found.object.locked) { if (found) announce(WORDS.refused.locked(found.object)); return; }
      drag.current = { mode: "resize", pointer: event.pointerId, startX: point.x, startY: point.y, id: found.object.id, handle, start: found.object.box, moved: false };
      layer.current?.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    const hit = hitOrder(slide, editingPanel).find(entry => !hiddenWhileEditing.has(entry.object.id) && inside(entry.object.box, point.x, point.y));
    if (!hit) {
      if (!event.shiftKey) select([]);
      return;
    }
    let chosen: string[];
    if (event.shiftKey) chosen = selection.includes(hit.object.id) ? selection.filter(id => id !== hit.object.id) : [...selection, hit.object.id];
    else chosen = selection.includes(hit.object.id) ? selection : [hit.object.id];
    select(chosen);
    if (!chosen.includes(hit.object.id)) return;
    const starts: Record<string, Box> = {};
    for (const id of chosen) {
      const found = locate(slide, id);
      if (found && !found.object.locked) starts[id] = found.object.box;
    }
    if (!starts[hit.object.id]) return;
    drag.current = { mode: "move", pointer: event.pointerId, startX: point.x, startY: point.y, lead: hit.object.id, starts, moved: false };
    layer.current?.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    const point = toUnits(event);
    const dx = point.x - current.startX, dy = point.y - current.startY;
    if (!current.moved && Math.hypot(dx, dy) * unit() < 3) return;
    current.moved = true;
    if (current.mode === "move") {
      const lead = locate(slide, current.lead)!;
      const area = areaOf(lead.panel);
      const snapped = snapMove(current.starts[current.lead], dx, dy, objectsBeside(Object.keys(current.starts), lead.panel), area, event.altKey);
      const shiftX = snapped.box.x - current.starts[current.lead].x, shiftY = snapped.box.y - current.starts[current.lead].y;
      const boxes: Record<string, Box> = {};
      for (const [id, start] of Object.entries(current.starts)) {
        const own = areaOf(locate(slide, id)?.panel ?? null);
        boxes[id] = {
          ...start,
          x: Math.min(Math.max(start.x + shiftX, own.x), own.x + own.w - start.w),
          y: Math.min(Math.max(start.y + shiftY, own.y), own.y + own.h - start.h),
        };
      }
      current.boxes = boxes;
      setPreview(boxes);
      setGuides(snapped.guides);
      showBoxes(boxes);
    } else {
      const found = locate(slide, current.id)!;
      const box = resizeFrom(current.start, current.handle, dx, dy, areaOf(found.panel), {
        free: event.altKey,
        keepShape: event.shiftKey && found.object.kind === "picture",
        leastHeight: found.object.kind === "button" ? MIN_BUTTON_UNITS : undefined,
      });
      current.boxes = { [current.id]: box };
      setPreview(current.boxes);
      setGuides([]);
      showBoxes({ [current.id]: box });
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    drag.current = null;
    layer.current?.releasePointerCapture(event.pointerId);
    const boxes = current.boxes;
    setPreview(null);
    setGuides([]);
    if (!current.moved || !boxes) return;
    if (change({ do: "place", slide: slide.id, boxes })) setRedraw(n => n + 1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const step = arrows[event.key];
    const command = event.ctrlKey || event.metaKey;
    if (step) {
      event.preventDefault();
      if (!selection.length) { announce(WORDS.canvas.nothingSelected); return; }
      const by = event.shiftKey ? 10 : 1;
      if (event.altKey) change({ do: "resize-by", slide: slide.id, objects: selection, dw: step[0] * by, dh: step[1] * by });
      else change({ do: "nudge", slide: slide.id, objects: selection, dx: step[0] * by, dy: step[1] * by });
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      if (!selection.length) { announce(WORDS.canvas.nothingSelected); return; }
      change({ do: "delete-objects", slide: slide.id, objects: selection });
      return;
    }
    if (command && event.key.toLowerCase() === "d") {
      event.preventDefault();
      if (!selection.length) { announce(WORDS.canvas.nothingSelected); return; }
      change({ do: "duplicate-objects", slide: slide.id, objects: selection });
      return;
    }
    if (event.key === "Escape") { event.preventDefault(); onEscape(); return; }
    if (event.key === "Enter") { event.preventDefault(); onEnter(); }
  };

  const boxOf = (id: string): Box | undefined => preview?.[id] ?? locate(slide, id)?.object.box;
  const panel = slide.panels.find(entry => entry.id === editingPanel);
  const selectedNames = useMemo(() => selection.map(id => locate(slide, id)?.object.name).filter(Boolean).join(", "), [selection, slide]);
  const percent = (value: number, of: number) => `${(value / of) * 100}%`;
  const place = (box: Box) => ({ left: percent(box.x, STAGE.width), top: percent(box.y, STAGE.height), width: percent(box.w, STAGE.width), height: percent(box.h, STAGE.height) });
  // The place the design keeps for a picture, until one is there. Where something else has been put over the middle of
  // it the author has another use for the room, and while a panel is shown for editing the slide under it waits.
  const open = panel ? undefined : openPicturePlace(slide)?.box;
  const pictureBox = open && !slide.objects.some(object => inside(boxOf(object.id)!, open.x + open.w / 2, open.y + open.h / 2)) ? open : undefined;

  return <div className="sb-canvas">
    <div className="sb-canvas-stage">
      <iframe ref={frame} src={page} title={WORDS.canvas.picture} aria-hidden="true" tabIndex={-1} />
      <div ref={layer} className="sb-canvas-layer" role="application" tabIndex={0} aria-label={`${WORDS.canvas.label}: ${slide.title}`}
        aria-describedby={`${helpId} ${helpId}-keys`} aria-roledescription={WORDS.canvas.label}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}
        onDoubleClick={() => { if (selection.length === 1) onEnter(); }}>
        {panel ? <div className="sb-panel-area" style={place(panel.area)} aria-hidden="true" /> : null}
        {selection.map(id => {
          const box = boxOf(id);
          const found = locate(slide, id);
          if (!box || !found) return null;
          return <div key={id} className={`sb-selected${found.object.locked ? " is-locked" : ""}`} style={place(box)} aria-hidden="true">
            {selection.length === 1 && !found.object.locked ? HANDLES.map(handle => <span key={handle} className={`sb-handle sb-handle-${handle}`} data-handle={handle} title={WORDS.canvas.handle(WORDS.canvas.handles[handle])} />) : null}
          </div>;
        })}
        {guides.map(guide => <div key={`${guide.axis}${guide.at}`} className={`sb-guide sb-guide-${guide.axis}`} aria-hidden="true"
          style={guide.axis === "x" ? { left: percent(guide.at, STAGE.width) } : { top: percent(guide.at, STAGE.height) }} />)}
        {numbers ? numbers.map((id, index) => {
          const box = boxOf(id);
          return box ? <span key={id} className="sb-number-badge" aria-hidden="true" style={{ left: `max(34px, ${percent(box.x, STAGE.width)})`, top: percent(box.y, STAGE.height) }}>{index + 1}</span> : null;
        }) : null}
      </div>
      {pictureBox ? <div className="sb-picture-place" style={place(pictureBox)} data-picture-place="">
        {media.adding ? <ChoosePicture key={slide.id} api={{ slide, media, change, announce }} label={WORDS.properties.choosePicture} onPut={onPicture} /> : <p>{WORDS.canvas.pictureHere}</p>}
      </div> : null}
    </div>
    <p className="sb-help" id={helpId}>{selection.length ? `${WORDS.editor.selection.count(selection.length)}: ${selectedNames}.` : `${WORDS.editor.selection.none}.`}</p>
    {panel ? <p className="sb-help">{WORDS.canvas.editingPanel(panel.name)}</p> : null}
    <details className="sb-keys">
      <summary>{WORDS.canvas.keys}</summary>
      <p id={`${helpId}-keys`}>{WORDS.canvas.help}</p>
    </details>
  </div>;
}
