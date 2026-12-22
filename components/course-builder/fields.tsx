"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MediaFailure } from "@/components/media-failure";
import { countedPhoto, pictureAddress, TABLE_COLUMNS, TABLE_ROWS, type Cover, type Photo, type Picture, type Portrait, type Recording } from "@/lib/courses/schema";
import { estimateSeconds, isStarter, isToAdd, PAGED, STARTER, TO_ADD, type Action, type Path, type Target } from "@/lib/courses/builder/draft";
import { pasteIntoList, plural } from "@/lib/courses/builder/paste";
import { documentType, FILE_TYPES, inFileAddress, inFileName, isInFile, sizeOf } from "@/lib/courses/builder/in-file";
import { conversationProblems, goTo, newStep, removeStep, type Step } from "@/lib/courses/builder/conversation";
import { addColumn, addRow, moveColumn, moveRow, pasteCells, readAmount, removeColumn, removeRow, tableAction, type Table } from "@/lib/courses/builder/tables";
import { readKept } from "@/lib/courses/builder/prepare";
import type { Field } from "@/lib/courses/builder/kinds";
import { focusSoon, useBuilder, type Added } from "./context";
import { DescribePhoto, OwnFileInput } from "./own-files";

const fid = (target: Target, path: Path, ...rest: (string | number)[]) =>
  [target.at, "lesson" in target ? target.lesson : "", "block" in target ? target.block : "", ...path, ...rest].join("/");
const byFid = (value: string) => `[data-fid="${CSS.escape(value)}"]`;
const lengthOf = (seconds: number) => {
  const m = Math.floor(seconds / 60), s = seconds % 60;
  return [m ? `${m} ${m === 1 ? "minute" : "minutes"}` : "", s ? `${s} ${s === 1 ? "second" : "seconds"}` : ""].filter(Boolean).join(" ");
};

type WordsProps = {
  target: Target; path: Path; value: string | undefined; label: string;
  optional?: boolean; long?: boolean; look?: "heading" | "large" | "title"; help?: string;
  /** Used in place of the ordinary change, for words that other parts of the course depend on. */
  action?: (value: string) => Action;
  /** Words that are one item of a list: several lines pasted here make one item for each line. */
  list?: InList;
  /** Pasted text this field handles itself, such as cells from a spreadsheet: true when it took the text. */
  pasteInto?: (text: string) => boolean;
};
/** Where an item's words are in its list: the list, the item, and the part of the item that holds these words. */
export type InList = { path: Path; list: unknown[]; index: number; part: Path; item: string };

/**
 * Words edited where they stand. Each keystroke is kept when the course still fits the format. A part the format
 * requires cannot be left empty: the field may be cleared while typing, and the earlier words return on leaving it.
 */
export function Words({ target, path, value, label, optional, long, look, help, action, list, pasteInto }: WordsProps) {
  const { edit, say } = useBuilder();
  const [text, setText] = useState(value ?? "");
  const [problem, setProblem] = useState("");
  const focused = useRef(false);
  const id = useId();
  useEffect(() => { if (!focused.current) setText(value ?? ""); }, [value]);

  function change(next: string) {
    setText(next);
    const result = edit(action ? action(next) : { type: "set", target, path, value: optional && !next.trim() ? undefined : next });
    setProblem(result.ok || !next.trim() ? "" : result.message);
  }
  function leave() {
    focused.current = false;
    if ((value ?? "") === text) return;
    const message = text.trim() ? problem || "That could not be kept, so your earlier words were put back." : "This part needs some words, so your earlier words were put back.";
    setText(value ?? ""); setProblem(message); say(`${label}: ${message}`);
  }
  /** Several lines pasted into one item of a list: one item for each line, as one change. */
  function paste(event: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (pasteInto) {
      if (pasteInto(event.clipboardData.getData("text/plain"))) { event.preventDefault(); focused.current = false; }
      return;
    }
    if (!list) return;
    const field = event.currentTarget;
    const made = pasteIntoList({
      target, path: list.path, list: list.list, index: list.index, part: list.part, item: list.item.toLowerCase(), text: event.clipboardData.getData("text/plain"),
      before: field.value.slice(0, field.selectionStart ?? field.value.length), after: field.value.slice(field.selectionEnd ?? field.value.length),
    });
    if (!made) return;
    event.preventDefault();
    const result = edit(made.action);
    if (!result.ok) { say(result.message); return; }
    focused.current = false;
    say(`Made ${made.count} ${plural(list.item.toLowerCase())} from the pasted lines.`);
    focusSoon(byFid(fid(target, [...list.path, list.index + made.count - 1, ...list.part])));
  }
  const shared = {
    id, value: text, "data-fid": fid(target, path), className: `cb-words${look ? ` cb-${look}` : ""}`, onPaste: paste,
    "aria-describedby": [help ? `${id}-help` : "", problem ? `${id}-problem` : ""].filter(Boolean).join(" ") || undefined,
    "aria-invalid": problem ? true : undefined,
    onFocus: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { focused.current = true; setProblem(""); if (isStarter(event.target.value)) event.target.select(); },
    onBlur: leave,
  };
  return <div className="cb-field">
    <label htmlFor={id}>{label}{optional ? <span className="cb-optional"> (optional)</span> : null}</label>
    {long
      ? <textarea {...shared} rows={Math.max(2, Math.ceil(text.length / 70))} onChange={event => change(event.target.value)} />
      : <input type="text" {...shared} onChange={event => change(event.target.value)} />}
    {help ? <p className="cb-help" id={`${id}-help`}>{help}</p> : null}
    {problem ? <p className="cb-problem" id={`${id}-problem`}>{problem}</p> : null}
  </div>;
}

