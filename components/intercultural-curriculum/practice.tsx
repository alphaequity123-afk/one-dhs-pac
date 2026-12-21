"use client";
import { useState } from "react";
import { downloadText } from "@/components/clas-curriculum/download";

/** "Try a decision": choose a response and read its reasoning. Nothing is recorded. */
export function InterculturalDecision({ id, question, options }: { id: string; question: string; options: { text: string; feedback: string }[] }) {
  const [answer, setAnswer] = useState<number | null>(null);
  return <section><h2>Try a decision</h2>
    <fieldset><legend>{question}</legend>{options.map((option, n) => <label key={n}>
      <input type="radio" name={`decision-${id}`} checked={answer === n} onChange={() => setAnswer(n)} /><span>{option.text}</span>
    </label>)}</fieldset>
    <div className="intercultural-feedback" aria-live="polite">{answer !== null && <>
      <h3>Think it through</h3><p>{options[answer].feedback}</p><p>You can choose another response and compare the reasoning.</p>
    </>}</div>
  </section>;
}

/** "Bring it into your work": an optional note for this visit, offered as a download, and the companion notes. */
export function InterculturalNote({ id, title, reflection, artifact, companion }: { id: string; title: string; reflection: string; artifact: string; companion: string }) {
  const [notes, setNotes] = useState("");
  return <section><h2>Bring it into your work</h2>
    <p>{reflection}</p><p>{artifact}</p>
    <label htmlFor="intercultural-note">Optional working note</label>
    <textarea id="intercultural-note" rows={6} value={notes} onChange={event => setNotes(event.target.value)} aria-describedby="note-advice" />
    <p id="note-advice">Download your note if you want to keep a copy. Do not include names, case details or other private information.</p>
    <button type="button" onClick={() => downloadText(`Intercultural-part-${id}-notes.txt`, `${title}\n\n${reflection}\n\n${notes}`)}>Download my note</button>{" "}
    <button type="button" onClick={() => downloadText("Intercultural-working-notes.txt", companion)}>Download working notes</button>
  </section>;
}
