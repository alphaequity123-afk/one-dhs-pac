"use client";

import { useFlowStep } from "@/components/use-flow-step";
import { focusReadingBlock, useReadingPlace } from "@/components/reading-place";
import { useId, useRef, useState, type ReactNode } from "react";

export type DepthChoice = { id: "brief" | "working" | "full"; label: string; words: number; reading: ReactNode };

const minutes = (words: number) => Math.max(1, Math.round(words / 200));

/**
 * The same reading at more than one length: Brief (default), Working for long readings, and Full.
 * Every version is made of the reading's own sentences; the choice only changes how much is shown.
 */
export function ReadingDepth({ choices, initial, title }: { choices: DepthChoice[]; initial?: DepthChoice["id"]; title?: string }) {
  const [current, setCurrent] = useState(initial ?? choices[0].id);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const version = choices.findIndex(c => c.id === current);
  const { index, select } = useReadingPlace(root, version, ":scope > [data-reading]:not([hidden]) > *");
  useFlowStep({
    kind: "course",
    position: [version, index ?? 0],
    detail: `${choices[version].label} reading${title ? ` · ${title}` : ""}`.slice(0, 114),
    restore: pos => {
      const [choice, block] = pos;
      if (pos.length !== 2 || !Number.isInteger(choice) || !choices[choice] || !Number.isInteger(block) || block < 0) return;
      const panel = root.current?.querySelectorAll<HTMLElement>("[data-reading]")[choice];
      const target = panel?.children[block];
      if (!(target instanceof HTMLElement)) return;
      setCurrent(choices[choice].id);
      select(choice, block);
      requestAnimationFrame(() => focusReadingBlock(target));
    },
  });
  return <div className="reading-depth" ref={root}>
    <div className="depth-choice" role="group" aria-label="Reading length">
      {choices.map((c, i) => <button key={c.id} type="button" className="choice" aria-pressed={c.id === current} aria-controls={`${id}-${c.id}`} onClick={() => { setCurrent(c.id); select(i, 0); }}>
        {c.label} <span className="depth-minutes">· about {minutes(c.words)} min</span>
      </button>)}
    </div>
    {choices.map(c => <div data-reading="" key={c.id} id={`${id}-${c.id}`} hidden={c.id !== current}>{c.reading}</div>)}
  </div>;
}

