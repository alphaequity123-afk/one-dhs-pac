// The compact pages (lib/essentials/render.ts) and what app.ts expects to find on them.

/** Elements app.ts reaches by id whose kind it relies on; any other id is an ordinary element. */
interface CompactPageElements {
  find: HTMLInputElement;
  "more-search": HTMLAnchorElement;
  saved: HTMLDialogElement;
  "inside-idea": HTMLTextAreaElement;
}
type CompactPageElement<K extends string> = K extends keyof CompactPageElements ? CompactPageElements[K] : HTMLElement;
