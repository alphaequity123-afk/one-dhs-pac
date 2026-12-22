"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MediaFailure } from "@/components/media-failure";
import type { Media, Place } from "@/lib/courses/builder/checks";
import { FILE_TYPES, inFileAddress, sizeOf, type FileKind } from "@/lib/courses/builder/in-file";
import { ACCEPT, sizeNote } from "@/lib/courses/builder/prepare";
import type { KeptFile } from "@/lib/courses/builder/store";
import { useBuilder, type Added, type OwnFile } from "./context";
import { useDialog } from "./dialogs";

const WORDS: Record<FileKind, string> = { picture: "photograph", recording: "recording", document: "file" };

/**
 * "Add your own photograph", "Add your own recording", "Add your own file": a button that opens the computer's files.
 * The label is the button, so the words a person sees are the words a screen reader says. What happened is said in
 * the status line.
 */
export function OwnFileInput({ kind, label, onAdded, extra }: { kind: FileKind; label: string; onAdded: (added: Extract<Added, { ok: true }>) => void; extra?: string }) {
  const { addOwn, say } = useBuilder();
  const [busy, setBusy] = useState(false);
  async function chosen(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    say(`Readying “${file.name}”…`);
    try {
      const added = await addOwn(file, kind);
      if (added.ok) onAdded(added); else say(added.message);
    } finally { setBusy(false); }
  }
  // While a file is readied the field stays where it is, so keyboard focus stays on it; a second choice waits (`busy`).
  return <label className="cb-small cb-file" aria-busy={busy || undefined}>
    {busy ? `Readying the ${WORDS[kind]}…` : label}{extra ? <span className="cb-visually-hidden"> {extra}</span> : null}
    <input type="file" accept={ACCEPT[kind]} className="cb-visually-hidden" aria-disabled={busy || undefined}
      onClick={event => { if (busy) event.preventDefault(); }}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; void chosen(file); }} />
  </label>;
}

/**
 * A photograph is placed with its description: this dialog asks for it, and places the photograph only once there are
 * words. A photograph that takes the place of another keeps the description it had, for the author to check.
 */
export function DescribePhoto({ photo, before, onPlace, onCancel }: { photo: { file: string; name: string } | null; before?: string; onPlace: (alt: string) => void; onCancel: () => void }) {
  const { files } = useBuilder();
  // Every photograph field has this dialog, so each has ids of its own.
  const id = useId();
  const words = useRef<HTMLTextAreaElement>(null);
  const { dialog, giveBack } = useDialog(Boolean(photo), "textarea");
  // Whoever shows this dialog gives it a key for each photograph, so the words start afresh for each one.
  const [text, setText] = useState(before ?? "");
  const [problem, setProblem] = useState("");
  const placed = useRef(false);
  function place() {
    if (!text.trim()) { setProblem("Write a description first. The photograph is placed with it."); words.current?.focus(); return; }
    placed.current = true;
    onPlace(text.trim());
    dialog.current?.close();
  }
  return <dialog ref={dialog} className="cb-dialog" aria-labelledby={`${id}-title`} onClose={() => { if (!placed.current) { giveBack(); onCancel(); } placed.current = false; }}>
    <h2 id={`${id}-title`}>Describe the photograph</h2>
    {photo && files[photo.file] ? <img className="cb-photo-now" src={files[photo.file].url} alt="" /> : null}
    <div className="cb-field">
      <label htmlFor={`${id}-words`}>Description of the photograph, for people who cannot see it</label>
      <textarea id={`${id}-words`} ref={words} rows={3} value={text} aria-describedby={`${id}-help ${id}-problem`} aria-invalid={problem ? true : undefined}
        onChange={event => { setText(event.target.value); setProblem(""); }} />
      <p className="cb-help" id={`${id}-help`}>Write a description of the photograph for people who cannot see it.{before ? " It keeps the description of the photograph it replaces; check that it still fits." : ""}</p>
      <p className="cb-problem" id={`${id}-problem`} role="alert">{problem}</p>
    </div>
    <div className="cb-row">
      <button type="button" className="cb-small cb-strong" onClick={place}>Place the photograph</button>
      <button type="button" className="cb-small" onClick={() => dialog.current?.close()}>Do not place it</button>
    </div>
  </dialog>;
}

