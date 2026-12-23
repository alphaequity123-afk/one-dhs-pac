"use client";

/**
 * The Slide builder's form pieces: fields that change the course as the owner types or when they leave a number
 * field, a confirm-style dialog, and a menu button. Each field has a visible label, shows why a change was not made
 * next to it, and keeps its own text while the owner types, so a refused value never jumps back mid-word.
 */
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { isStarterText } from "@/lib/slides/starters";
import { findPlace, placeOf, type Place } from "./focus";

/** A change the editor tried: null when it was made, or the reason it was not. */
export type Tried = string | null;

/** The editor's way to say something to screen readers, for fields that find a problem before any change is tried. */
export const AnnounceContext = createContext<(text: string) => void>(() => {});

export function Problem({ id, text }: { id: string; text: string | null }) {
  return text ? <p className="sb-problem" id={id}>{text}</p> : null;
}

const Of = ({ name }: { name?: string }) => name ? <span className="sr-only">: {name}</span> : null;

/**
 * A whole-number field that changes the course when the owner presses Enter or leaves it. A refused value shows its
 * reason and the field goes back to the number the course has.
 */
export function NumberField({ label, value, onCommit, disabled, help, min, max, decimal, field }: {
  label: string; value: number; onCommit: (value: number) => Tried; disabled?: boolean; help?: string; min?: number; max?: number;
  /** The field's name for the checks' links (lib/slides/checks.ts). */
  field?: string;
  /** Takes numbers with a decimal point, such as 2.5 seconds. */
  decimal?: boolean;
}) {
  const id = useId();
  const announce = useContext(AnnounceContext);
  // What is being typed, until it is the course's number. Otherwise the field shows the number the course has.
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const commit = () => {
    const trimmed = (draft ?? String(value)).trim();
    setDraft(null);
    if (trimmed === String(value)) { setProblem(null); return; }
    const number = Number(trimmed);
    if (decimal ? !/^-?\d+(?:\.\d+)?$/.test(trimmed) || !Number.isFinite(number) : !/^-?\d+$/.test(trimmed) || !Number.isSafeInteger(number)) {
      const reason = decimal ? WORDS.refused.number : `${WORDS.refused.whole} ${WORDS.refused.nothing}`;
      setProblem(reason);
      announce(`${label}: ${reason}`);
      return;
    }
    setProblem(onCommit(number));
  };
  const describedBy = [problem ? `${id}-problem` : "", help ? `${id}-help` : ""].filter(Boolean).join(" ") || undefined;
  return <div className="sb-field sb-number">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="text" inputMode={decimal ? "decimal" : "numeric"} value={draft ?? String(value)} disabled={disabled} aria-invalid={problem ? true : undefined} aria-describedby={describedBy}
      data-min={min} data-max={max} data-field={field}
      onChange={event => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); commit(); } }} />
    {help ? <p className="sb-help" id={`${id}-help`}>{help}</p> : null}
    <Problem id={`${id}-problem`} text={problem} />
  </div>;
}

/**
 * A text field that changes the course as the owner types; all the typing in one visit to the field is one step of
 * Undo. Words that cannot be kept (an empty title, say) stay in the field with the reason beside it.
 *
 * A field that still holds what the builder wrote in it has all of it picked out when it is entered, by the keyboard or
 * by a click, so what is typed, pasted or dictated takes its place.
 */
