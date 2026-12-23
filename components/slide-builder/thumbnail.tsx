"use client";

/**
 * The small drawing of a slide in the course map. It is the slide itself, drawn by the learner player as the canvas
 * draws it (./canvas.tsx), in a tree of its own that has the player's style sheet and no other: what is seen small in
 * the map is what learners see large. A slide is drawn when its row comes near the part of the map in sight, and again
 * when it changes. Until then, and where the player is not there, its boxes are drawn plainly in its place.
 *
 * It is hidden from screen readers, and nothing in it can be clicked or reached with the keyboard. The tree is closed,
 * so its words are not found by a search of the page either.
 */
import { useEffect, useRef, useState } from "react";
import type { LearnerCourse, LearnerSlide } from "@/lib/slides/learner";
import { STAGE } from "@/lib/slides/look";
import type { Slide } from "@/lib/slides/schema";

export type PlayerWindow = Window & { SlidePlayer?: { drawSlide(container: HTMLElement, slide: LearnerSlide, options?: Record<string, unknown>): HTMLElement } };
/** What the small drawings are made with: the player in the canvas's frame, and its style sheet. */
export type Painter = { player: NonNullable<PlayerWindow["SlidePlayer"]>; sheet: CSSStyleSheet };

/* What the player's sheet gives the page goes to the tree's host, and the sizes a finger needs are left out of a
   drawing nobody can press. */
const SMALL = `
:host { font: 400 1rem/1.3 "Google Sans Flex", "Segoe UI", system-ui, sans-serif; letter-spacing: normal; text-align: start; }
.stage { border: 0; }
.stage :is(.button, .q-cell, .card-front) { min-height: 0; }
.stage :is(.q-choice, .q-cell) input { min-width: 0; min-height: 0; }
`;

/** The canvas page's player and style, once that page has loaded. None where a browser cannot give a tree a sheet. */
export function painterFrom(page: PlayerWindow): Painter | null {
  if (!page.SlidePlayer) return null;
  try {
    const sheet = new CSSStyleSheet();
    const rules = [...page.document.styleSheets].flatMap(one => [...one.cssRules].map(rule => rule.cssText));
    sheet.replaceSync(rules.join("\n").replaceAll(":root", ":host") + SMALL);
    return { player: page.SlidePlayer, sheet };
  } catch { return null; }
}

export function Thumbnail({ slide, learner, painter }: { slide: Slide; learner: LearnerCourse; painter: Painter | null }) {
  const host = useRef<HTMLSpanElement>(null);
  const tree = useRef<{ root: ShadowRoot; frame: HTMLElement } | null>(null);
  const [near, setNear] = useState(false);
  const latest = useRef(learner);
  latest.current = learner;
  // A picture can be replaced in the course's media while the slide that shows it stays as it was.
  const pictures = slide.objects.map(object => object.kind === "picture" ? learner.media.find(item => item.id === object.media)?.src ?? "" : "").join("|");

  useEffect(() => {
    const node = host.current;
    if (near || !node || typeof IntersectionObserver === "undefined") return;
    const watcher = new IntersectionObserver(seen => { if (seen.some(entry => entry.isIntersecting)) setNear(true); }, { root: node.closest("[data-map-list]"), rootMargin: "300px 0px" });
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [near]);

  useEffect(() => {
    const node = host.current;
    if (!near || !node || !painter) return;
    const course = latest.current, drawn = course.sections.flatMap(section => section.slides).find(entry => entry.id === slide.id);
    if (!drawn) return;
    if (!tree.current) {
      const frame = document.createElement("div"), root = node.attachShadow({ mode: "closed" });
      frame.className = "frame";
      root.append(frame);
      tree.current = { root, frame };
    }
    tree.current.root.adoptedStyleSheets = [painter.sheet];
    try {
      painter.player.drawSlide(tree.current.frame, drawn, { course, inert: true, view: "slide", site: "" });
      node.dataset.drawn = "";
    } catch { /* the drawing before it stays; the canvas is where a slide is worked on */ }
  }, [near, painter, slide, pictures]);

  const pct = (value: number, of: number) => `${(value / of) * 100}%`;
  return <span ref={host} className={`sb-thumb bg-${slide.background}`} aria-hidden="true">
    {slide.objects.map(object => <span key={object.id} className={`sb-thumb-box is-${object.kind}`}
      style={{ left: pct(object.box.x, STAGE.width), top: pct(object.box.y, STAGE.height), width: pct(object.box.w, STAGE.width), height: pct(object.box.h, STAGE.height) }} />)}
  </span>;
}
