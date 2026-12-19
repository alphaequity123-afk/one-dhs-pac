"use client";
import { useState } from "react";
import Link from "next/link";

const choices = [
  ["same", "Keep one format so everyone receives exactly the same information.", "Everyone gets the same guidance. A person using a screen reader may still miss the text in the scan. Could you offer an accessible copy before the meeting?"],
  ["ask", "Ask about access needs, offer ways to contribute, and check whose views are missing.", "You might hear that someone needs the questions in advance or would like to reply afterward. What can you keep open until you hear from them?"],
  ["assume", "Choose a format for each person based on what worked at the last meeting.", "It’s thoughtful to remember what helped before. A quick check leaves room for a different preference. “Would that format still work for you?”"],
] as const;

export function EquityIntroductionPractice() {
  const [choice, setChoice] = useState("");
  const [reviewed, setReviewed] = useState("");
  const [task, setTask] = useState("");
  const [change, setChange] = useState("");
  const [message, setMessage] = useState("");
  return <>
    <section id="try-it" className="equity-practice" aria-labelledby="practice-title">
      <h2 id="practice-title">Who can take part in the meeting?</h2>
      <p>A DSD team is revising guidance about employment supports. It invites people with disabilities and service partners to a video meeting, attaching a scanned document. One participant uses a screen reader. Another needs more time to communicate. The team hasn’t yet asked about language or access needs.</p>
      <fieldset><legend>What would be a useful next step?</legend>{choices.map(([id, label]) => <label className="equity-choice" key={id}><input type="radio" name="equity-scenario" value={id} checked={choice === id} onChange={() => { setChoice(id); setReviewed(""); }} /><span>{label}</span></label>)}</fieldset>
      <button className="button" disabled={!choice} onClick={() => setReviewed(choice)}>Explore this choice</button>
      <div role="status" className={reviewed ? "equity-feedback" : undefined}>{reviewed ? <><p>{choices.find(([id]) => id === reviewed)?.[2]}</p><p>Who could still be left out, and how would you find out?</p></> : null}</div>
    </section>
    <section id="your-next-step" aria-labelledby="next-step-title">
      <h2 id="next-step-title">Choose one change in your own work</h2>
      <p>Think of a meeting, notice or form you can change. What would you like to ask people with disabilities about their experience?</p>
      <p className="meta">You can skip this reflection. If you write here, please leave out names, case details and confidential information. Copy your notes before leaving if you’d like to keep them.</p>
      <label htmlFor="equity-task">What would you like to revisit?</label>
      <textarea id="equity-task" rows={3} maxLength={2000} value={task} onChange={e => { setTask(e.target.value); setMessage(""); }} />
      <label htmlFor="equity-change">What could you try, and who could tell you if it helped?</label>
      <textarea id="equity-change" rows={4} maxLength={3000} value={change} onChange={e => { setChange(e.target.value); setMessage(""); }} />
      <button className="button" disabled={!task.trim() || !change.trim()} onClick={async () => {
        try { await navigator.clipboard.writeText(`My equity practice\n\nWhat I will examine: ${task}\n\nMy next step: ${change}`); setMessage("Reflection copied. You can paste it into your notes."); }
        catch { setMessage("Your reflection is still here. Select the text and use your browser’s Copy command."); }
      }}>Copy my reflection</button><p role="status">{message}</p>
      <p>For another perspective, <Link href="/ask?q=How%20can%20I%20examine%20a%20workplace%20decision%20for%20fairness%2C%20access%20and%20whose%20perspectives%20are%20missing%3F">open a starting question in Ask</Link>. Your reflection is not sent with this link.</p>
    </section>
  </>;
}
