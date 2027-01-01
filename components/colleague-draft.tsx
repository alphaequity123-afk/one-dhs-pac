"use client";

import { useId, useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};

type Props = { title: string; fields: [string, string][] };

export function ColleagueDraft({ title, fields }: Props) {
  const id = useId();
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [notes, setNotes] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const parts = fields.flatMap(([label], i) => {
    const text = notes[i]?.trim();
    return text ? [label + "\n" + text] : [];
  });

  function save() {
    if (!parts.length) {
      setMessage("Write a few words in any box to save a draft.");
      return;
    }
    const text = [title, ...parts].join("\n\n") + "\n";
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 15000);
    setMessage("Your text file is ready. You decide whether to share it.");
  }

  return <section className="colleague-draft" data-private="" aria-labelledby={id}>
    <h2 id={id}>{title}</h2>
    <p>Use any of the prompts. Leave out names and private details. Nothing here is sent. Save a copy before you leave if you’d like to keep it.</p>
    {fields.map(([label, hint], i) => (
      <div key={label} className="colleague-field">
        <label htmlFor={id + i}>{label}</label>
        <span id={id + "tip" + i}>{hint}</span>
        <textarea autoComplete="off" rows={3} id={id + i} aria-describedby={id + "tip" + i}
          value={notes[i] ?? ""} onChange={e => {
            const values = notes.slice();
            values[i] = e.target.value;
            setNotes(values);
            setMessage("");
          }}/>
      </div>
    ))}
    <button type="button" className="colleague-action" disabled={!ready} onClick={save}>Save a copy</button>
    <p role="status">{message}</p>
  </section>;
}