const kindOf = (type: string) => FILE_TYPES[type]?.kind;
const labelOf = (type: string) => FILE_TYPES[type]?.label ?? type;

/** A small picture of a file: the photograph itself, or what kind of file it is. */
function Preview({ type, url, name }: { type: string; url: string; name: string }) {
  if (kindOf(type) === "picture") return <img className="cb-file-picture" src={url} alt="" loading="lazy" />;
  if (kindOf(type) === "recording") return <MediaFailure message={`“${name}” could not be played here. Try again, or replace it.`}><audio className="cb-file-audio" controls preload="none" src={url} aria-label={`Listen to ${name}`} /></MediaFailure>;
  return <span className="cb-file-kind" aria-hidden="true">{FILE_TYPES[type]?.ending.toUpperCase()}</span>;
}

function Uses({ places, name, onGo }: { places: Place[]; name: string; onGo: (place: Place) => void }) {
  return <ul className="cb-uses">{places.map((place, i) => <li key={i}>
    <span>{place.where}</span>
    <button type="button" className="cb-small" onClick={() => onGo(place)}>Go to<span className="cb-visually-hidden"> {place.where}, where {name} is used</span></button>
  </li>)}</ul>;
}

export type FilesProps = {
  media: Media;
  places: Map<string, Place[]>;
  /** The files kept versions of the course use. Null while they are not known: then no file is offered for removal. */
  inVersions: Set<string> | null;
  /** Files Undo or Redo can bring back while the page is open: not offered for removal. */
  inHistory: Set<string>;
  /** True where files are kept only while the application is open. */
  visit: boolean;
  others: { course: string; title: string; items: KeptFile[] }[];
  status: string;
  onGo: (place: Place) => void;
  onReplace: (file: string, added: Extract<Added, { ok: true }>) => void;
  onRemove: (file: OwnFile) => void;
  onRemoveUnused: (files: OwnFile[]) => void;
  onUse: (item: KeptFile) => void;
};

/**
 * Files: the photographs, recordings and documents the course keeps inside itself, with where each is used; the
 * program's own photographs; and files kept with the author's other courses, which can be used here too.
 */
