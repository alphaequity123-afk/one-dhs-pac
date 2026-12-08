"use client";

import { useState } from "react";

const OPTIONS = [
  { text: "Shorten the notice and keep the online-only response.", feedback: "Shorter wording may help, but a person could still be unable to respond. Examine the response options, language, accessibility and support as well as the length." },
  { text: "Ask people who use the service to test the notice and its response options before deciding what to change.", feedback: "This brings people’s experience into the decision and tests the whole task. Include people with different communication and access needs; record what their feedback changes and check the applicable requirements." },
  { text: "Add a longer explanation of why the online response is convenient for staff.", feedback: "An explanation of staff convenience does not establish whether the process works for the person receiving the notice. Investigate barriers and practical alternatives before choosing an approach." },
];

/** The "try a different situation" exercise on the service-notice example (moved from the original One DSD app). Nothing is saved or sent. */
export function ReadingPractice() {
  const [choice, setChoice] = useState<number | null>(null);
  const [reflection, setReflection] = useState("");
  const [status, setStatus] = useState("");
  function download() {
    const blob = new Blob([`Improve a service notice\n\nMy next step\n${reflection}\n\nFollow-up: What changed, who benefited, and what still needs attention?\n`], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "my-service-notice-reflection.txt"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("Download requested. Check your downloads for the reflection.");
  }
  return <section>
    <h2>Try a different situation</h2>
    <p>In this example, a team sends an appointment reminder that asks everyone to confirm through a website. Several people miss the confirmation. The team does not yet know why.</p>
    <fieldset className="reading-choices"><legend>Which next step would give the team the most useful information?</legend>
      {OPTIONS.map((option, i) => <label key={option.text}><input type="radio" name="notice-response" checked={choice === i} onChange={() => setChoice(i)} /> <span>{option.text}</span></label>)}
    </fieldset>
    <div role="status" aria-live="polite" aria-atomic="true">{choice !== null ? <p className="reading-feedback">{OPTIONS[choice].feedback}</p> : null}</div>
    <h2>Bring one idea into your work</h2>
    <label htmlFor="reading-reflection">What would you examine, who would you involve, and what would tell you whether the change helped?</label>
    <p id="reflection-help" className="meta">Use a practice example or general description. Keep personal and confidential details out of your notes. Writing here is optional.</p>
    <textarea id="reading-reflection" aria-describedby="reflection-help" rows={5} value={reflection} onChange={event => setReflection(event.target.value)} className="reading-reflection" />
    <p><button type="button" className="button" disabled={!reflection.trim()} onClick={download}>Download my reflection</button></p>
    <p role="status" aria-live="polite">{status}</p>
    <p>Your writing stays on this page until you leave. Download it if you want to keep it.</p>
    <h2>Return to the question</h2>
    <p>After you have tried a change, revisit your reflection. What became easier? Who still faced a barrier? What did you learn that should change your next decision?</p>
  </section>;
}
