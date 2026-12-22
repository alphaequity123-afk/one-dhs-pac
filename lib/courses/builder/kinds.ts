/**
 * The block library: every kind of block the course format has, under the name an author sees, with the parts of it
 * an author writes. The lesson editor draws each block from this description, so a kind added to the format needs
 * one entry here (the type check lists any kind that has none).
 */
import { STARTER, type Kind } from "./draft";

export type Field =
  /** One line, or a longer passage, of words. `optional` parts may be left empty. */
  | { type: "line" | "area"; key: string; label: string; optional?: boolean; look?: "heading" | "large" }
  /** A list of passages: paragraphs, numbered points, categories. */
  | { type: "lines"; key: string; label: string; item: string; min: number; starter: string; long?: boolean; categories?: boolean }
  /** A list of things with parts of their own: cards, panels, answers. */
  | { type: "list"; key: string; label: string; item: string; min: number; max?: number; fields: Field[]; starter: () => Record<string, unknown>; help?: string }
  | { type: "number"; key: string; label: string; min: number; max?: number }
  | { type: "choice"; key: string; label: string; options: readonly string[] }
  | { type: "address"; key: string; label: string; optional?: boolean; help: string }
  | { type: "photo"; key: string }
  | { type: "recording"; key: string }
  /** The mark on the answer that fits. `only`: one answer carries it. */
  | { type: "mark"; key: "correct" | "best"; label: string; only: boolean }
  /** Which of the block's categories a card belongs to. */
  | { type: "category"; key: string; label: string }
  /** Which of the application's portraits speaks a line. */
  | { type: "portrait"; key: string; label: string };

export type KindEntry = { kind: Kind; name: string; about: string; group: string; fields: Field[] };

const heading: Field = { type: "line", key: "heading", label: "Heading", optional: true, look: "heading" };
const intro: Field = { type: "area", key: "intro", label: "Words under the heading", optional: true };
const SITE = "An address on this site, starting with /.";
const ANY = "An address on this site, starting with /, or a full address starting with https://.";

export const GROUPS = ["Words", "Pictures and sound", "Things to open", "Questions and activities", "Moving on"] as const;

