"use client";

import { useId, useState, type ReactNode } from "react";

export type DepthChoice = { id: "brief" | "working" | "full"; label: string; words: number; reading: ReactNode };

const minutes = (words: number) => Math.max(1, Math.round(words / 200));

/**
 * The same reading at more than one length: Brief (default), Working for long readings, and Full.
 * Every version is made of the reading's own sentences; the choice only changes how much is shown.
 */
export function ReadingDepth({ choices, initial }: { choices: DepthChoice[]; initial?: DepthChoice["id"] }) {
  const [current, setCurrent] = useState(initial ?? choices[0].id);
  const id = useId();
  return <div className="reading-depth">
    <div className="depth-choice" role="group" aria-label="Reading length">
      {choices.map(c => <button key={c.id} type="button" className="choice" aria-pressed={c.id === current} aria-controls={`${id}-${c.id}`} onClick={() => setCurrent(c.id)}>
        {c.label} <span className="depth-minutes">· about {minutes(c.words)} min</span>
      </button>)}
    </div>
    {choices.map(c => <div key={c.id} id={`${id}-${c.id}`} hidden={c.id !== current}>{c.reading}</div>)}
  </div>;
}

