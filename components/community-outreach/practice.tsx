"use client";

import { useId, useState } from "react";
import styles from "@/app/community-outreach/hub.module.css";

/** A practice situation whose reasoning opens on request. */
export function OutreachPractice({ question, response }: { question: string; response: string }) {
  const [open, setOpen] = useState(false);
  const key = useId();
  return <div className={styles.practice}>
    <p>{question}</p>
    <button type="button" className={styles.secondary} aria-expanded={open} aria-controls={key} onClick={() => setOpen(value => !value)}>{open ? "Close the reflection" : "Explore the reasoning"}</button>
    <div id={key} hidden={!open}><p>{response}</p></div>
  </div>;
}
