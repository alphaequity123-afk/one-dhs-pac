/** The wording a Rise block carries, for fidelity checks, owner wording rules and exports. No React, no Next. */
import { htmlToText } from "./html.ts";
import type { RiseBlock } from "./types.ts";

type Fn = (text: string) => string;

/** A copy of a block with every wording string passed through `fn`. Structure, answers and addresses are untouched. */
export function mapBlockStrings(block: RiseBlock, fn: Fn): RiseBlock {
  switch (block.kind) {
    case "html": return { ...block, ...(block.heading !== undefined ? { heading: fn(block.heading) } : {}), html: fn(block.html) };
    case "image": return { ...block, image: { ...block.image, alt: fn(block.image.alt) }, ...(block.caption !== undefined ? { caption: fn(block.caption) } : {}) };
    case "statement": return { ...block, text: fn(block.text) };
    case "quote": return { ...block, text: fn(block.text), who: fn(block.who) };
    case "numbered": return { ...block, heading: fn(block.heading), items: block.items.map(fn) };
    case "list": return { ...block, heading: fn(block.heading), ...(block.intro !== undefined ? { intro: fn(block.intro) } : {}), items: block.items.map(fn) };
    case "accordion": return { ...block, heading: fn(block.heading), items: block.items.map(item => ({ title: fn(item.title), body: fn(item.body) })) };
    case "tabs": return { ...block, heading: fn(block.heading), items: block.items.map(item => ({ label: fn(item.label), body: fn(item.body) })) };
    case "flashcards": return { ...block, heading: fn(block.heading), cards: block.cards.map(card => ({ front: fn(card.front), back: fn(card.back) })) };
    case "timeline": return { ...block, heading: fn(block.heading), events: block.events.map(event => ({ year: fn(event.year), title: fn(event.title), body: fn(event.body) })) };
    case "check": return { ...block, heading: fn(block.heading), question: fn(block.question), options: block.options.map(option => ({ ...option, text: fn(option.text) })), right: fn(block.right), wrong: fn(block.wrong) };
    case "reflection": return { ...block, heading: fn(block.heading), question: fn(block.question), options: block.options.map(fn), notes: block.notes.map(fn) };
    case "sorting": return { ...block, heading: fn(block.heading), intro: fn(block.intro), categories: block.categories.map(fn), items: block.items.map(item => ({ ...item, text: fn(item.text) })), done: fn(block.done) };
    case "leaderMove": return { ...block, heading: fn(block.heading), parts: block.parts.map(part => ({ label: fn(part.label), text: fn(part.text) })) };
    case "artifact": return { ...block, label: fn(block.label), title: fn(block.title), summary: fn(block.summary), fields: block.fields.map(field => ({ label: fn(field.label), value: fn(field.value) })), action: fn(block.action) };
    case "scenario": return { ...block, title: fn(block.title), setup: fn(block.setup), question: fn(block.question), options: block.options.map(option => ({ ...option, text: fn(option.text), feedback: fn(option.feedback) })) };
    case "continue": return block;
  }
}

/** Every wording string of a block, in reading order. An image contributes its caption; its alternative text is not shown wording. */
export function blockStrings(block: RiseBlock): string[] {
  const out: string[] = [];
  const stripped: RiseBlock = block.kind === "image" ? { ...block, image: { ...block.image, alt: "" } } : block;
  mapBlockStrings(stripped, text => { if (text.trim()) out.push(text); return text; });
  return out;
}

/** The plain words of a list of blocks, one paragraph per string, authored HTML reduced to its text. */
export function blocksPlainText(blocks: RiseBlock[]): string {
  return blocks.flatMap(blockStrings).map(htmlToText).filter(Boolean).join("\n\n");
}
