"use client";
import { useEffect, useState } from "react";
import { useWorkspaceStorage } from "@/components/use-workspace-storage";
import { PROGRESS_KEY, readProgress } from "@/lib/clas-curriculum/storage";
import { downloadText } from "./download";

/** A button that offers a prepared text file (the working-notes companion, a job aid). */
export function TextDownload({ fileName, text, label, className }: { fileName: string; text: string; label: string; className?: string }) {
  return <button type="button" className={className} onClick={() => downloadText(fileName, text)}>{label}</button>;
}

/** Print and .txt download for a job aid; the text is prepared on the server and passed in. */
export function JobAidActions({ fileName, text }: { fileName: string; text: string }) {
  return <div className="clas-job-aid-actions">
    <button type="button" onClick={() => downloadText(fileName, text)}>Download as .txt</button>
    <button type="button" className="clas-study-secondary" onClick={() => window.print()}>Print this page</button>
  </div>;
}

/** Copies the collection's address. */
export function ShareClasCollection() {
  const [message, setMessage] = useState("");
  async function copyLink() {
    const url = new URL("/learn/clas/collection", window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Collection link copied.");
    } catch {
      setMessage(`Copy this collection link: ${url}`);
    }
  }
  return <section aria-labelledby="share-collection">
    <h2 id="share-collection">Share the collection</h2>
    <button type="button" onClick={() => void copyLink()}>Copy collection link</button>
    <p role="status" aria-live="polite">{message}</p>
  </section>;
}

/** " · Marked complete" after a part the reader has finished, read from this browser after the page loads. */
export function CompletedMark({ id, ids, text = " · Marked complete", storageKey = PROGRESS_KEY, paragraph = false }: { id: string; ids: string[]; text?: string; storageKey?: string; paragraph?: boolean }) {
  const storage = useWorkspaceStorage("local");
  const [done, setDone] = useState(false);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(storage.getItem(storageKey) || "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDone(Array.isArray(saved) && saved.includes(id) && ids.includes(id));
    } catch { setDone(false); }
  }, [id, ids, storage, storageKey]);
  if (!done) return null;
  return paragraph ? <p>{text}</p> : <>{text}</>;
}

/** "Your next step": mark the lesson complete in this browser, then go on. */
export function MarkComplete({ id, ids, storageKey = PROGRESS_KEY }: { id: string; ids: string[]; storageKey?: string }) {
  const storage = useWorkspaceStorage("local");
  const [completed, setCompleted] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(storage.getItem(storageKey) || "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCompleted(storageKey === PROGRESS_KEY ? readProgress(storage, ids) : Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string" && ids.includes(item)) : []);
    } catch { setMessage("Progress cannot be remembered in this browser. You can still use every lesson."); }
  }, [ids, storage, storageKey]);
  function complete() {
    const next = [...new Set([...completed, id])];
    setCompleted(next);
    try {
      storage.setItem(storageKey, JSON.stringify(next));
      setMessage(storage.shared ? "Marked complete for this visit." : "Marked complete on this browser.");
    } catch { setMessage("Marked complete for this visit. This browser could not remember your progress."); }
  }
  return <>
    <button type="button" onClick={complete}>{completed.includes(id) ? "Marked complete" : "Mark this lesson complete"}</button>
    <p role="status">{message}</p>
  </>;
}
