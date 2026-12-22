"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Block } from "@/lib/courses/schema";
import { makeBlocks, PASTE_KINDS, readPasted, type PasteKind } from "@/lib/courses/builder/paste";

export type Pasted = { blocks: Block[]; summary: string; pictures: string[] };

/**
 * A box to paste text into, and the kind of block to make of it. What it will make is shown before anything is added.
 * The formatting a word processor or web page copies (headings, lists) is read from the paste itself; typed or plain
 * text is read line by line.
 */
export function PasteBox({ onChange, kinds = true }: { onChange: (made: Pasted | null) => void; kinds?: boolean }) {
  const id = useId();
  const [pasted, setPasted] = useState<{ html?: string; text: string }>({ text: "" });
  const [kind, setKind] = useState<PasteKind>("text");
  const [note, setNote] = useState("");
  const made = useMemo(() => {
    if (!pasted.text.trim() && !pasted.html) return null;
    return makeBlocks(readPasted(pasted), kinds ? kind : "text");
  }, [pasted, kind, kinds]);
  // The dialog that holds the box hears what it will make.
  const tell = useRef(onChange);
  tell.current = onChange;
  useEffect(() => { tell.current(made && made.blocks.length ? made : null); }, [made]);

  async function fromClipboard() {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        if (item.types.includes("text/html")) {
          const html = await (await item.getType("text/html")).text();
          const text = item.types.includes("text/plain") ? await (await item.getType("text/plain")).text() : "";
          setPasted({ html, text: text || html.replace(/<[^>]+>/g, " ") }); setNote("Read from the clipboard.");
          return;
        }
      }
      setPasted({ text: await navigator.clipboard.readText() }); setNote("Read from the clipboard.");
    } catch {
      setNote("This browser did not let the page read the clipboard. Paste into the box instead: Ctrl+V, or Command+V on a Mac.");
    }
  }

  return <div className="cb-paste">
    <div className="cb-field">
      <label htmlFor={`${id}-text`}>Paste your text here</label>
      <textarea id={`${id}-text`} className="cb-words" rows={6} value={pasted.text} aria-describedby={`${id}-help`}
        onPaste={event => {
          const html = event.clipboardData.getData("text/html");
          const text = event.clipboardData.getData("text/plain");
          if (!html) return;
          // Headings and lists come with the formatting a word processor copies; the words are shown in the box.
          event.preventDefault();
          setPasted({ html, text }); setNote("Pasted with its headings and lists.");
        }}
        onChange={event => { setPasted({ text: event.target.value }); setNote(""); }} />
      <p className="cb-help" id={`${id}-help`}>Headings, paragraphs and lists are kept word for word. Pictures are not brought in: each is listed as a photograph to add.</p>
    </div>
    <p><button type="button" className="cb-small" onClick={() => void fromClipboard()}>Paste from the clipboard</button></p>
    {note ? <p className="cb-help">{note}</p> : null}
    {kinds ? <fieldset className="cb-list cb-paste-kinds">
      <legend>Make it into</legend>
      {PASTE_KINDS.map(option => <label key={option.kind} className="cb-choice-line">
        <input type="radio" name={`${id}-kind`} value={option.kind} checked={kind === option.kind} onChange={() => setKind(option.kind)} />
        <span>{option.name}</span>
      </label>)}
    </fieldset> : null}
    <div className="cb-paste-result" role="status" aria-live="polite">
      {made ? <>
        <p><strong>It will make:</strong> {made.summary}.</p>
        {made.pictures.length ? <p>{made.pictures.length === 1 ? "1 picture is" : `${made.pictures.length} pictures are`} not brought in{kinds && kind !== "text" ? "" : made.pictures.length === 1 ? ": a photograph block waits for it" : ": each has a photograph block waiting for it"}.{made.pictures.some(Boolean) ? ` ${made.pictures.filter(Boolean).map(alt => `“${alt}”`).join(", ")}.` : ""}</p> : null}
      </> : <p>Nothing pasted yet.</p>}
    </div>
  </div>;
}
