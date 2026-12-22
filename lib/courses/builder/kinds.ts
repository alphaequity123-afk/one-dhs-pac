/**
 * The block library: every kind of block the course format has, under the name an author sees, with the parts of it
 * an author writes. The lesson editor draws each block from this description, so a kind added to the format needs
 * one entry here (the type check lists any kind that has none).
 */
import { DOCUMENT_TYPES } from "@/lib/courses/schema";
import { STARTER, type Kind } from "./draft";

export type Field =
  /** One line, or a longer passage, of words. `optional` parts may be left empty. */
  | { type: "line" | "area"; key: string; label: string; optional?: boolean; look?: "heading" | "large"; help?: string }
  /** A list of passages: paragraphs, numbered points, categories. */
  | { type: "lines"; key: string; label: string; item: string; min: number; starter: string; long?: boolean; categories?: boolean }
  /** A list of things with parts of their own: cards, panels, answers. */
  | { type: "list"; key: string; label: string; item: string; min: number; max?: number; fields: Field[]; starter: () => Record<string, unknown>; help?: string }
  | { type: "number"; key: string; label: string; min: number; max?: number; optional?: boolean }
  | { type: "choice"; key: string; label: string; options: readonly string[] }
  | { type: "address"; key: string; label: string; optional?: boolean; help: string }
  /**
   * A photograph. `whole`: shown at its own proportions, never cropped, so there is no part to keep in view.
   * `optional`: it may be left out, and it is not one of the photographs each used once in a course.
   */
  | { type: "photo"; key: string; whole?: boolean; optional?: boolean }
  /** One of a few ways to show a block. The first option is the usual one, and leaves the part out. */
  | { type: "pick"; key: string; label: string; options: readonly { label: string; value?: string | number }[] }
  /** A part that is on or off. */
  | { type: "toggle"; key: string; label: string }
  /** A number typed as it reads, such as 45%, $1,200 or 38 people: the number, and its unit where it differs from the chart's. */
  | { type: "amount"; key: string; label: string }
  /** A table's column headings and rows of cells. */
  | { type: "table"; key: "rows"; label: string }
  /** A portrait beside someone's words: none, one of the application's, or the author's own. `describe`: it takes a description. */
  | { type: "face"; key: string; label: string; describe?: boolean }
  /** The steps of a practice conversation, and where each choice goes. */
  | { type: "conversation"; key: "steps"; label: string }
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

export const GROUPS = ["Words", "Pictures and sound", "Tables, charts and timelines", "Things to open", "Questions and activities", "Moving on"] as const;

const caption: Field = { type: "line", key: "caption", label: "Caption: what it shows" };
const pictureWords: Field[] = [
  { type: "line", key: "caption", label: "Caption, under the picture", optional: true },
  { type: "line", key: "credit", label: "Credit: who made the picture", optional: true },
];
const chartFields = (kind: "bars" | "line"): Field[] => [
  heading, intro, caption,
  { type: "line", key: "unit", label: "Unit of the numbers, such as % or people", optional: true },
  { type: "list", key: "values", label: "Values", item: "Value", min: 1, starter: () => ({ label: STARTER.chartLabel, value: 10 }),
    help: `Each value is written ${kind === "bars" ? "beside its bar" : "on the line"}, and the numbers can be shown as a table. A chart is easiest to read with 12 values or fewer.`, fields: [
      { type: "line", key: "label", label: "Label, up to 30 characters" }, { type: "amount", key: "value", label: "Value" },
      { type: "line", key: "unit", label: "Unit of this value, where it differs from the chart's", optional: true }] },
];