/** A whole number. */
export function Count({ target, path, value, label, min, max, optional }: { target: Target; path: Path; value: number | undefined; label: string; min: number; max?: number; optional?: boolean }) {
  const { edit, say } = useBuilder();
  const shown = value === undefined ? "" : String(value);
  const [text, setText] = useState(shown);
  const focused = useRef(false);
  const id = useId();
  useEffect(() => { if (!focused.current) setText(shown); }, [shown]);
  function change(next: string) {
    setText(next);
    const number = Number(next);
    if (optional && !next.trim()) edit({ type: "set", target, path, value: undefined });
    else if (/^\d+$/.test(next.trim()) && number >= min && (max === undefined || number <= max)) edit({ type: "set", target, path, value: number });
  }
  function leave() {
    focused.current = false;
    if (shown !== text.trim()) { setText(shown); say(`${label}: use a whole number${max === undefined ? ` of ${min} or more` : ` from ${min} to ${max}`}. The earlier number was put back.`); }
  }
  return <div className="cb-field cb-short">
    <label htmlFor={id}>{label}{optional ? <span className="cb-optional"> (optional)</span> : null}</label>
    <input id={id} type="text" inputMode="numeric" className="cb-words" value={text} data-fid={fid(target, path)}
      onFocus={() => { focused.current = true; }} onBlur={leave} onChange={event => change(event.target.value)} />
  </div>;
}

/** Move up, move down and remove, for one item of a list. The buttons stay reachable at the ends of the list. */
function ItemTools({ name, index, count, min, base, onMove, onRemove }: { name: string; index: number; count: number; min: number; base: string; onMove: (by: -1 | 1) => void; onRemove: () => void }) {
  const first = index === 0, last = index === count - 1;
  return <div className="cb-item-tools" role="group" aria-label={`${name} ${index + 1}`}>
    <button type="button" className="cb-small" data-fid={`${base}/${index}/up`} aria-disabled={first || undefined} aria-label={`Move up: ${name} ${index + 1}`} onClick={() => { if (!first) onMove(-1); }}>Move up</button>
    <button type="button" className="cb-small" data-fid={`${base}/${index}/down`} aria-disabled={last || undefined} aria-label={`Move down: ${name} ${index + 1}`} onClick={() => { if (!last) onMove(1); }}>Move down</button>
    {count > min ? <button type="button" className="cb-small" data-fid={`${base}/${index}/remove`} aria-label={`Remove: ${name} ${index + 1}`} onClick={onRemove}>Remove</button> : null}
  </div>;
}

type ListProps = { target: Target; path: Path; label: string; item: string; min: number; max?: number; count: number; starter: () => unknown; children: (index: number) => ReactNode; removeAction?: (index: number) => Action;
  /** A line under the list's name, such as where a learner sees it. */
  help?: string;
  /** Show each item's name and number above its parts, where the parts' own labels do not say which item they belong to. */
  named?: boolean };

/** A list an author can add to, reorder and remove from, by buttons. */
export function Items({ target, path, label, item, min, max, count, starter, children, removeAction, named, help }: ListProps) {
  const { edit, say } = useBuilder();
  const base = fid(target, path);
  const id = useId();
  const lower = item.toLowerCase();
  function move(index: number, by: -1 | 1) {
    const result = edit({ type: "move", target, path, index, by });
    if (!result.ok) { say(result.message); return; }
    say(`${item} ${index + 1} moved ${by < 0 ? "up" : "down"}. It is now ${index + by + 1} of ${count}.`);
    focusSoon(byFid(`${base}/${index + by}/${by < 0 ? "up" : "down"}`));
  }
  function remove(index: number) {
    const result = edit(removeAction ? removeAction(index) : { type: "remove", target, path, index });
    say(result.ok ? `${item} ${index + 1} removed.` : result.message);
    if (result.ok) focusSoon(byFid(`${base}/${Math.min(index, count - 2)}/up`), byFid(`${base}/add`));
  }
  function add() {
    const result = edit({ type: "insert", target, path, value: starter() });
    say(result.ok ? `${item} ${count + 1} added.` : result.message);
    if (result.ok) focusSoon(`[data-item="${CSS.escape(`${base}/${count}`)}"] :is(input, textarea, select)`);
  }
  return <fieldset className="cb-list" aria-describedby={help ? `${id}-help` : undefined}>
    <legend>{label}</legend>
    {help ? <p className="cb-help" id={`${id}-help`}>{help}</p> : null}
    <ol>
      {Array.from({ length: count }, (_, index) => <li key={index} data-item={`${base}/${index}`}>
        {named
          ? <div role="group" aria-labelledby={`${id}-${index}`}><p className="cb-item-name" id={`${id}-${index}`}>{item} {index + 1}</p>{children(index)}</div>
          : children(index)}
        <ItemTools name={item} index={index} count={count} min={min} base={base} onMove={by => move(index, by)} onRemove={() => remove(index)} />
      </li>)}
    </ol>
    {max === undefined || count < max ? <button type="button" className="cb-small cb-add" data-fid={`${base}/add`} onClick={add}>{/^[aeiou]/.test(lower) ? "Add an" : "Add a"} {lower}</button> : null}
  </fieldset>;
}

type Chosen = { target: Target; path: Path; label: string };

function Choice({ target, path, label, value, options }: Chosen & { value: string; options: { value: string; label: string }[] }) {
  const { edit, say } = useBuilder();
  const id = useId();
  return <div className="cb-field cb-short">
    <label htmlFor={id}>{label}</label>
    <select id={id} value={value} data-fid={fid(target, path)} onChange={event => { const r = edit({ type: "set", target, path, value: /^\d+$/.test(event.target.value) ? Number(event.target.value) : event.target.value }); if (!r.ok) say(r.message); }}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </div>;
}