export function TextField({ label, of, value, onType, onDone, multiline, grows, help, rows, disabled, required, field, area, tools, onKeyDown }: {
  label: string;
  /** What the field belongs to, where a list has the same field for each of its items: said by screen readers after the label. */
  of?: string;
  value: string; onType: (text: string) => Tried; onDone: () => void; multiline?: boolean; help?: string; rows?: number; disabled?: boolean; required?: boolean;
  /** Makes the box as high as the words in it. */
  grows?: boolean;
  field?: string;
  /** For a box with buttons of its own (words-field.tsx): the box, the buttons beside its label, which are part of the field, and the keys it knows. */
  area?: RefObject<HTMLTextAreaElement | null>; tools?: ReactNode; onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const id = useId();
  // What the owner has typed in this visit to the field. Between visits the field shows the words the course has.
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const change = (next: string) => {
    setDraft(next);
    setProblem(onType(next));
  };
  const leave = () => {
    onDone();
    setDraft(null);
    setProblem(null);
  };
  type Box = HTMLInputElement | HTMLTextAreaElement;
  const pick = (box: Box) => { if (isStarterText(box.value)) box.select(); };
  // The click that enters the field puts the caret where it was made, after the field has been entered.
  const entering = useRef(false);
  const enter = {
    onFocus: (event: FocusEvent<Box>) => pick(event.currentTarget),
    onPointerDown: (event: PointerEvent<Box>) => { entering.current = document.activeElement !== event.currentTarget; },
    onClick: (event: MouseEvent<Box>) => {
      const box = event.currentTarget;
      if (entering.current && box.selectionStart === box.selectionEnd) pick(box);
      entering.current = false;
    },
  };
  const describedBy = [problem ? `${id}-problem` : "", help ? `${id}-help` : ""].filter(Boolean).join(" ") || undefined;
  const common = { id, value: draft ?? value, disabled, "aria-invalid": problem ? true : undefined, "aria-describedby": describedBy, "aria-required": required || undefined, "data-field": field, ...enter };
  return <div className="sb-field" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) leave(); }}>
    {tools ? <div className="sb-field-head"><label htmlFor={id}>{label}<Of name={of} /></label>{tools}</div> : <label htmlFor={id}>{label}<Of name={of} /></label>}
    {multiline
      ? <textarea {...common} ref={area} rows={rows ?? 3} className={grows ? "is-growing" : undefined} onKeyDown={onKeyDown} onChange={event => change(event.target.value)} />
      : <input {...common} type="text" onChange={event => change(event.target.value)} />}
    {help ? <p className="sb-help" id={`${id}-help`}>{help}</p> : null}
    <Problem id={`${id}-problem`} text={problem} />
  </div>;
}

export function SelectField<T extends string>({ label, of, value, options, onChoose, help, disabled, field }: {
  label: string; of?: string; value: T; options: { value: T; label: string }[]; onChoose: (value: T) => Tried; help?: string; disabled?: boolean; field?: string;
}) {
  const id = useId();
  const [problem, setProblem] = useState<string | null>(null);
  return <div className="sb-field">
    <label htmlFor={id}>{label}<Of name={of} /></label>
    <select id={id} value={value} disabled={disabled} data-field={field} aria-describedby={[problem ? `${id}-problem` : "", help ? `${id}-help` : ""].filter(Boolean).join(" ") || undefined}
      onChange={event => setProblem(onChoose(event.target.value as T))}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    {help ? <p className="sb-help" id={`${id}-help`}>{help}</p> : null}
    <Problem id={`${id}-problem`} text={problem} />
  </div>;
}

export function CheckField({ label, of, checked, onToggle, help, disabled, field }: { label: string; of?: string; checked: boolean; onToggle: (checked: boolean) => Tried; help?: string; disabled?: boolean; field?: string }) {
  const id = useId();
  const [problem, setProblem] = useState<string | null>(null);
  return <div className="sb-check">
    <input id={id} type="checkbox" checked={checked} disabled={disabled} data-field={field} onChange={event => setProblem(onToggle(event.target.checked))}
      aria-describedby={[problem ? `${id}-problem` : "", help ? `${id}-help` : ""].filter(Boolean).join(" ") || undefined} />
    <label htmlFor={id}>{label}<Of name={of} /></label>
    {help ? <p className="sb-help" id={`${id}-help`}>{help}</p> : null}
    <Problem id={`${id}-problem`} text={problem} />
  </div>;
}

/** A picture of the course's, whole and small, beside the fields about it. What it shows is in those fields. */
export function MediaPicture({ src }: { src: string }) {
  return <img className="sb-media-picture" src={src} alt="" loading="lazy" decoding="async" />;
}

/** A group of colour choices, each a radio button with the colour's name. */
export function SwatchField({ legend, value, options, onChoose, field }: {
  legend: string; value: string | null; options: { value: string | null; label: string; hex?: string }[]; onChoose: (value: string | null) => Tried; field?: string;
}) {
  const name = useId();
  const [problem, setProblem] = useState<string | null>(null);
  return <fieldset className="sb-swatches" data-field={field}>
    <legend>{legend}</legend>
    <div className="sb-swatch-row">
      {options.map(option => {
        const id = `${name}-${option.value ?? "none"}`;
        return <div className="sb-swatch" key={id}>
          <input type="radio" id={id} name={name} checked={value === option.value} onChange={() => setProblem(onChoose(option.value))} />
          <label htmlFor={id}><span className="sb-swatch-chip" style={{ background: option.hex ?? "transparent" }} aria-hidden="true" />{option.label}</label>
        </div>;
      })}
    </div>
    <Problem id={`${name}-problem`} text={problem} />
  </fieldset>;
}

/**
 * A modal dialog with a heading, made with the browser's own <dialog>, so focus stays inside and Esc closes it. It has
 * a live region of its own (`data-dialog-live`), since screen readers hear only the dialog while it is open; the
 * editor's announcements go there too. A dialog with its own status line passes `live={false}`.
 *
 * On closing, focus goes back to the control that opened it, or, when that control was drawn again or went away, to
 * the same control drawn again or the nearest one (./focus.ts).
 */
