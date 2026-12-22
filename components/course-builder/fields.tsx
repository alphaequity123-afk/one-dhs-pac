"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MediaFailure } from "@/components/media-failure";
import { pictureAddress, type Cover, type Photo, type Picture, type Recording } from "@/lib/courses/schema";
import { estimateSeconds, isStarter, isToAdd, TO_ADD, type Action, type Path, type Target } from "@/lib/courses/builder/draft";
import { pasteIntoList, plural } from "@/lib/courses/builder/paste";
import { FILE_TYPES, inFileAddress, inFileName, isInFile } from "@/lib/courses/builder/in-file";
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
};
/** Where an item's words are in its list: the list, the item, and the part of the item that holds these words. */
export type InList = { path: Path; list: unknown[]; index: number; part: Path; item: string };

/**
 * Words edited where they stand. Each keystroke is kept when the course still fits the format. A part the format
 * requires cannot be left empty: the field may be cleared while typing, and the earlier words return on leaving it.
 */
export function Words({ target, path, value, label, optional, long, look, help, action, list }: WordsProps) {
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
export function Count({ target, path, value, label, min, max }: { target: Target; path: Path; value: number; label: string; min: number; max?: number }) {
  const { edit, say } = useBuilder();
  const [text, setText] = useState(String(value));
  const focused = useRef(false);
  const id = useId();
  useEffect(() => { if (!focused.current) setText(String(value)); }, [value]);
  function change(next: string) {
    setText(next);
    const number = Number(next);
    if (/^\d+$/.test(next.trim()) && number >= min && (max === undefined || number <= max)) edit({ type: "set", target, path, value: number });
  }
  function leave() {
    focused.current = false;
    if (String(value) !== text.trim()) { setText(String(value)); say(`${label}: use a whole number${max === undefined ? ` of ${min} or more` : ` from ${min} to ${max}`}. The earlier number was put back.`); }
  }
  return <div className="cb-field cb-short">
    <label htmlFor={id}>{label}</label>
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
export function PhotoField({ value, set, used, target, path, name, removable }: { value: Photo | Cover | undefined; set: (photo: Photo | Picture | undefined) => { ok: boolean; message: string }; used: Set<string>; target: Target; path: Path; name: string; removable?: boolean }) {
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
    {chosen ? <div className="cb-field cb-short">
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
        // A document's address: the author can add their own Word or PDF file here.
        if (field.key === "href" && "pages" in value) return <DocumentField key={field.key} target={target} path={base} value={value as DocumentItem} label={field.label} help={field.help} />;
        return <Words key={field.key} target={target} path={path} value={at as string | undefined} label={field.label} optional={field.optional} help={field.help} />;
      case "number":
        return <Count key={field.key} target={target} path={path} value={at as number} label={field.label} min={field.min} max={field.max} />;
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
        const used = new Set(draft.course.lessons.flatMap(lesson => lesson.blocks.flatMap(entry => entry.block.kind === "image" ? [pictureAddress(entry.block.photo)] : [])));
        return <PhotoField key={field.key} target={target} path={path} value={at as Photo} used={used} name="Photograph"
          set={photo => { const r = edit({ type: "set", target, path, value: photo }); return { ok: r.ok, message: r.message }; }} />;
      }
      case "recording":
        return <RecordingField key={field.key} target={target} path={path} value={at as Recording} name={name} />;
      default: return field satisfies never;
    }
  })}</>;
}

type DocumentItem = { title: string; type: string; pages: number; href: string };

/**
 * Where a document is: an address on this site, or the author's own Word or PDF file, kept with the course. A PDF's
 * pages are counted; a Word document's are asked for.
 */
function DocumentField({ target, path, value, label, help }: { target: Target; path: Path; value: DocumentItem; label: string; help: string }) {
  const { files, edit, say } = useBuilder();
  const ownFile = isInFile(value.href) ? files[inFileName(value.href)] : undefined;
  const ownDocuments = Object.values(files).filter(file => FILE_TYPES[file.type]?.kind === "document");
  const id = useId();
  function chooseOwn(file: string) {
    const own = files[file];
    if (!own) return;
    void readKept(own.url, own.type).then(read => added({ ok: true, file, name: own.name, pages: read.pages }), () => say(`“${own.name}” could not be read. Add it again.`));
  }
  function added(file: Extract<Added, { ok: true }>) {
    const word = file.file.endsWith(".pdf") ? "PDF" : "Word";
    const title = isStarter(value.title) ? file.name.replace(/\.[^.]*$/, "") : value.title;
    const result = edit({ type: "set", target, path, value: { ...value, title, type: word, pages: file.pages || value.pages, href: inFileAddress(file.file) } });
    if (!result.ok) { say(result.message); return; }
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
