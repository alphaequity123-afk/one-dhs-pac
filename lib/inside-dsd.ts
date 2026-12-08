/**
 * Inside DSD (owner, 2026-12-07): the page shows only what exists. Each card in "What's happening in DSD" appears
 * when it has at least one item here, and the whole section appears when any card does. "You said, we heard"
 * appears when an update has been published from the manage page (inside_dsd_updates). Add items below and the
 * matching card returns on its own; no other change is needed.
 */
export type InsideItem = { title: string; text: string; href?: string };
export type InsideCard = { id: string; label: string; title: string; items: InsideItem[] };

export const INSIDE_DSD_CARDS: InsideCard[] = [
  { id: "quick-wins", label: "Quick wins", title: "Celebrate the everyday", items: [] },
  { id: "division-updates", label: "Division updates", title: "Stay connected", items: [] },
  { id: "gatherings", label: "Coming together", title: "Meetings and gatherings", items: [] },
];

export type InsideUpdate = { id: number; title: string; summary: string };

/** What the page shows: only the cards with content, and "You said, we heard" only when there is an update. */
export function insideDsdSections(updates: InsideUpdate[], cards: InsideCard[] = INSIDE_DSD_CARDS) {
  const happening = cards.filter(card => card.items.length > 0);
  return { happening, showHappening: happening.length > 0, showHeard: updates.length > 0 };
}