export function FilesView({ media, places, inVersions, inHistory, visit, others, status, onGo, onReplace, onRemove, onRemoveUnused, onUse }: FilesProps) {
  const { files } = useBuilder();
  const id = useId();
  const own = Object.values(files).sort((a, b) => a.name.localeCompare(b.name));
  const total = own.reduce((sum, file) => sum + file.size, 0);
  // A file is unused only when the kept versions of this course have been listed and none of them uses it.
  const unused = inVersions ? own.filter(file => !places.has(inFileAddress(file.file)) && !inVersions.has(file.file) && !inHistory.has(file.file)) : [];
  const note = sizeNote(total);
  const prints = new Set(own.map(file => file.file));
  return <section className="cb-files" aria-labelledby="cb-files-title">
    <h2 id="cb-files-title">Files</h2>
    <p className="cb-help">The photographs, recordings and documents this course uses. {visit
      ? "Files you add are kept only while Course Builder is open. Download the course file to keep them: it holds them with the course."
      : "Files you add are kept with the course on this computer, and in the course file you download."}</p>
    <p className="cb-status" role="status" aria-live="polite">{status}</p>

    <section aria-labelledby={`${id}-own`} className="cb-files-part">
      <h3 id={`${id}-own`}>In this course</h3>
      <p>{own.length ? `${own.length} ${own.length === 1 ? "file" : "files"}, ${sizeOf(total)} in all.` : "No files of your own yet. Add a photograph, a recording or a document where a block asks for one."}</p>
      {note ? <p className="cb-note">{note}</p> : null}
      {unused.length ? <p><button type="button" className="cb-small" onClick={() => onRemoveUnused(unused)}>Remove unused files<span className="cb-visually-hidden">: {unused.map(file => file.name).join(", ")}</span></button></p> : null}
      <ul className="cb-file-list">
        {own.map(file => {
          const used = places.get(inFileAddress(file.file)) ?? [];
          const kind = kindOf(file.type) ?? "document";
          return <li key={file.file} id={`cb-file-${file.file}`} tabIndex={-1} className="cb-file-item">
            <div className="cb-file-look"><Preview type={file.type} url={file.url} name={file.name} /></div>
            <div className="cb-file-facts">
              <h4>{file.name}</h4>
              <p className="cb-help">{labelOf(file.type)}, {sizeOf(file.size)}</p>
              {used.length ? <Uses places={used} name={file.name} onGo={onGo} />
                : <p>{!inVersions ? "Nothing in the course uses it now. Course Builder has not been able to read the course’s kept versions yet, so it cannot tell whether one of them uses it: it stays." : inVersions.has(file.file) ? "A kept version of this course uses it." : inHistory.has(file.file) ? "Nothing in the course uses it now. Undo can bring back a place that used it, so it stays while this page is open." : "Nothing in the course uses it."}</p>}
              <div className="cb-row">
                {used.length ? <OwnFileInput kind={kind} label="Replace" extra={file.name} onAdded={added => onReplace(file.file, added)} /> : null}
                {!used.length && inVersions && !inVersions.has(file.file) && !inHistory.has(file.file) ? <button type="button" className="cb-small" onClick={() => onRemove(file)}>Remove<span className="cb-visually-hidden"> {file.name}</span></button> : null}
              </div>
            </div>
          </li>;
        })}
      </ul>
    </section>

    <section aria-labelledby={`${id}-program`} className="cb-files-part">
      <h3 id={`${id}-program`}>Program photographs</h3>
      <p className="cb-help">The photographs already in the application. Choose one in a Photograph block or for the cover.</p>
      <ul className="cb-file-list cb-file-grid">
        {media.photos.map(photo => {
          const name = photo.base.split("/").pop()!;
          const used = places.get(photo.base) ?? [];
          return <li key={photo.base} className="cb-file-item">
            <div className="cb-file-look"><img className="cb-file-picture" src={`${photo.base}-960.webp`} alt="" loading="lazy" /></div>
            <div className="cb-file-facts">
              <h4>{name}</h4>
              {used.length ? <Uses places={used} name={name} onGo={onGo} /> : <p className="cb-help">Not used in this course.</p>}
            </div>
          </li>;
        })}
      </ul>
    </section>

    <section aria-labelledby={`${id}-others`} className="cb-files-part">
      <h3 id={`${id}-others`}>From your other courses</h3>
      {others.some(course => course.items.length) ? others.filter(course => course.items.length).map(course => <section key={course.course} aria-labelledby={`${id}-${course.course}`}>
        <h4 id={`${id}-${course.course}`}>{course.title}</h4>
        <ul className="cb-file-list">
          {course.items.map(item => {
            const here = prints.has(item.file);
            return <li key={item.file} className="cb-file-item">
              <div className="cb-file-look"><OtherPreview item={item} /></div>
              <div className="cb-file-facts">
                <h5>{item.name}</h5>
                <p className="cb-help">{labelOf(item.type)}, {sizeOf(item.data.size)}</p>
                {here ? <p>Already in this course.</p>
                  : <button type="button" className="cb-small" onClick={() => onUse(item)}>Use in this course<span className="cb-visually-hidden">: {item.name}</span></button>}
              </div>
            </li>;
          })}
        </ul>
      </section>) : <p className="cb-help">Files you add to your other courses are listed here, to use in this one too.</p>}
    </section>
  </section>;
}

/** A file from another course: a picture of it once it is on screen, made from its kept bytes. */
function OtherPreview({ item }: { item: KeptFile }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (kindOf(item.type) !== "picture") return;
    const made = URL.createObjectURL(item.data);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [item]);
  if (url) return <img className="cb-file-picture" src={url} alt="" loading="lazy" />;
  return <span className="cb-file-kind" aria-hidden="true">{FILE_TYPES[item.type]?.ending.toUpperCase()}</span>;
}