export const KINDS: KindEntry[] = [
  { kind: "text", name: "Text", about: "A heading and paragraphs.", group: "Words", fields: [
    heading, intro, { type: "lines", key: "paragraphs", label: "Paragraphs", item: "Paragraph", min: 1, starter: STARTER.paragraph, long: true }] },
  { kind: "statement", name: "Key message", about: "One sentence set large, for the point to remember.", group: "Words", fields: [
    { type: "area", key: "text", label: "Key message", look: "large" }] },
  { kind: "quote", name: "Quotation", about: "Someone's words, with who said them.", group: "Words", fields: [
    { type: "area", key: "text", label: "Quotation", look: "large" }, { type: "line", key: "who", label: "Who said it" }] },
  { kind: "note", name: "Note", about: "A short aside in a tinted box.", group: "Words", fields: [
    { type: "line", key: "lead", label: "Lead-in, shown in bold" }, { type: "area", key: "text", label: "Note" }] },
  { kind: "numbered", name: "Numbered list", about: "Points in order, numbered.", group: "Words", fields: [
    heading, { type: "lines", key: "items", label: "Points", item: "Point", min: 1, starter: STARTER.item }] },
  { kind: "twoColumn", name: "Two columns", about: "Two short passages side by side, to compare.", group: "Words", fields: [
    { type: "list", key: "columns", label: "Columns", item: "Column", min: 2, max: 2, starter: () => ({ heading: STARTER.columnHeading, text: STARTER.paragraph }), fields: [
      { type: "line", key: "heading", label: "Heading", look: "heading" }, { type: "area", key: "text", label: "Text" }] }] },
  { kind: "image", name: "Photograph", about: "A photograph across the page, with its description.", group: "Pictures and sound", fields: [
    { type: "photo", key: "photo" }] },
  { kind: "recording", name: "Recording with transcript", about: "A recording to listen to, with its exact words to read.", group: "Pictures and sound", fields: [
    { type: "line", key: "heading", label: "Heading", optional: true, look: "heading" }, { type: "recording", key: "recording" }] },
  { kind: "accordion", name: "Panels", about: "Headings that open one at a time to show more.", group: "Things to open", fields: [
    heading, intro, { type: "list", key: "items", label: "Panels", item: "Panel", min: 1, starter: () => ({ title: STARTER.panelTitle, body: STARTER.body }), fields: [
      { type: "line", key: "title", label: "Panel heading" }, { type: "area", key: "body", label: "Words inside" }] }] },
  { kind: "tabs", name: "Tabs", about: "Two or more tabs, one shown at a time.", group: "Things to open", fields: [
    heading, intro, { type: "list", key: "items", label: "Tabs", item: "Tab", min: 2, starter: () => ({ label: STARTER.tabLabel, body: STARTER.body }), fields: [
      { type: "line", key: "label", label: "Tab name", optional: true }, { type: "line", key: "title", label: "Heading inside the tab", optional: true }, { type: "area", key: "body", label: "Words inside" }] }] },
  { kind: "process", name: "Steps", about: "Steps a person moves through in order.", group: "Things to open", fields: [
    heading, intro, { type: "list", key: "steps", label: "Steps", item: "Step", min: 2, starter: () => ({ title: STARTER.stepTitle, body: STARTER.body }), fields: [
      { type: "line", key: "label", label: "Name on the button (otherwise Step 1, Step 2 …)", optional: true }, { type: "line", key: "title", label: "Step heading", optional: true }, { type: "area", key: "body", label: "Words inside" }] }] },
  { kind: "flashcards", name: "Flip cards", about: "Cards with a front and a back to turn.", group: "Things to open", fields: [
    heading, intro, { type: "list", key: "cards", label: "Cards", item: "Card", min: 1, starter: () => ({ front: STARTER.front, back: STARTER.back }), fields: [
      { type: "area", key: "front", label: "Front" }, { type: "area", key: "back", label: "Back" }] }] },
  { kind: "check", name: "Question with feedback", about: "One question. A person chooses an answer and reads why it fits or not. Nothing is scored.", group: "Questions and activities", fields: [
    { type: "area", key: "question", label: "Question", look: "heading" },
    { type: "list", key: "options", label: "Answers", item: "Answer", min: 2, starter: () => ({ text: STARTER.answer }), fields: [
      { type: "area", key: "text", label: "Answer" }, { type: "mark", key: "correct", label: "This is the answer that fits", only: true }] },
    { type: "area", key: "right", label: "Feedback for the answer that fits" }, { type: "area", key: "wrong", label: "Feedback for any other answer" }] },
  { kind: "scenario", name: "Worked example with a question", about: "A short situation, what people in it say, and a question where every answer has its own feedback.", group: "Questions and activities", fields: [
    heading, { type: "area", key: "setup", label: "The situation" },
    { type: "list", key: "lines", label: "What people say", item: "Line", min: 0, starter: () => ({ cast: 1, role: STARTER.role, text: STARTER.line }), fields: [
      { type: "portrait", key: "cast", label: "Portrait" }, { type: "line", key: "role", label: "Who is speaking" }, { type: "area", key: "text", label: "What they say" }] },
    { type: "area", key: "question", label: "Question", look: "heading" },
    { type: "list", key: "options", label: "Answers", item: "Answer", min: 2, starter: () => ({ text: STARTER.answer, feedback: STARTER.feedback }), fields: [
      { type: "area", key: "text", label: "Answer" }, { type: "area", key: "feedback", label: "Feedback for this answer" }, { type: "mark", key: "best", label: "This answer works best", only: false }] }] },
  { kind: "sorting", name: "Sorting", about: "Cards a person places in the category each belongs to.", group: "Questions and activities", fields: [
    heading, intro, { type: "lines", key: "categories", label: "Categories", item: "Category", min: 2, starter: STARTER.category, categories: true },
    { type: "list", key: "items", label: "Cards", item: "Card", min: 1, starter: () => ({ text: STARTER.card, category: 0 }), fields: [
      { type: "area", key: "text", label: "Card" }, { type: "category", key: "category", label: "Belongs in" }] },
    { type: "area", key: "done", label: "Shown when every card is sorted" }] },
  { kind: "continue", name: "Continue button", about: "A button that takes a person on to the next block.", group: "Moving on", fields: [] },
  { kind: "downloads", name: "Download", about: "Documents a person can download, such as a planning sheet.", group: "Moving on", fields: [
    heading, intro, { type: "list", key: "items", label: "Documents", item: "Document", min: 1, starter: () => ({ title: STARTER.downloadTitle, type: "PDF", pages: 1, href: "/course-media/to-add/downloads/document.pdf" }), fields: [
      { type: "line", key: "title", label: "Name of the document" }, { type: "choice", key: "type", label: "Kind of file", options: ["Word", "PDF"] },
      { type: "number", key: "pages", label: "Pages", min: 1 }, { type: "address", key: "href", label: "Address of the file", help: SITE }] }] },
  { kind: "useAtWork", name: "Link to the analysis tool", about: "An invitation to use a step of the analysis tool on a person's own work.", group: "Moving on", fields: [
    { type: "line", key: "step", label: "Heading", look: "heading" }, { type: "area", key: "text", label: "What to do there" },
    { type: "line", key: "tool", label: "Name of the tool" }, { type: "number", key: "toolStep", label: "Step of the tool it opens (1 to 6)", min: 1, max: 6 },
    { type: "address", key: "href", label: "Address of the tool", help: ANY },
    { type: "list", key: "also", label: "Other links", item: "Link", min: 0, starter: () => ({ label: STARTER.linkLabel, href: "/learn" }), fields: [
      { type: "line", key: "label", label: "Words of the link" }, { type: "address", key: "href", label: "Address", help: ANY }] }] },
  { kind: "credit", name: "Credit line", about: "A line that credits someone else's work, with links.", group: "Moving on", fields: [
    { type: "list", key: "parts", label: "Parts of the line, in order", item: "Part", min: 1, starter: () => ({ text: STARTER.credit }), fields: [
      { type: "line", key: "text", label: "Words" }, { type: "address", key: "href", label: "Link for these words", optional: true, help: ANY }] }] },
];

const BY_KIND = new Map(KINDS.map(entry => [entry.kind, entry]));
export const kindEntry = (kind: Kind): KindEntry => BY_KIND.get(kind)!;
/** Every kind the format has. The type check stops here when the format gains a kind, and the tests then ask for its library entry. */
export const EVERY_KIND: Record<Kind, true> = {
  text: true, image: true, statement: true, quote: true, note: true, numbered: true, accordion: true, tabs: true, process: true, flashcards: true,
  twoColumn: true, scenario: true, check: true, sorting: true, continue: true, recording: true, downloads: true, credit: true, useAtWork: true,
};
