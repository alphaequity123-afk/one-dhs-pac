"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};

export function ClubInvitation({ text }: { text: string }) {
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState("");
  const ready = useSyncExternalStore(subscribe, () => true, () => false);

  async function copy() {
    const area = field.current;
    if (!area) return;
    if (!area.value.trim()) {
      setMessage("Write an invitation before copying it.");
      area.focus();
      return;
    }
    try {
      await navigator.clipboard.writeText(area.value);
      setMessage("Copied. You choose where to share it.");
    } catch {
      area.focus();
      area.select();
      setMessage("Your invitation is selected. Use the copy command on your device.");
    }
  }

  return <section data-private="" className="colleague-draft">
    <h2><label htmlFor={id}>Invite colleagues</label></h2>
    <p id={id + "-help"}>Edit the details in brackets. Nothing here is sent. Copy your invitation before you leave.</p>
    <div className="colleague-field">
      <textarea id={id} ref={field} rows={13} defaultValue={text} autoComplete="off"
        aria-describedby={id + "-help"} onChange={() => setMessage("")}/>
    </div>
    <button className="colleague-action" type="button" disabled={!ready} onClick={copy}>Copy invitation</button>
    <p role="status">{message}</p>
  </section>;
}
