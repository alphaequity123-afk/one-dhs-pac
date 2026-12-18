"use client";
import { useRef, useState } from "react";
import { AskForm } from "./ask-form";
import { useFlowStep } from "./use-flow-step";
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
  // The completed note exists only in this visit. Return to its last prompt instead of an empty note.
  const prompt = Math.min(step, task.steps.length - 1);
  useFlowStep({
    kind: "scenario", position: [prompt], detail: `${task.output} · ${task.labels[prompt]}`,
    restore(position) {
      const [i] = position;
      if (position.length === 1 && Number.isInteger(i) && i >= 0 && i < task.steps.length) go(i);
    },
  });
  return <section className="guided-work">
    <p className="example">Imagine this situation. {example}</p>
    <p>Try the example or think of a decision from your work. Leave out names and case details. Your notes stay here unless you send them to Ask.</p>
    {resources}
    <div className="guide-sheet"><h2 ref={title} tabIndex={-1}>{done ? task.output : task.labels[step]}</h2>
      {done ? <><div className="decision-note">{output}</div><p>{gap >= 0 ? task.steps[gap] : "Who could check the evidence with you and help decide what to do next?"}</p><div className="guide-actions">
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(output); setCopied("Your note is ready to paste."); } catch { setCopied("Select the note above and copy it."); } }}>Copy note</button>
        <button type="button" onClick={() => setReview("Review this " + task.output.toLowerCase().replace(/^an? /,"") + ". What’s working well? What might I be assuming, and what would you suggest I try next?\n\n" + output)}>Prepare a question for Ask</button>
        <button type="button" onClick={() => { setReview(""); go(0); }}>Edit my note</button></div><p role="status">{copied}</p></>
      : <><p className="meta">Step {step + 1} of {task.steps.length}</p><label htmlFor="decision-note">{task.steps[step]}</label>
        <textarea id="decision-note" rows={4} maxLength={520} value={notes[step]} onChange={e => setNotes(notes.map((n,i) => i === step ? e.target.value : n))} />
        <div className="guide-actions">{step > 0 && <button type="button" onClick={() => go(step - 1)}>Back</button>}
        <button type="button" onClick={() => go(step + 1)}>{step === 2 ? "See my note" : "Continue"}</button>
        {!notes[step].trim() && <button type="button" onClick={() => go(step + 1)}>I don’t know yet</button>}</div></>}
    </div><details key={review} open={review ? true : undefined} className="decision-ask"><summary>{review ? "Review your question before sending" : "Ask for help with this decision"}</summary><AskForm key={review} compact workspace={Boolean(askQuestion)} initialQuestion={review || askQuestion || example} reviewBeforeSend decisionId={task.id} /></details>
  </section>;
}
