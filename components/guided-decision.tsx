"use client";
import { useRef, useState } from "react";
import { AskForm } from "./ask-form";
import type { ReactNode } from "react";
import type { GuidedTask } from "@/lib/staff-scenarios";
export function GuidedDecision({ task, example, askQuestion, resources }: { task: GuidedTask; example: string; askQuestion?: string; resources?: ReactNode }) {
  const [step, setStep] = useState(0);
  const [notes, setNotes] = useState(["", "", ""]);
  const [copied, setCopied] = useState("");
  const [review, setReview] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const done = step === task.steps.length;
  const gap = notes.findIndex(n => !n.trim());
  const output = task.labels.map((label, i) => label + "\n" + (notes[i].trim() || "To confirm")).join("\n\n");
  function go(i: number) { setCopied(""); setStep(i); requestAnimationFrame(() => title.current?.focus()); }
  return <section className="guided-work">
    <p className="example"><strong>Practice example</strong> {example}</p>
    <p>Use the example or your own work. Leave out names and case details. Your notes stay on this page until you choose to send them to Ask.</p>
    {resources}
    <div className="guide-sheet"><h2 ref={title} tabIndex={-1}>{done ? task.output : task.labels[step]}</h2>
      {done ? <><div className="decision-note">{output}</div><p><strong>Next check</strong> {gap >= 0 ? task.steps[gap] : "Ask the person responsible to check the evidence and agree on the follow-up before acting."}</p><div className="guide-actions">
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(output); setCopied("Copied to clipboard."); } catch { setCopied("Select the note above and copy it."); } }}>Copy note</button>
        <button type="button" onClick={() => setReview("Review this " + task.output.toLowerCase().replace(/^an? /,"") + ". Identify one strength, one assumption to check and the next action.\n\n" + output)}>Prepare a question for Ask</button>
        <button type="button" onClick={() => { setReview(""); go(0); }}>Edit my note</button></div><p role="status">{copied}</p></>
      : <><p className="meta">Step {step + 1} of {task.steps.length}</p><label htmlFor="decision-note">{task.steps[step]}</label>
        <textarea id="decision-note" rows={4} maxLength={520} value={notes[step]} onChange={e => setNotes(notes.map((n,i) => i === step ? e.target.value : n))} />
        <div className="guide-actions">{step > 0 && <button type="button" onClick={() => go(step - 1)}>Back</button>}
        <button type="button" onClick={() => go(step + 1)}>{step === 2 ? "See my note" : "Continue"}</button>
        {!notes[step].trim() && <button type="button" onClick={() => go(step + 1)}>I don’t know yet</button>}</div></>}
    </div><details key={review} open={review ? true : undefined} className="decision-ask"><summary>{review ? "Review your question before sending" : "Ask for help with this decision"}</summary><AskForm key={review} compact workspace={Boolean(askQuestion)} initialQuestion={review || askQuestion || example} reviewBeforeSend decisionId={task.id} /></details>
  </section>;
}
