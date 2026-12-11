"use client";
import { useState } from "react";
import type { UnitId } from "@/lib/unit";
import s from "./agreement-slips.module.css";

const prompts = [
  "What keeps happening?",
  "How do people respond?",
  "What might others conclude?",
  "What gets decided next that makes a repeat more likely?",
  "What is one change within our reach, and who will try it?",
  "When will we check back, and what would tell us the change helped?"
];
const examples = {
  dsd: {
    title: "Waiver review",
    lead: "The review goes ahead, but the team keeps finding out late that someone needs an interpreter.",
    answers: [
      "We set the waiver review time before asking about communication preferences.",
      "When an interpreter is needed, a colleague rearranges the appointment at short notice.",
      "The team sees a completed review. It may assume the original schedule gave the person enough time.",
      "We use the same scheduling steps next time, so the need for an interpreter can come up late again.",
      "For the next review, the scheduler will ask about communication preferences before setting the time and follow up on any arrangements.",
      "At the next team meeting, the scheduler will share what we learned about whether the person had time to ask questions and take part as they wanted. If we don’t know, we’ll agree how to find out."
    ]
  },
  dhs: {
    title: "Shared notice",
    lead: "A caller eventually gets an answer, but each time the two programs send a shared notice, staff have to work out who should call back.",
    answers: [
      "Two programs send a joint notice before agreeing which team will return calls.",
      "Staff forward the question until someone can answer it.",
      "Each program sees a resolved question. It may assume the handoff worked for the caller.",
      "Both programs reuse the notice without assigning callbacks. The next caller can be passed between teams again.",
      "Before the next notice goes out, the two program contacts will agree who returns calls and try the handoff with a fictional question.",
      "At the first joint check-in after the notice goes out, the contacts will ask whether callers reached someone who could answer without repeating their question. If we don’t know, we’ll agree how to find out."
    ]
  }
};

export default function RecurringPattern({unit}: {unit: UnitId}) {
  const example = examples[unit];
  const agency = unit === "dsd" ? "One DSD" : "One DHS";
  const [answers, setAnswers] = useState<string[]>(() => prompts.map(() => ""));
  const [message, setMessage] = useState("");
  function fillExample() {
    setAnswers(old => old.map((value, i) => value.trim() ? value : example.answers[i]));
    setMessage("Example added to empty fields. Your wording was kept.");
  }
  function downloadNote() {
    const body = [agency + " · Writing a team agreement", "Why does this keep happening?", "Team meeting note", "",
      ...prompts.flatMap((label, i) => [label, answers[i].trim() || "(Open for discussion)", ""]),
      "At the check-in, ask what changed, whose experience you still need to hear, and what to keep or adjust.", ""
    ].join("\n");
    const url = URL.createObjectURL(new Blob([body], {type:"text/plain;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "one-" + unit + "-recurring-pattern-meeting-note.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Your meeting note is ready to download.");
  }
  return <section id="why-does-this-keep-happening" aria-labelledby="pattern-title" className={s.exercise}>
    <p className={s.kicker}>{agency} · Team practice</p>
    <h2 id="pattern-title">Why does this keep happening?</h2>
    <p>Use this when your team has already raised a missed agreement and it happens again. Trace what happens from one decision to the next. Then choose one step your team can change.</p>
    <div className={s.example}>
      <h3>Fictional example · {example.title}</h3><p>{example.lead}</p>
      <details><summary>See how the pattern repeats</summary>
        <dl>{prompts.map((prompt, i) => <div key={prompt}><dt>{prompt}</dt><dd>{example.answers[i]}</dd></div>)}</dl>
      </details>
    </div>
    <h3>Make a meeting note</h3>
    <p>Use the example or start with a pattern your team has seen more than once. Describe the work without names or case details. People can speak, write, or pass. Download your note before leaving the page.</p>
    <button type="button" className="button secondary" onClick={fillExample} disabled={answers.every(value => value.trim())}>Fill empty fields with the example</button>
    {prompts.map((prompt, i) => <div key={prompt} className={s.field}>
      <label htmlFor={"pattern-" + i}>{i + 1}. {prompt}</label>
      {i === 2 && <p id="pattern-hint">Separate what you saw from what you’re guessing. Whose perspective would help you check?</p>}
      <textarea id={"pattern-" + i} aria-describedby={i === 2 ? "pattern-hint" : undefined} rows={2} maxLength={1600} autoComplete="off" value={answers[i]}
        onChange={e => { const value = e.target.value; setAnswers(old => old.map((entry, j) => j === i ? value : entry)); setMessage(""); }}/>
    </div>)}
    <button type="button" className="button" onClick={downloadNote}>Download meeting note</button>
    <p role="status">{message}</p>
    <p>You can also download a blank note and use it together at the meeting.</p>
  </section>;
}