const FOCUS = [{ value: "", label: "The middle" }, { value: "50% 20%", label: "Towards the top" }, { value: "50% 80%", label: "Towards the bottom" }];

/**
 * A photograph: chosen from the pictures the application already has, or the author's own, with the description a
 * screen reader reads. `set` keeps the choice, so the same field serves a photograph block and the course cover. The
 * author's own photograph is one picture in a single size (`src`), kept with the course; it is placed only with a
 * description.
 */
export function PhotoField({ value, set, used, target, path, name, removable, whole }: {
  value: Photo | Cover | undefined; set: (photo: Photo | Picture | undefined) => { ok: boolean; message: string }; used: Set<string>; target: Target; path: Path; name: string; removable?: boolean;
  /** Shown whole, never cropped: there is no part to keep in view. */
  whole?: boolean;
}) {
  const { media, files, say } = useBuilder();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Extract<Added, { ok: true }> | null>(null);
  const id = useId();
  const address = value ? pictureAddress(value) : undefined;
  const chosen = value && address && !isToAdd(address) ? value : undefined;
  const program = chosen && "base" in chosen ? chosen : undefined;
  const known = program && media.photos.some(item => item.base === program.base);
  const ownFile = chosen && "src" in chosen && isInFile(chosen.src) ? files[inFileName(chosen.src)] : undefined;
  const altFid = fid(target, [...path, "alt"]);
  const keptAlt = value && !isStarter(value.alt) ? value.alt : undefined;
  const ownPictures = Object.values(files).filter(file => FILE_TYPES[file.type]?.kind === "picture");
  function choose(base: string) {
    const picture = media.photos.find(item => item.base === base)!;
    const result = set({ ...picture, alt: value?.alt ?? "Describe what the photograph shows.", ...(value?.focus ? { focus: value.focus } : {}) });
    say(result.ok ? "Photograph chosen. Check that its description says what it shows." : result.message);
    if (result.ok) { setOpen(false); focusSoon(byFid(altFid)); }
  }
  /** One of the course's own photographs, chosen again: it is placed with its description, as a new one is. */
  async function chooseOwn(file: string) {
    const own = files[file];
    try {
      const size = await readKept(own.url, own.type);
      setOpen(false);
      setPending({ ok: true, file, name: own.name, width: size.width, height: size.height });
      say(`“${own.name}” chosen. Write its description to place it.`);
    } catch { say(`“${own.name}” could not be read. Add it again.`); }
  }
  function place(alt: string) {
    if (!pending) return;
    const result = set({ src: inFileAddress(pending.file), alt, width: pending.width!, height: pending.height!, ...(value?.focus ? { focus: value.focus } : {}) });
    setPending(null);
    say(result.ok ? `Your photograph “${pending.name}” is placed, ${pending.width} by ${pending.height} pixels, with its description.` : result.message);
    focusSoon(byFid(altFid));
  }
  const src = program ? (known ? `${program.base}-960.webp` : undefined) : chosen && "src" in chosen ? (ownFile?.url ?? (isInFile(chosen.src) ? undefined : chosen.src)) : undefined;
  const focusOptions = value?.focus && !FOCUS.some(option => option.value === value.focus) ? [...FOCUS, { value: value.focus, label: `As set (${value.focus})` }] : FOCUS;
  return <div className="cb-photo">
    {chosen
      ? <img className="cb-photo-now" src={src} alt={`${name}, as chosen: ${chosen.alt}`} width={chosen.width} height={chosen.height} style={chosen.focus ? { objectPosition: chosen.focus } : undefined} />
      : <p className="cb-photo-none">No photograph chosen yet.</p>}
    {ownFile ? <p className="cb-help">Your own photograph: {ownFile.name}.</p> : null}
    <div className="cb-row">
      <button type="button" className="cb-small" aria-expanded={open} aria-controls={`${id}-choices`} onClick={() => setOpen(!open)}>{chosen ? "Choose another photograph" : "Choose a photograph"}</button>
      <OwnFileInput kind="picture" label="Add your own photograph" extra={name === "Photograph" ? undefined : `for the ${name.toLowerCase()}`} onAdded={added => { setPending(added); say(`“${added.name}” is ready, ${added.width} by ${added.height} pixels. Write its description to place it.`); }} />
      {removable && value ? <button type="button" className="cb-small" onClick={() => { set(undefined); say(`${name} removed.`); }}>Remove the photograph</button> : null}
    </div>
    <DescribePhoto key={pending?.file ?? "none"} photo={pending} before={keptAlt} onPlace={place} onCancel={() => { setPending(null); say("The photograph was not placed. It stays in Files, where you can remove it."); }} />
    <div id={`${id}-choices`} hidden={!open}>
      {open ? <>
        {ownPictures.length ? <>
          <p className="cb-help">Your own photographs, kept with this course.</p>
          <ul className="cb-photo-choices">
            {ownPictures.map(item => {
              const here = inFileAddress(item.file);
              const taken = used.has(here) && here !== address;
              return <li key={item.file}>
                <button type="button" aria-pressed={here === address} aria-disabled={taken || undefined} onClick={() => { if (taken) say("That photograph is already used in this course."); else void chooseOwn(item.file); }}>
                  <img src={item.url} alt="" loading="lazy" />
                  <span>{item.name}{taken ? ", already used in this course" : ""}</span>
                </button>
              </li>;
            })}
          </ul>
        </> : null}
        <p className="cb-help">These are the photographs already in the application. Each can be used once in a course.</p>
        <ul className="cb-photo-choices">
          {media.photos.map(item => {
            const taken = used.has(item.base) && item.base !== program?.base;
            return <li key={item.base}>
              <button type="button" aria-pressed={item.base === program?.base} aria-disabled={taken || undefined} onClick={() => { if (taken) say("That photograph is already used in this course."); else choose(item.base); }}>
                <img src={`${item.base}-960.webp`} alt="" width={item.width} height={item.height} loading="lazy" />
                <span>{item.base.split("/").pop()}{taken ? ", already used in this course" : ""}</span>
              </button>
            </li>;
          })}
        </ul>
      </> : null}
    </div>
    {value ? <Words target={target} path={[...path, "alt"]} value={value.alt} label="Description of the photograph, for people who cannot see it" long /> : null}
    {chosen && !whole ? <div className="cb-field cb-short">
      <label htmlFor={`${id}-focus`}>Part to keep in view on a wide screen</label>
      <select id={`${id}-focus`} value={chosen.focus ?? ""} onChange={event => { const { focus: _old, ...rest } = chosen; set(event.target.value ? { ...rest, focus: event.target.value } : rest); }}>
        {focusOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div> : null}
  </div>;
}

/** A recording: its name, its file, and the exact words spoken, which a learner can read in place of listening. */
export function RecordingField({ target, path, value, name }: { target: Target; path: Path; value: Recording; name: string }) {
  const { media, files, edit, say } = useBuilder();
  const id = useId();
  const waiting = isToAdd(value.src);
  const listed = media.recordings.some(item => item.src === value.src);
  const ownFile = isInFile(value.src) ? files[inFileName(value.src)] : undefined;
  /** The author's own recording takes the place of what was there; the title and transcript stay. */
  function added(file: Extract<Added, { ok: true }>) {
    const result = edit({ type: "set", target, path, value: { ...value, src: inFileAddress(file.file), seconds: file.seconds! } });
    if (!result.ok) { say(result.message); return; }
    const starter = value.transcript.some(isStarter);
    say(`Your recording “${file.name}” is added: ${lengthOf(file.seconds!)}. ${starter ? "Write the exact words spoken in the transcript." : "Check that the transcript matches it word for word."}`);
    focusSoon(byFid(fid(target, [...path, "transcript", 0])));
  }
  const ownRecordings = Object.values(files).filter(file => FILE_TYPES[file.type]?.kind === "recording");
  function choose(src: string) {
    if (isInFile(src)) {
      const own = files[inFileName(src)];
      if (own) void readKept(own.url, own.type).then(read => added({ ok: true, file: own.file, name: own.name, seconds: read.seconds }), () => say(`“${own.name}” could not be read. Add it again.`));
      return;
    }
    const file = media.recordings.find(item => item.src === src);
    const next: Recording = file ? { ...value, src: file.src, seconds: file.seconds } : { ...value, src: `${TO_ADD}audio/${name}.mp3`, seconds: estimateSeconds(value.transcript) };
    const result = edit({ type: "set", target, path, value: next });
    say(result.ok ? (file ? `Recording chosen: ${lengthOf(file.seconds)}. Check that the transcript matches it word for word.` : "No recording is attached now.") : result.message);
  }
  return <div className="cb-recording">
    <Words target={target} path={[...path, "title"]} value={value.title} label="Name of the recording" />
    <div className="cb-field">
      <label htmlFor={`${id}-file`}>Recording</label>
      <select id={`${id}-file`} value={waiting ? "" : value.src} aria-describedby={`${id}-length`} onChange={event => choose(event.target.value)}>
        <option value="">Not recorded yet</option>
        {!waiting && !listed && !ownFile ? <option value={value.src}>{value.src}</option> : null}
        {ownRecordings.map(item => <option key={item.file} value={inFileAddress(item.file)}>Your recording: {item.name}</option>)}
        {media.recordings.map(item => <option key={item.src} value={item.src}>{item.src.split("/").slice(-2).join("/")} ({lengthOf(item.seconds)})</option>)}
      </select>
      <p className="cb-help" id={`${id}-length`}>{waiting
        ? `No recording yet. Write the words to be spoken below: about ${lengthOf(value.seconds)} when read aloud. A recording has to be added before the course is published.`
        : `Length: ${lengthOf(value.seconds)}.`}</p>
    </div>
    <div className="cb-row cb-own">
      <OwnFileInput kind="recording" label="Add your own recording" extra={isStarter(value.title) ? undefined : `for ${value.title}`} onAdded={added} />
      {ownFile ? <MediaFailure message={`“${ownFile.name}” could not be played here. Try again, or add the recording again.`}><audio controls preload="none" src={ownFile.url} aria-label={`Listen to ${ownFile.name}`} /></MediaFailure> : null}
    </div>
    <Items target={target} path={[...path, "transcript"]} label="Transcript: the exact words spoken" item="Paragraph" min={1} count={value.transcript.length} starter={() => "Write the exact words spoken in the recording."}>
      {index => <Words target={target} path={[...path, "transcript", index]} value={value.transcript[index]} label={`Transcript paragraph ${index + 1}`} long />}
    </Items>
    <Words target={target} path={[...path, "note"]} value={value.note} label="Anything in the recording that is not speech, such as music" optional />
  </div>;
}

/** The parts of a block, or of one item in it, drawn from their description in the block library. */
export function Parts({ target, base, value, fields, root, name, inList }: {
  target: Target; base: Path; value: Record<string, unknown>; fields: Field[]; root: Record<string, unknown>; name: string;
  /** These parts belong to one item of a list (a card, a panel): lines pasted into its words make one item each. */
  inList?: Omit<InList, "part">;
}) {
  const { media, edit, say, draft } = useBuilder();
  return <>{fields.map(field => {
    const path = [...base, field.key];
    const at = value[field.key];
    switch (field.type) {
      case "line": case "area":
        return <Words key={field.key} target={target} path={path} value={at as string | undefined} label={field.label} optional={field.optional} long={field.type === "area"} look={field.look}
          list={inList ? { ...inList, part: [field.key] } : undefined} />;
      case "address":
        // A document's address: the author can add their own document here.
        if (field.key === "href" && root.kind === "downloads") return <DocumentField key={field.key} target={target} path={base} value={value as DocumentItem} label={field.label} help={field.help} />;
        return <Words key={field.key} target={target} path={path} value={at as string | undefined} label={field.label} optional={field.optional} help={field.help} />;
      case "number":
        return <Count key={field.key} target={target} path={path} value={at as number | undefined} label={field.label} min={field.min} max={field.max} optional={field.optional} />;
      case "pick":
        return <Pick key={field.key} target={target} path={path} label={field.label} value={at as string | number | undefined} options={field.options} />;
      case "toggle":
        return <Toggle key={field.key} target={target} path={path} label={field.label} value={at === true} />;
      case "amount":
        return <Amount key={field.key} target={target} base={base} value={at as number} label={field.label} unit={value.unit as string | undefined} chartUnit={root.unit as string | undefined} />;
      case "table":
        return <TableField key={field.key} target={target} table={{ columns: root.columns as string[], rows: root.rows as string[][] }} label={field.label} />;
      case "face":
        return <FaceField key={field.key} target={target} path={path} value={at as Portrait | undefined} label={field.label} describe={field.describe} />;
      case "conversation":
        return <ConversationField key={field.key} target={target} steps={at as Step[]} label={field.label} />;
      case "choice":
        return <Choice key={field.key} target={target} path={path} label={field.label} value={String(at)} options={field.options.map(option => ({ value: option, label: option }))} />;
      case "category":
        return <Choice key={field.key} target={target} path={path} label={field.label} value={String(at)} options={(root.categories as string[]).map((category, index) => ({ value: String(index), label: category }))} />;
      case "portrait": {
        const numbers = media.portraits.includes(at as number) ? media.portraits : [...media.portraits, at as number];
        return <div key={field.key} className="cb-portrait">
          {media.portraits.includes(at as number) ? <span className="cb-face"><img src={`/equity-toolkit-player/images/C${at}.webp`} alt="" width={600} height={1066} /></span> : null}
          <Choice target={target} path={path} label={field.label} value={String(at)} options={numbers.map(number => ({ value: String(number), label: `Portrait ${number}` }))} />
        </div>;
      }
      case "mark": {
        const index = base[base.length - 1] as number;
        const listPath = base.slice(0, -1);
        const on = Boolean(at);
        return <label key={field.key} className="cb-mark">
          <input type={field.only ? "radio" : "checkbox"} name={field.only ? `mark-${fid(target, listPath)}` : undefined} checked={on} data-fid={fid(target, path)}
            onChange={event => { const r = edit({ type: "mark", target, path: listPath, index, flag: field.key, on: field.only ? true : event.target.checked, only: field.only }); if (!r.ok) say(r.message); }} />
          <span>{field.label}</span>
        </label>;
      }
      case "lines": {
        const list = at as string[];
        return <Items key={field.key} target={target} path={path} label={field.label} item={field.item} min={field.min} count={list.length} starter={() => field.starter}
          removeAction={field.categories ? index => ({ type: "removeCategory", target, index }) : undefined}>
          {index => <Words target={target} path={[...path, index]} value={list[index]} label={`${field.item} ${index + 1}`} long={field.long} list={{ path, list, index, part: [], item: field.item }} />}
        </Items>;
      }
      case "list": {
        const list = (at as Record<string, unknown>[] | undefined) ?? [];
        return <Items key={field.key} target={target} path={path} label={field.label} item={field.item} min={field.min} max={field.max} count={list.length} starter={field.starter} help={field.help} named>
          {index => <Parts target={target} base={[...path, index]} value={list[index]} fields={field.fields} root={root} name={name} inList={{ path, list, index, item: field.item }} />}
        </Items>;
      }
      case "photo": {
        // The photographs used once in a course: Photograph, Picture, whole and Picture beside words. A timeline's pictures are not counted.
        const used = new Set(field.optional ? [] : draft.course.lessons.flatMap(lesson => lesson.blocks.flatMap(entry => { const photo = countedPhoto(entry.block); return photo ? [pictureAddress(photo)] : []; })));
        return <PhotoField key={field.key} target={target} path={path} value={at as Photo | undefined} used={used} name={field.optional ? "Picture" : "Photograph"} removable={field.optional} whole={field.whole}
          set={photo => { const r = edit({ type: "set", target, path, value: photo }); return { ok: r.ok, message: r.message }; }} />;
      }
      case "recording":
        return <RecordingField key={field.key} target={target} path={path} value={at as Recording} name={name} />;
      default: return field satisfies never;
    }
  })}</>;
}

type DocumentItem = { title: string; type: string; pages?: number; bytes?: number; href: string };

/**
 * Where a document is: an address on this site, or the author's own document, kept with the course. A PDF's pages
 * are counted and a Word document's are asked for; for Excel, PowerPoint and plain text, the file's size is shown.
 */
function DocumentField({ target, path, value, label, help }: { target: Target; path: Path; value: DocumentItem; label: string; help: string }) {
  const { files, edit, say } = useBuilder();
  const ownFile = isInFile(value.href) ? files[inFileName(value.href)] : undefined;
  const ownDocuments = Object.values(files).filter(file => FILE_TYPES[file.type]?.kind === "document");
  const id = useId();
  function chooseOwn(file: string) {
    const own = files[file];
    if (!own) return;
    void readKept(own.url, own.type).then(read => added({ ok: true, file, name: own.name, pages: read.pages, bytes: read.bytes }), () => say(`“${own.name}” could not be read. Add it again.`));
  }
  function added(file: Extract<Added, { ok: true }>) {
    const type = documentType(file.file) ?? "PDF";
    const title = isStarter(value.title) ? file.name.replace(/\.[^.]*$/, "") : value.title;
    const { pages: _pages, bytes: _bytes, ...rest } = value;
    const paged = PAGED.has(type);
    const pages = paged ? file.pages || (value.type === type ? value.pages : undefined) : undefined;
    const result = edit({ type: "set", target, path, value: { ...rest, title, type, ...(pages ? { pages } : {}), ...(file.bytes ? { bytes: file.bytes } : {}), href: inFileAddress(file.file) } });
    if (!result.ok) { say(result.message); return; }
    if (!paged) { say(`Your file “${file.name}” is added, ${sizeOf(file.bytes ?? 0)}. Its size is shown beside its name, as pages do not apply.`); return; }
    if (file.pages) { say(`Your file “${file.name}” is added. It has ${file.pages} ${file.pages === 1 ? "page" : "pages"}.`); return; }
    say(`Your file “${file.name}” is added. How many pages does it have? Write the number in Pages.`);
    focusSoon(byFid(fid(target, [...path, "pages"])));
  }
  return <>
    <div className="cb-row cb-own">
      <OwnFileInput kind="document" label="Add your own file" extra={isStarter(value.title) ? undefined : `for ${value.title}`} onAdded={added} />
      {ownFile ? <p className="cb-help">Your own file: {ownFile.name}.</p> : null}
    </div>
    {ownDocuments.length ? <div className="cb-field cb-short">
      <label htmlFor={`${id}-own`}>Or one of your files in this course</label>
      <select id={`${id}-own`} value={ownFile ? ownFile.file : ""} onChange={event => { if (event.target.value) chooseOwn(event.target.value); }}>
        <option value="">Choose a file</option>
        {ownDocuments.map(item => <option key={item.file} value={item.file}>{item.name}</option>)}
      </select>
    </div> : null}
    <Words target={target} path={[...path, "href"]} value={value.href} label={label} help={help} />
  </>;
}

/** One of a few ways to show a block. The first option is the usual one: choosing it leaves the part out. */
function Pick({ target, path, label, value, options }: Chosen & { value: string | number | undefined; options: readonly { label: string; value?: string | number }[] }) {
  const { edit, say } = useBuilder();
  const id = useId();
  const index = Math.max(0, options.findIndex(option => option.value === value));
  return <div className="cb-field cb-short">
    <label htmlFor={id}>{label}</label>
    <select id={id} value={String(index)} data-fid={fid(target, path)}
      onChange={event => { const r = edit({ type: "set", target, path, value: options[Number(event.target.value)].value }); if (!r.ok) say(r.message); }}>
      {options.map((option, i) => <option key={option.label} value={String(i)}>{option.label}</option>)}
    </select>
  </div>;
}

/** A part that is on or off: on is kept as true, off leaves the part out. */
function Toggle({ target, path, label, value }: Chosen & { value: boolean }) {
  const { edit, say } = useBuilder();
  return <label className="cb-mark">
    <input type="checkbox" checked={value} data-fid={fid(target, path)}
      onChange={event => { const r = edit({ type: "set", target, path, value: event.target.checked ? true : undefined }); if (!r.ok) say(r.message); }} />
    <span>{label}</span>
  </label>;
}

/**
 * A chart's value, typed as it reads: "45%", "$1,200", "38 people". The number is kept, and the unit too where it
 * differs from the chart's own.
 */
function Amount({ target, base, value, label, unit, chartUnit }: { target: Target; base: Path; value: number; label: string; unit?: string; chartUnit?: string }) {
  const { edit, say } = useBuilder();
  const [text, setText] = useState(String(value));
  const focused = useRef(false);
  const id = useId();
  useEffect(() => { if (!focused.current) setText(String(value)); }, [value]);
  function change(next: string) {
    setText(next);
    const read = readAmount(next);
    if (!read) return;
    const actions: Action[] = [{ type: "set", target, path: [...base, "value"], value: read.value }];
    if (read.unit !== undefined) actions.push({ type: "set", target, path: [...base, "unit"], value: read.unit === chartUnit ? undefined : read.unit });
    edit({ type: "batch", name: `${label} changed`, actions });
  }
  function leave() {
    focused.current = false;
    const read = readAmount(text);
    if (!read) say(`${label}: write a number of 0 or more, such as 45, 45% or 1,200. The earlier number was put back.`);
    else if (read.unit !== undefined && read.unit !== chartUnit) say(`${label}: ${read.value}, with its own unit, ${read.unit}.`);
    setText(String(value));
  }
  return <div className="cb-field cb-short">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="text" inputMode="decimal" className="cb-words" value={text} data-fid={fid(target, [...base, "value"])} aria-describedby={`${id}-help`}
      onFocus={() => { focused.current = true; }} onBlur={leave} onChange={event => change(event.target.value)} />
    <p className="cb-help" id={`${id}-help`}>A number, with its unit if you like: 45%, $1,200 or 38 people.{unit ? ` This value's unit: ${unit}.` : ""}</p>
  </div>;
}

/**
 * A table's column headings and cells, each in a field of its own, with buttons to add, move and remove rows and
 * columns. Cells copied from a spreadsheet and pasted into any field fill the table from there.
 */
function TableField({ target, table, label }: { target: Target; table: Table; label: string }) {
  const { edit, say } = useBuilder();
  const id = useId();
  const base = fid(target, ["table"]);
  const name = (column: number) => table.columns[column]?.trim() || `Column ${column + 1}`;
  function change(next: Table | null, done: string, refused: string, focus?: string) {
    if (!next) { say(refused); return; }
    const result = edit(tableAction(target, next, done));
    say(result.ok ? done : result.message);
    if (result.ok && focus) focusSoon(focus);
  }
  const paste = (row: number, column: number) => (text: string) => {
    const made = pasteCells(table, row, column, text);
    if (!made) return false;
    change(made.table, `Pasted ${made.rows} ${made.rows === 1 ? "row" : "rows"} of ${made.columns} ${made.columns === 1 ? "cell" : "cells"} into the table.${made.cut ? ` Some did not fit: a table holds up to ${TABLE_COLUMNS} columns and ${TABLE_ROWS} rows.` : ""}`, "");
    return true;
  };
  const moveTool = (kind: "row" | "column", index: number, count: number) => {
    const first = index === 0, last = index === count - 1, word = kind === "row" ? `Row ${index + 1}` : name(index);
    const [back, on] = kind === "row" ? ["Move up", "Move down"] : ["Move left", "Move right"];
    const move = (by: -1 | 1) => change(kind === "row" ? moveRow(table, index, by) : moveColumn(table, index, by),
      `${word} moved ${kind === "row" ? (by < 0 ? "up" : "down") : (by < 0 ? "left" : "right")}. It is now ${kind} ${index + by + 1} of ${count}.`, "", byFid(`${base}/${kind}/${index + by}/${by < 0 ? "back" : "on"}`));
    return <div className="cb-item-tools" role="group" aria-label={word}>
      <button type="button" className="cb-small" data-fid={`${base}/${kind}/${index}/back`} aria-disabled={first || undefined} aria-label={`${back}: ${word}`} onClick={() => { if (!first) move(-1); }}>{back}</button>
      <button type="button" className="cb-small" data-fid={`${base}/${kind}/${index}/on`} aria-disabled={last || undefined} aria-label={`${on}: ${word}`} onClick={() => { if (!last) move(1); }}>{on}</button>
      {count > 1 ? <button type="button" className="cb-small" aria-label={`Remove: ${word}`}
        onClick={() => change(kind === "row" ? removeRow(table, index) : removeColumn(table, index), `${word} removed.`, "", byFid(`${base}/${kind === "row" ? "add-row" : "add-column"}`))}>Remove</button> : null}
    </div>;
  };
  return <fieldset className="cb-list cb-table-edit" aria-describedby={`${id}-help`}>
    <legend>{label}</legend>
    <p className="cb-help" id={`${id}-help`}>Each cell has a field of its own. To fill the table from a spreadsheet, copy the cells there and paste them into any field here. A table holds up to {TABLE_COLUMNS} columns and {TABLE_ROWS} rows.</p>
    <fieldset className="cb-list">
      <legend>Column headings</legend>
      <ol>{table.columns.map((column, c) => <li key={c}>
        <Words target={target} path={["columns", c]} value={column} label={`Heading of column ${c + 1}`} pasteInto={paste(-1, c)} />
        {moveTool("column", c, table.columns.length)}
      </li>)}</ol>
      {table.columns.length < TABLE_COLUMNS ? <button type="button" className="cb-small cb-add" data-fid={`${base}/add-column`}
        onClick={() => change(addColumn(table), `Column ${table.columns.length + 1} added.`, "", `[data-fid="${CSS.escape(fid(target, ["columns", table.columns.length]))}"]`)}>Add a column</button> : null}
    </fieldset>
    <fieldset className="cb-list">
      <legend>Rows</legend>
      <ol>{table.rows.map((row, r) => <li key={r}>
        <div role="group" aria-labelledby={`${id}-row-${r}`}>
          <p className="cb-item-name" id={`${id}-row-${r}`}>Row {r + 1}</p>
          {row.map((cell, c) => <Words key={c} target={target} path={["rows", r, c]} value={cell} label={`Row ${r + 1}, ${name(c)}`} pasteInto={paste(r, c)} />)}
        </div>
        {moveTool("row", r, table.rows.length)}
      </li>)}</ol>
      {table.rows.length < TABLE_ROWS ? <button type="button" className="cb-small cb-add" data-fid={`${base}/add-row`}
        onClick={() => change(addRow(table), `Row ${table.rows.length + 1} added.`, "", `[data-fid="${CSS.escape(fid(target, ["rows", table.rows.length, 0]))}"]`)}>Add a row</button> : null}
    </fieldset>
  </fieldset>;
}

/**
 * A portrait beside someone's words: none, one of the application's portraits, or the author's own picture. With
 * `describe`, the author's own picture takes a description; the application's portraits stand beside a name.
 */
function FaceField({ target, path, value, label, describe }: { target: Target; path: Path; value: Portrait | undefined; label: string; describe?: boolean }) {
  const { media, files, edit, say } = useBuilder();
  const id = useId();
  const own = Object.values(files).filter(file => FILE_TYPES[file.type]?.kind === "picture");
  const now = !value ? "" : "cast" in value ? `cast:${value.cast}` : `src:${value.src}`;
  const ownNow = value && "src" in value && isInFile(value.src) ? files[inFileName(value.src)] : undefined;
  function put(next: Portrait | undefined, words: string) {
    const result = edit({ type: "set", target, path, value: next });
    say(result.ok ? words : result.message);
  }
  function choose(choice: string) {
    if (!choice) { put(undefined, "No portrait."); return; }
    if (choice.startsWith("cast:")) { put({ cast: Number(choice.slice(5)) }, `Portrait ${choice.slice(5)} chosen.`); return; }
    const file = files[inFileName(choice.slice(4))];
    if (!file) return;
    void readKept(file.url, file.type).then(size => placeOwn({ ok: true, file: file.file, name: file.name, width: size.width, height: size.height }), () => say(`“${file.name}” could not be read. Add it again.`));
  }
  function placeOwn(added: Extract<Added, { ok: true }>) {
    const alt = value && "alt" in value ? value.alt : undefined;
    put({ src: inFileAddress(added.file), ...(describe && alt ? { alt } : {}), width: added.width!, height: added.height! }, `Your picture “${added.name}” is the portrait now.${describe ? " Describe it if it shows more than the person's name says." : ""}`);
  }
  const shown = !value ? undefined : "cast" in value ? `/equity-toolkit-player/images/C${value.cast}.webp` : ownNow?.url ?? (isInFile(value.src) ? undefined : value.src);
  return <div className="cb-portrait">
    {shown ? <span className={`cb-face${value && "src" in value ? " cb-face-own" : ""}`}><img src={shown} alt="" /></span> : null}
    <div className="cb-field cb-short">
      <label htmlFor={id}>{label}<span className="cb-optional"> (optional)</span></label>
      <select id={id} value={now} data-fid={fid(target, path)} onChange={event => choose(event.target.value)}>
        <option value="">No portrait</option>
        {media.portraits.map(number => <option key={number} value={`cast:${number}`}>Portrait {number}</option>)}
        {own.map(file => <option key={file.file} value={`src:${inFileAddress(file.file)}`}>Your picture: {file.name}</option>)}
        {value && "src" in value && !ownNow ? <option value={now}>{value.src}</option> : null}
      </select>
    </div>
    <OwnFileInput kind="picture" label="Add your own picture" extra={`as the ${label.toLowerCase()}`} onAdded={placeOwn} />
    {describe && value && "src" in value ? <Words target={target} path={[...path, "alt"]} value={value.alt} label="Description of the portrait" optional /> : null}
  </div>;
}

/**
 * The steps of a practice conversation. It starts at step 1. In each step someone speaks, and a person has two or
 * three choices; each choice has a response and goes on to a step chosen here, or ends with a closing message.
 */
function ConversationField({ target, steps, label }: { target: Target; steps: Step[]; label: string }) {
  const { edit, say } = useBuilder();
  const problems = conversationProblems(steps);
  return <>
    <Items target={target} path={["steps"]} label={label} item="Step" min={1} count={steps.length} starter={() => newStep(steps)} named
      removeAction={index => removeStep(target, steps, index)}
      help="The conversation starts at step 1. Each choice has a response, then goes on to a step or ends the conversation. Nothing is scored.">
      {s => {
        const step = steps[s];
        return <>
          <Words target={target} path={["steps", s, "role"]} value={step.role} label="Who is speaking" />
          <FaceField target={target} path={["steps", s, "portrait"]} value={step.portrait} label="Portrait" describe />
          <Words target={target} path={["steps", s, "says"]} value={step.says} label="What they say" long />
          <Items target={target} path={["steps", s, "choices"]} label={`Choices in step ${s + 1}`} item="Choice" min={2} max={3} count={step.choices.length} named
            starter={() => ({ text: STARTER.choice, response: STARTER.response, end: STARTER.closing })}>
            {c => {
              const choice = step.choices[c];
              return <>
                <Words target={target} path={["steps", s, "choices", c, "text"]} value={choice.text} label="What a person can say" long />
                <Words target={target} path={["steps", s, "choices", c, "response"]} value={choice.response} label="The response to it" long />
                <Destination steps={steps} value={choice.next ?? "end"} label={`Step ${s + 1}, choice ${c + 1}: then`} fidValue={fid(target, ["steps", s, "choices", c, "next"])}
                  onChange={to => { const r = edit(goTo(target, steps, s, c, to)); say(r.ok ? (to === "end" ? "This choice ends the conversation. Write its closing message." : `This choice goes on to step ${steps.findIndex(x => x.id === to) + 1}.`) : r.message); }} />
                {choice.end !== undefined ? <Words target={target} path={["steps", s, "choices", c, "end"]} value={choice.end} label="Closing message" long /> : null}
              </>;
            }}
          </Items>
        </>;
      }}
    </Items>
    {problems.length ? <div className="cb-help" role="note"><p>To look at in this conversation:</p><ul>{problems.map(problem => <li key={problem.step}>{problem.message}</li>)}</ul></div> : null}
  </>;
}

/** Where a choice goes: one of the conversation's steps, or the end. */
function Destination({ steps, value, label, onChange, fidValue }: { steps: Step[]; value: string; label: string; onChange: (to: string) => void; fidValue: string }) {
  const id = useId();
  return <div className="cb-field cb-short">
    <label htmlFor={id}>{label}</label>
    <select id={id} value={value} data-fid={fidValue} onChange={event => onChange(event.target.value)}>
      <option value="end">End the conversation, with a closing message</option>
      {steps.map((step, i) => <option key={step.id} value={step.id}>Go to step {i + 1}: {isStarter(step.role) ? "who is speaking not named yet" : step.role}</option>)}
    </select>
  </div>;
}
