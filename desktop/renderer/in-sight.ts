/**
 * Whatever the Tab key lands on is shown whole. Left to itself the browser only brings the place of the text cursor
 * into sight, which leaves the rest of a field of several lines under the window's edge: on a small screen with larger
 * text, that is most of the field. A click moves nothing, and neither does the keyboard arriving at a new screen
 * (components/course-builder/context.tsx sees to that).
 */
export function keepInSight(page: Document = document): () => void {
  let tabbed = Number.NEGATIVE_INFINITY;
  const key = (event: KeyboardEvent) => { if (event.key === "Tab") tabbed = event.timeStamp; };
  const arrived = (event: FocusEvent) => {
    const landed = event.target;
    if (!(landed instanceof HTMLElement) || event.timeStamp - tabbed > 300) return;
    // What fits in the window is shown whole, moved no further than it must be. What is taller is shown from its start.
    const room = (page.defaultView?.innerHeight ?? 0) - 48;
    landed.scrollIntoView({ block: landed.getBoundingClientRect().height > room ? "start" : "nearest", inline: "nearest" });
  };
  page.addEventListener("keydown", key, true);
  page.addEventListener("focusin", arrived);
  return () => { page.removeEventListener("keydown", key, true); page.removeEventListener("focusin", arrived); };
}
