"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSharedDevice } from "@/components/use-workspace-storage";
import { downloadText } from "@/components/planning/files";
import { offerToJournal } from "@/lib/journal-handoff";
import { ideaBrief } from "@/lib/amplify/guides";
import styles from "./amplify-guide.module.css";

const LABELS = ["What are you noticing?", "Who could benefit, and what difference could it make?", "What would you like considered? (optional)"] as const;

/** "Shape an idea" on Ideas into practice: three questions make a brief to copy, download or keep in the journal. */
export function IdeaBrief() {
  const id = useId();
  const router = useRouter();
  const shared = useSharedDevice();
  const [values, setValues] = useState(["", "", ""]);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [manualCopy, setManualCopy] = useState(false);

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing = values.slice(0, 2).findIndex(value => !value.trim());
    if (missing >= 0) {
      const input = document.getElementById(`${id}-${missing}`) as HTMLTextAreaElement | null;
      input?.setCustomValidity("Please add a few words."); input?.reportValidity();
      return;
    }
    setDraft(ideaBrief(values[0], values[1], values[2])); setNotice(""); setManualCopy(false);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(draft); setManualCopy(false); setNotice("Copied."); }
    catch { setManualCopy(true); setNotice("Copy is unavailable here. Select the complete draft below to copy it, or try downloading it. Your draft is still here."); }
  }
  function download() {
    try { downloadText(draft, "amplify-idea.txt"); setManualCopy(false); setNotice("Download requested. Check your downloads for the text file."); }
    catch { setManualCopy(true); setNotice("The download could not start. Select the complete draft below to copy it, or try again. Your draft is still here."); }
  }
  function journal() {
    if (offerToJournal({ kind: "draft", title: "An idea to explore", text: draft, from: { title: "Ideas into practice", href: "/one-dsd/amplify/ideas" } })) router.push("/journal");
    else setNotice("Your brief could not be carried to your journal. Copy or download it instead.");
  }

  return <section className={styles.tool} aria-labelledby={`${id}-title`} id="idea-tool">
    <h2 id={`${id}-title`}>Shape an idea</h2>
    <p>A few thoughts are enough to begin. You can refine the wording before sharing.</p>
    <form onSubmit={create} noValidate>
      {LABELS.map((label, index) => <div key={label}>
        <label htmlFor={`${id}-${index}`}>{label}</label>
        <textarea id={`${id}-${index}`} required={index < 2} maxLength={2000} rows={3} value={values[index]} onChange={event => { event.target.setCustomValidity(""); const value = event.target.value; setValues(current => current.map((item, i) => i === index ? value : item)); setDraft(""); }} />
      </div>)}
      <p className="meta">Your draft stays on this page until you copy it, download it or keep it in your journal. Leave out private case or personnel details.</p>
      <button type="submit" className="button">Create my brief</button>
    </form>
    {draft ? <div className={styles.draft} data-private="">
      <h3>Your draft</h3>
      <pre>{draft}</pre>
      <div className={styles.actions}>
        <button type="button" className="button" onClick={() => void copy()}>Copy draft</button>
        <button type="button" className="button secondary" onClick={download}>Download draft</button>
        {shared ? null : <button type="button" className="button secondary" onClick={journal}>Keep in my journal</button>}
      </div>
      <p role="status">{notice}</p>
      {manualCopy ? <div><label htmlFor={`${id}-copy`}>Copy your complete draft</label><textarea id={`${id}-copy`} readOnly rows={12} value={draft} onFocus={event => event.currentTarget.select()} /></div> : null}
    </div> : null}
  </section>;
}
