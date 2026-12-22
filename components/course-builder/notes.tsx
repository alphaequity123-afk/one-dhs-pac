"use client";

import { useId, useState } from "react";
import type { Draft, Note } from "@/lib/courses/builder/draft";
import { kindEntry } from "@/lib/courses/builder/kinds";
import { allNotes, newNoteId, type Placed } from "@/lib/courses/builder/notes";
import { focusSoon, useBuilder } from "./context";

const when = (time: number) => new Date(time).toLocaleString([], { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

/** Where a note is, as an author reads it: "Lesson 2, Title" or "Lesson 2, Title: block 3, Sorting". */
export function placeName(draft: Draft, lesson: string, block?: string): string {
  const at = draft.course.lessons.findIndex(item => item.id === lesson);
  if (at < 0) return "A lesson the course no longer has";
  const name = `Lesson ${at + 1}, ${draft.course.lessons[at].title}`;
  if (!block) return name;
  const blocks = draft.course.lessons[at].blocks;
  const b = blocks.findIndex(entry => entry.key === block);
  return b < 0 ? name : `${name}: block ${b + 1}, ${kindEntry(blocks[b].block.kind).name}`;
}

/** One note, with Resolve or Reopen. */
function NoteItem({ note, place }: { note: Note; place: string }) {
  const { edit, say } = useBuilder();
  const id = useId();
  return <li className="cb-note-item" data-note={note.id} data-resolved={note.resolved ? "" : undefined} aria-labelledby={`${id}-who`}>
    <p className="cb-note-who" id={`${id}-who`}>{note.by ?? "A note"}<span className="cb-help">, {when(note.time)}{note.resolved ? ", resolved" : ""}</span></p>
    {note.was ? <p className="cb-help">{note.was}</p> : null}
    <p className="cb-note-text">{note.text}</p>
    <div className="cb-row">
      <button type="button" className="cb-small" data-tool={note.resolved ? "reopen" : "resolve"} aria-label={`${note.resolved ? "Reopen" : "Resolve"}: note on ${place}`} onClick={() => {
        const result = edit({ type: "resolveNote", id: note.id, resolved: !note.resolved });
        say(result.ok ? `Note ${note.resolved ? "reopened" : "resolved"}: ${place}.` : result.message);
        if (result.ok) focusSoon(`[data-note="${CSS.escape(note.id)}"] [data-tool="${note.resolved ? "resolve" : "reopen"}"]`);
      }}>{note.resolved ? "Reopen" : "Resolve"}</button>
      <button type="button" className="cb-small" data-tool="remove-note" aria-label={`Remove: note on ${place}`} onClick={event => {
        // The note and this button go: focus moves to the next note in the same list, or the one before it, or the
        // list's own place (the box for a new note, or the place's Go to).
        const item = event.currentTarget.closest("li"), list = item?.parentElement;
        const near = (item?.nextElementSibling ?? item?.previousElementSibling) as HTMLElement | null;
        const result = edit({ type: "removeNote", id: note.id });
        say(result.ok ? `Note removed: ${place}. Undo brings it back.` : result.message);
        if (!result.ok) return;
        const next = near?.dataset.note ? `[data-note="${CSS.escape(near.dataset.note)}"] [data-tool="remove-note"]` : "";
        const holder = list?.closest("[data-notes-for], .cb-note-place");
        const fallback = holder?.matches("[data-notes-for]") ? `[data-notes-for="${CSS.escape(holder.getAttribute("data-notes-for") ?? "")}"] textarea` : "";
        focusSoon(...[next, fallback, "[data-notes-view] h2"].filter(Boolean));
      }}>Remove</button>
    </div>
  </li>;
}

/**
 * Notes for authors on one lesson or block: how many are open, and, when opened, each note and a box to add one.
 * Notes are kept beside the course and never reach learners.
 */
export function NotesFor({ lesson, block, place, reviewer, opened = false }: { lesson: string; block?: string; place: string; reviewer?: string; opened?: boolean }) {
  const { draft, edit, say } = useBuilder();
  const [open, setOpen] = useState(opened);
  const [text, setText] = useState("");
  const id = useId();
  const owner = draft.course.lessons.find(item => item.id === lesson);
  const notes = (block ? owner?.blocks.find(entry => entry.key === block)?.notes : owner?.notes) ?? [];
  const waiting = notes.filter(item => !item.resolved).length;
  function add() {
    if (!text.trim()) { say("Write the note first."); focusSoon(`[id="${id}-text"]`); return; }
    const note: Note = { id: newNoteId(), text: text.trim(), time: Date.now(), ...(reviewer ? { by: reviewer } : {}) };
    const result = edit({ type: "addNotes", notes: [{ lesson, ...(block ? { block } : {}), note }] });
    say(result.ok ? `Note added: ${place}.` : result.message);
    if (result.ok) { setText(""); focusSoon(`[id="${id}-text"]`); }
  }
  return <div className="cb-notes-for" data-notes-for={block ?? lesson}>
    <button type="button" className="cb-small" aria-expanded={open} aria-controls={open ? `${id}-panel` : undefined} data-tool="notes" onClick={() => setOpen(!open)}>
      Notes for authors{notes.length ? ` (${waiting} open${notes.length > waiting ? `, ${notes.length - waiting} resolved` : ""})` : ""}<span className="cb-visually-hidden">: {place}</span>
    </button>
    {open ? <div id={`${id}-panel`} className="cb-notes-panel">
      {notes.length ? <ul className="cb-note-list">{notes.map(item => <NoteItem key={item.id} note={item} place={place} />)}</ul> : null}
      <div className="cb-field">
        <label htmlFor={`${id}-text`}>New note<span className="cb-visually-hidden"> on {place}</span></label>
        <textarea id={`${id}-text`} className="cb-words" rows={2} value={text} onChange={event => setText(event.target.value)} aria-describedby={`${id}-help`} />
        <p className="cb-help" id={`${id}-help`}>For the people writing the course. Notes stay in the course file and never reach learners.</p>
      </div>
      <button type="button" className="cb-small cb-strong" data-tool="add-note" aria-label={`Add the note: ${place}`} onClick={add}>Add the note</button>
    </div> : null}
  </div>;
}

/** Every note in the course, open ones first, by lesson and block, each with Go to. */
export function NotesView({ review, reviewer, status, onGo, onReviewCopy, onBringIn }: {
  review: boolean; reviewer: string; status: string; onGo: (lesson: string, block?: string) => void; onReviewCopy: () => void; onBringIn: (file: File) => void;
}) {
  const { draft, edit } = useBuilder();
  const id = useId();
  const notes = allNotes(draft);
  const open = notes.filter(item => !item.note.resolved), done = notes.filter(item => item.note.resolved);
  const group = (items: Placed[], title: string, key: string) => {
    const places = [...new Map(items.map(item => [`${item.lesson}/${item.block ?? ""}`, item])).values()];
    return <section aria-labelledby={`${id}-${key}`}>
      <h3 id={`${id}-${key}`}>{title} ({items.length})</h3>
      {items.length ? places.map(first => {
        const place = placeName(draft, first.lesson, first.block);
        return <section key={`${first.lesson}/${first.block ?? ""}`} className="cb-note-place" aria-label={place}>
          <div className="cb-row">
            <h4>{place}</h4>
            <button type="button" className="cb-small" aria-label={`Go to ${place}`} onClick={() => onGo(first.lesson, first.block)}>Go to</button>
          </div>
          <ul className="cb-note-list">{items.filter(item => item.lesson === first.lesson && item.block === first.block).map(item => <NoteItem key={item.note.id} note={item.note} place={place} />)}</ul>
        </section>;
      }) : <p>None.</p>}
    </section>;
  };
  return <section className="cb-notes" aria-labelledby={`${id}-title`} data-notes-view="">
    <h2 id={`${id}-title`} tabIndex={-1}>Notes for authors</h2>
    <p>Notes are for the people writing the course: questions, things to check, ideas. They are kept in the course file, beside the course, and never reach learners. The web copy and the TrainLink file leave them out.</p>
    {review ? <div className="cb-field">
      <label htmlFor={`${id}-name`}>Name shown on your notes<span className="cb-optional"> (optional)</span></label>
      <input id={`${id}-name`} type="text" className="cb-words" value={reviewer} onChange={event => { edit({ type: "reviewName", name: event.target.value }); }} aria-describedby={`${id}-name-help`} />
      <p className="cb-help" id={`${id}-name-help`}>Shown beside each note you add from now on, so the authors know who wrote it.</p>
    </div> : null}
    {group(open, "Open notes", "open")}
    {group(done, "Resolved notes", "done")}
    <section aria-labelledby={`${id}-review`}>
      <h3 id={`${id}-review`}>{review ? "Send your notes back" : "Ask for a review"}</h3>
      {review
        ? <p>This is a copy for review. Its words stay as they are; add notes on any lesson or block, then download the course file and send it back. The authors bring your notes into their course.</p>
        : <>
          <p>A copy for review opens in the course builder with its words fixed. A reviewer can read it, preview it, see the checks, and add notes. When they send it back, bring in their notes here.</p>
          <div className="cb-row">
            <button type="button" className="cb-small cb-strong" onClick={onReviewCopy}>Download a copy for review</button>
            <label className="cb-small cb-file">Bring in notes from a returned copy<input type="file" accept=".json,application/json" className="cb-visually-hidden" onChange={event => { const file = event.target.files?.[0]; if (file) onBringIn(file); event.target.value = ""; }} /></label>
          </div>
        </>}
    </section>
    <p className="cb-status" role="status" aria-live="polite">{status}</p>
    {!notes.length && !review ? <p className="cb-help">To add a note, open a lesson and choose Notes for authors on the lesson or on a block.</p> : null}
  </section>;
}
