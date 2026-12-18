"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useFlowStep } from "@/components/use-flow-step";
import { focusCourseItem } from "@/components/course-flow";

/** Remember an authored block rather than a pixel offset, so a change in text size still lands on the same passage. */
export function useReadingPlace(container: RefObject<HTMLElement | null>, version: number, selector: string) {
  const [current, setCurrent] = useState<{ version: number; index: number } | null>(null);
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const blocks = Array.from(root.querySelectorAll<HTMLElement>(selector));
    if (!blocks.length) return;
    let frame = 0;
    function track() {
      frame = 0;
      const line = window.innerHeight / 3;
      const first = blocks[0].getBoundingClientRect();
      const last = blocks[blocks.length - 1].getBoundingClientRect();
      if (first.top > line || last.bottom < line) return;
      // A programmatic return can put a short paragraph above the reading line.
      // Keep that paragraph until it actually leaves the viewport.
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused.parentElement && root?.contains(focused) && focused.matches("[tabindex='-1']")) {
        const bounds = focused.getBoundingClientRect();
        if (bounds.top >= 0 && bounds.top < line) return;
      }
      let low = 0, high = blocks.length - 1;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (blocks[middle].getBoundingClientRect().top <= line) low = middle;
        else high = middle - 1;
      }
      setCurrent(old => old?.version === version && old.index === low ? old : { version, index: low });
    }
    function onScroll() { if (!frame) frame = requestAnimationFrame(track); }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [container, version, selector]);
  return {
    index: current?.version === version ? current.index : null,
    select: (next: number, index: number) => setCurrent({ version: next, index }),
  };
}

export function GuidedReading({ title, headings, children }: { title: string; headings: string[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const { index, select } = useReadingPlace(root, 0, ".teaching-chapter");
  useFlowStep({
    kind: "course",
    position: [index ?? 0],
    detail: `${title} · Chapter ${(index ?? 0) + 1} · ${headings[index ?? 0]}`.slice(0, 114),
    restore: pos => {
      if (pos.length !== 1 || !Number.isInteger(pos[0]) || !headings[pos[0]]) return;
      const section = root.current?.querySelectorAll<HTMLElement>(".teaching-chapter")[pos[0]];
      if (!section) return;
      select(0, pos[0]);
      focusCourseItem(section, "start");
    },
  });
  return <div ref={root} className="guided-lesson" onFocus={event => {
    const section = event.target.closest(".teaching-chapter");
    if (section) {
      const chapters = Array.from(event.currentTarget.querySelectorAll(".teaching-chapter"));
      select(0, chapters.indexOf(section));
    }
  }}>{children}</div>;
}

export function focusReadingBlock(block: HTMLElement) {
  block.tabIndex = -1;
  focusCourseItem(block, "start");
}
