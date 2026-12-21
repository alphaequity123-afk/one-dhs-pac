"use client";

import { useId, useState } from "react";

/** A practice question: choose a response and read the feedback for that choice. Nothing is sent anywhere. */
export function PracticeChoice({ legend, options, feedback }: { legend: string; options: string[]; feedback: string[] }) {
  const name = useId();
  const [chosen, setChosen] = useState<number | null>(null);
  return <fieldset>
    <legend>{legend}</legend>
    {options.map((option, i) => <label key={i}><input type="radio" name={name} value={i} checked={chosen === i} onChange={() => setChosen(i)} /><span>{option}</span></label>)}
    <div role="status" aria-live="polite">{chosen === null ? "" : feedback[chosen]}</div>
  </fieldset>;
}