export function Dialog({ open, title, onClose, children, describedBy, live = true }: { open: boolean; title: string; onClose: () => void; children: ReactNode; describedBy?: string; live?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const returnTo = useRef<Place | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const active = document.activeElement;
      returnTo.current = active instanceof HTMLElement && active !== document.body ? placeOf(active) : null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);
  return <dialog ref={ref} className="sb-dialog" aria-labelledby={headingId} aria-describedby={describedBy}
    onClose={() => {
      onClose();
      const back = returnTo.current;
      // The control may be drawn again by the change the dialog made, so look once the page has caught up.
      if (back) window.setTimeout(() => { if (document.activeElement === document.body || !document.activeElement?.isConnected || document.activeElement === back.node) findPlace(back)?.focus(); }, 0);
    }}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    {open ? <>
      <h2 id={headingId}>{title}</h2>
      {children}
      {live ? <div className="sr-only" aria-live="polite" aria-atomic="true" data-dialog-live /> : null}
    </> : null}
  </dialog>;
}

export type MenuItem = { label: string; onSelect: () => void; disabled?: boolean };

/**
 * A button that opens a short menu. Arrow keys move through the items, Enter chooses, Esc closes and returns to the
 * button.
 *
 * The menu is drawn over the whole window (a popover), so the list its button is in, which scrolls, never cuts it off.
 * It opens under its button, or above it where there is no room under it, or beside it in a window too low for either.
 */
export function MenuButton({ label, items, className, focusKey }: { label: string; items: MenuItem[]; className?: string;
  /** Names the button for ./focus.ts, so focus finds it again when its part is drawn again elsewhere. */
  focusKey?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const focusItem = (index: number) => {
    const entries = menu.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not([aria-disabled=true])");
    if (!entries?.length) return;
    entries[(index + entries.length) % entries.length].focus();
  };
  useLayoutEffect(() => {
    const list = menu.current, from = button.current;
    if (!open || !list || !from) return;
    list.showPopover?.();
    const GAP = 4, EDGE = 8;
    const put = () => {
      const at = from.getBoundingClientRect(), width = list.offsetWidth, height = list.offsetHeight;
      const lowest = window.innerHeight - EDGE - height, furthest = window.innerWidth - EDGE - width;
      const under = at.bottom + GAP, over = at.top - GAP - height;
      const top = under <= lowest ? under : over >= EDGE ? over : undefined;
      const left = top !== undefined ? at.right - width : at.right + GAP <= furthest ? at.right + GAP : at.left - GAP - width;
      list.style.top = `${top ?? Math.max(EDGE, lowest)}px`;
      list.style.left = `${Math.max(EDGE, Math.min(left, furthest))}px`;
    };
    put();
    focusItem(0);
    // The button moves when what it is in scrolls: the menu goes with it.
    window.addEventListener("scroll", put, true);
    window.addEventListener("resize", put);
    return () => { window.removeEventListener("scroll", put, true); window.removeEventListener("resize", put); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (event: globalThis.PointerEvent) => {
      if (!menu.current?.contains(event.target as Node) && !button.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const close = (refocus = true) => { setOpen(false); if (refocus) button.current?.focus(); };
  const onKey = (event: KeyboardEvent<HTMLUListElement>) => {
    const entries = [...(menu.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not([aria-disabled=true])") ?? [])];
    const at = entries.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown") { event.preventDefault(); focusItem(at + 1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); focusItem(at - 1); }
    else if (event.key === "Home") { event.preventDefault(); focusItem(0); }
    else if (event.key === "End") { event.preventDefault(); focusItem(-1); }
    else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    else if (event.key === "Tab") { close(false); }
  };
  return <div className={`sb-menu ${className ?? ""}`}>
    <button ref={button} type="button" className="sb-button sb-menu-button" data-focus-key={focusKey} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => setOpen(value => !value)}
      onKeyDown={event => { if (event.key === "ArrowDown" && !open) { event.preventDefault(); setOpen(true); } }}>
      <span aria-hidden="true">More</span><span className="sr-only">{label}</span>
    </button>
    {open ? <ul ref={menu} id={id} role="menu" aria-label={label} className="sb-menu-list" popover="manual" onKeyDown={onKey}>
      {items.map(item => <li role="none" key={item.label}>
        <button type="button" role="menuitem" aria-disabled={item.disabled || undefined} tabIndex={-1}
          onClick={() => { if (item.disabled) return; close(); item.onSelect(); }}>{item.label}</button>
      </li>)}
    </ul> : null}
  </div>;
}
