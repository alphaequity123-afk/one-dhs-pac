"use client";
import { useEffect, useState } from "react";
import { useWorkspaceStorage } from "@/components/use-workspace-storage";
import { assemblePlan, planText, type PlanModule } from "@/lib/clas-curriculum/curriculum";
import { clearNotes, readAllNotes, readNote, writeNote } from "@/lib/clas-curriculum/storage";
import { downloadText } from "./download";

export const NOTE_ADVICE = "Download your note if you want a copy to keep. Do not include names, case details or other private information.";

/** The lesson's working note, kept in this browser under one key per part, with a clear-all control. */
export function WorkingNote({ moduleId, title, prompt, allModuleIds }: { moduleId: string; title: string; prompt: string; allModuleIds: string[] }) {
  const storage = useWorkspaceStorage("local");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [confirming, setConfirming] = useState(false);

  // Browser storage is unavailable during server rendering; show the saved note after hydration.
  useEffect(() => {
    const saved = readNote(storage, moduleId);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNote(saved);
    if (saved) setStatus("Your earlier note for this part is shown from this browser profile.");
  }, [moduleId, storage]);

  function update(text: string) {
    setNote(text);
    const kept = writeNote(storage, moduleId, text);
    setStatus(!kept ? "This browser could not keep the note. Download it if you want to keep a copy." : storage.shared ? "Kept for this visit. Download it if you want to keep a copy." : "Saved in this browser profile.");
    window.dispatchEvent(new Event("clas-notes-changed"));
  }
  function clearAll() {
    const cleared = clearNotes(storage, allModuleIds);
    setNote("");
    setConfirming(false);
    setStatus(cleared ? "Your notes for the nine parts have been removed from this browser profile. Downloaded or printed copies are unchanged." : "This browser could not remove the notes.");
    window.dispatchEvent(new Event("clas-notes-changed"));
  }
  return <div className="clas-note">
    <label htmlFor="reflection">Your working note for this part (optional)</label>
    <textarea id="reflection" rows={6} value={note} onChange={event => update(event.target.value)} aria-describedby="note-advice" />
    <p id="note-advice">{NOTE_ADVICE}</p>
    <p role="status">{status}</p>
    <button type="button" onClick={() => downloadText(`CLAS-part-${moduleId}-notes.txt`, `${title}\n\n${prompt}\n\n${note}`)}>Download my note</button>
    {!confirming
      ? <button type="button" className="clas-study-secondary" onClick={() => setConfirming(true)}>Clear my notes in this browser</button>
      : <span className="clas-note-confirm" role="group" aria-label="Confirm clearing notes">
        <span>Remove your notes for all nine parts from this browser profile? This cannot be undone. Downloaded or printed copies will remain.</span>
        <button type="button" onClick={clearAll}>Yes, clear all my notes</button>
        <button type="button" className="clas-study-secondary" onClick={() => setConfirming(false)}>Keep my notes</button>
      </span>}
  </div>;
}

/**
 * Part 9 assembles the nine working notes into the learner's improvement plan, with each lesson's reflection prompt as
 * a heading. Downloadable as .txt and printable on its own.
 */
export function ImprovementPlan({ curriculumTitle, modules }: { curriculumTitle: string; modules: PlanModule[] }) {
  const storage = useWorkspaceStorage("local");
  const [notes, setNotes] = useState<Record<string, string>>({});
  useEffect(() => {
    const ids = modules.map(module => module.id);
    const refresh = () => setNotes(readAllNotes(storage, ids));
    refresh();
    window.addEventListener("clas-notes-changed", refresh);
    return () => window.removeEventListener("clas-notes-changed", refresh);
  }, [modules, storage]);
  const sections = assemblePlan(modules, notes);
  const written = sections.filter(section => section.note).length;
  function print() {
    const root = document.querySelector(".clas-study");
    root?.setAttribute("data-print", "plan");
    const done = () => root?.removeAttribute("data-print");
    window.addEventListener("afterprint", done, { once: true });
    window.print();
    setTimeout(done, 2000);
  }
  return <section className="clas-plan" aria-labelledby="plan">
    <h2 id="plan">Your improvement plan</h2>
    <p>This plan is assembled from the working notes saved in this browser profile for the nine parts ({written} of {modules.length} parts have a note). Each heading is the lesson&apos;s prompt. Edit any part&apos;s note on its own page; the plan updates when you return.</p>
    <div className="clas-plan-actions">
      <button type="button" onClick={() => downloadText("CLAS-my-improvement-plan.txt", planText(curriculumTitle, sections))}>Download my plan (.txt)</button>
      <button type="button" className="clas-study-secondary" onClick={print}>Print my plan</button>
    </div>
    <div className="clas-plan-body">
      <p className="clas-plan-title">{curriculumTitle}: my improvement plan</p>
      {sections.map(section => <article key={section.id}>
        <h3>Part {section.part}: {section.title}</h3>
        <p className="clas-plan-prompt">{section.prompt}</p>
        {section.note ? <p className="clas-plan-note">{section.note}</p> : <p className="clas-plan-empty">No note yet. <a href={`/learn/clas/curriculum/${section.id}#apply`}>Add one on Part {section.part}</a>.</p>}
      </article>)}
      <article><h3>Follow-up</h3><p>Voluntary follow-up date: ______. What changed? What evidence do I have? What remains?</p></article>
    </div>
  </section>;
}