export const KINDS: KindEntry[] = [
  { kind: "text", name: "Text", about: "A heading and paragraphs, or a heading on its own.", group: "Words", fields: [
    heading, { type: "pick", key: "level", label: "Heading size", options: [{ label: "Main heading" }, { label: "Smaller heading, inside the part before it", value: 3 }] },
    intro, { type: "lines", key: "paragraphs", label: "Paragraphs", item: "Paragraph", min: 0, starter: STARTER.paragraph, long: true }] },
  { kind: "statement", name: "Key message", about: "One sentence set large, for the point to remember.", group: "Words", fields: [
    { type: "area", key: "text", label: "Key message", look: "large" },
    { type: "pick", key: "look", label: "Look", options: [{ label: "Large with a bar" }, { label: "Centered between two lines", value: "lines" }, { label: "On a tinted panel", value: "panel" }] }] },
  { kind: "quote", name: "Quotation", about: "Someone's words, with who said them, and their role or a portrait if you like.", group: "Words", fields: [
    { type: "area", key: "text", label: "Quotation", look: "large" }, { type: "line", key: "who", label: "Who said it" },
    { type: "line", key: "role", label: "Second line: their role or community", optional: true },
    { type: "face", key: "portrait", label: "Portrait" },
    { type: "pick", key: "look", label: "Look", options: [{ label: "Large" }, { label: "On a tinted panel", value: "panel" }] }] },
  { kind: "note", name: "Note", about: "A short aside in a tinted box.", group: "Words", fields: [
    { type: "line", key: "lead", label: "Lead-in, shown in bold" }, { type: "area", key: "text", label: "Note" }] },
  { kind: "numbered", name: "Numbered list", about: "Points in order, numbered.", group: "Words", fields: [
    heading, intro, { type: "lines", key: "items", label: "Points", item: "Point", min: 1, starter: STARTER.item }] },
  { kind: "bulleted", name: "Bulleted list", about: "Points in no particular order, each with a bullet.", group: "Words", fields: [
    heading, intro, { type: "lines", key: "items", label: "Points", item: "Point", min: 1, starter: STARTER.item }] },
  { kind: "divider", name: "Divider", about: "A plain line between parts of a lesson, or a numbered part heading.", group: "Words", fields: [
    { type: "line", key: "part", label: "Part heading", optional: true, look: "heading", help: "Leave it empty for a plain line. Parts are numbered through the lesson: Part 1, Part 2 and on." },
    { type: "toggle", key: "restart", label: "Start numbering again from Part 1 here" }] },
  { kind: "twoColumn", name: "Two columns", about: "Two short passages side by side, to compare.", group: "Words", fields: [
    { type: "list", key: "columns", label: "Columns", item: "Column", min: 2, max: 2, starter: () => ({ heading: STARTER.columnHeading, text: STARTER.paragraph }), fields: [
      { type: "line", key: "heading", label: "Heading", look: "heading" }, { type: "area", key: "text", label: "Text" }] }] },
  { kind: "image", name: "Photograph", about: "A photograph across the page, with its description.", group: "Pictures and sound", fields: [
    { type: "photo", key: "photo" }] },
  { kind: "wholePicture", name: "Picture, whole", about: "A picture at its own proportions, never cropped, with a caption and credit if you like.", group: "Pictures and sound", fields: [
    { type: "photo", key: "photo", whole: true }, ...pictureWords] },
  { kind: "pictureBeside", name: "Picture beside words", about: "A picture to the left or right of a heading and paragraphs.", group: "Pictures and sound", fields: [
    heading, { type: "lines", key: "paragraphs", label: "Paragraphs", item: "Paragraph", min: 1, starter: STARTER.paragraph, long: true },
    { type: "photo", key: "photo", whole: true },
    { type: "pick", key: "side", label: "Side of the picture", options: [{ label: "Picture on the left" }, { label: "Picture on the right", value: "right" }] }, ...pictureWords] },
  { kind: "recording", name: "Recording with transcript", about: "A recording to listen to, with its exact words to read.", group: "Pictures and sound", fields: [
    { type: "line", key: "heading", label: "Heading", optional: true, look: "heading" }, { type: "recording", key: "recording" }] },
  { kind: "table", name: "Table", about: "Rows and columns under a caption, for words or numbers to compare.", group: "Tables, charts and timelines", fields: [
    heading, intro, caption, { type: "toggle", key: "rowHeaders", label: "The first column names each row" }, { type: "table", key: "rows", label: "Table" }] },
  { kind: "barChart", name: "Bar chart", about: "Numbers drawn as bars, each value written beside its bar, with the numbers as a table.", group: "Tables, charts and timelines", fields: chartFields("bars") },
  { kind: "lineChart", name: "Line chart", about: "Numbers drawn as a line, for change over time, with the numbers as a table.", group: "Tables, charts and timelines", fields: chartFields("line") },
  { kind: "timeline", name: "Timeline", about: "Dated events in order, each with a title, words and a picture if you like.", group: "Tables, charts and timelines", fields: [
    heading, intro, { type: "list", key: "events", label: "Events", item: "Event", min: 1, starter: () => ({ date: STARTER.date, title: STARTER.eventTitle, body: STARTER.body }), fields: [
      { type: "line", key: "date", label: "Date, as it should read" }, { type: "line", key: "title", label: "Title" }, { type: "area", key: "body", label: "What happened" },
      { type: "photo", key: "picture", whole: true, optional: true }] }] },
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
  { kind: "conversation", name: "Practice conversation", about: "Someone speaks, a person chooses what to say and reads the response. Choices lead on or end it. Nothing is scored.", group: "Questions and activities", fields: [
    heading, intro, { type: "conversation", key: "steps", label: "Steps of the conversation" }] },
  { kind: "sorting", name: "Sorting", about: "Cards a person places in the category each belongs to.", group: "Questions and activities", fields: [
    heading, intro, { type: "lines", key: "categories", label: "Categories", item: "Category", min: 2, starter: STARTER.category, categories: true },
    { type: "list", key: "items", label: "Cards", item: "Card", min: 1, starter: () => ({ text: STARTER.card, category: 0 }), fields: [
      { type: "area", key: "text", label: "Card" }, { type: "category", key: "category", label: "Belongs in" }] },
    { type: "area", key: "done", label: "Shown when every card is sorted" }] },
  { kind: "continue", name: "Continue button", about: "A button that takes a person on to the next block.", group: "Moving on", fields: [] },
  { kind: "downloads", name: "Download", about: "Documents a person can download, such as a planning sheet.", group: "Moving on", fields: [
    heading, intro, { type: "list", key: "items", label: "Documents", item: "Document", min: 1, starter: () => ({ title: STARTER.downloadTitle, type: "PDF", pages: 1, href: "/course-media/to-add/downloads/document.pdf" }), fields: [
      { type: "line", key: "title", label: "Name of the document" }, { type: "choice", key: "type", label: "Kind of file", options: DOCUMENT_TYPES },
      { type: "number", key: "pages", label: "Pages (leave empty where pages do not apply, and the file's size is shown)", min: 1, optional: true }, { type: "address", key: "href", label: "Address of the file", help: SITE }] }] },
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
  bulleted: true, table: true, barChart: true, lineChart: true, wholePicture: true, pictureBeside: true, timeline: true, divider: true, conversation: true,
};

/** Past this many kinds, the Add a block dialog offers Find a block above its groups. */
export const FIND_AFTER = 25;
/**
 * The kinds whose name or description has every word of `query` in it, in the library's order. When none does, the
 * kinds in a group whose name has the words: "questions" finds every kind under Questions and activities.
 */
export function findKinds(query: string): KindEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (text: string) => words.every(word => text.toLowerCase().includes(word));
  const found = KINDS.filter(entry => has(`${entry.name} ${entry.about}`));
  return found.length ? found : KINDS.filter(entry => has(entry.group));
}
/** What Find a block says after each change: how many kinds match. */
export const foundKinds = (count: number, query: string) =>
  !query.trim() ? `All ${KINDS.length} kinds of block are shown.` : count ? `${count} ${count === 1 ? "kind of block matches" : "kinds of block match"} “${query.trim()}”.` : `No kind of block matches “${query.trim()}”. Try another word.`;
