import type {ReactNode} from "react";
import {teachingFor, type Subject, type Teaching} from "@/lib/learning/teaching";
import styles from "./teaching-note.module.css";

// Keep learning support separate from verbatim sources, transcripts and policy.
export function TeachingNote({subject,guide=teachingFor(subject),compact=false,meaningShown=false,expanded=false,context,children}:{
  subject?:Subject; guide?:Teaching; compact?:boolean; meaningShown?:boolean; expanded?:boolean; context?:string; children?:ReactNode
}) {
  if(!guide) return null;
  const meaning=<p className={styles.meaning}>{guide.meaning}</p>;
  return <div className={styles.note} data-teaching="">
    {!compact && !meaningShown && meaning}
    <details open={expanded}>
      <summary>{context ?? (compact?"Meaning, example and application":"See an example and apply it")}</summary>
      {compact && meaning}
      <p><strong>Example</strong> · {guide.example}</p>
      <p><strong>In your work</strong> · {guide.apply}</p>
      <p><strong>What to look for</strong> · {guide.check}</p>
      {children}
    </details>
  </div>;
}
