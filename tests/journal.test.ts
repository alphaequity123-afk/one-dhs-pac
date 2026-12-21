import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askDraftFor, ASK_PROMPT, offerToJournal, sendToAsk, takeJournalHandoff, JOURNAL_HANDOFF_KEY } from "@/lib/journal-handoff";
import { journalDocument, journalFile } from "@/lib/journal-export";
import { findLegacyNotes, removeLegacyNotes } from "@/lib/legacy-notes";
import { makeEntry, type NotebookData } from "@/lib/private-notebook";
import { ASK_REVIEW_DRAFT_KEY, readAskReviewDraft } from "@/lib/learning/applied-learning";

const tab = new Map<string, string>();
const local = new Map<string, string>();
const store = (map: Map<string, string>) => new Proxy({
  getItem: (k: string) => map.get(k) ?? null,
  setItem: (k: string, v: string) => { map.set(k, v); },
  removeItem: (k: string) => { map.delete(k); },
}, { ownKeys: () => [...map.keys()], getOwnPropertyDescriptor: (t, k) => typeof k === "string" && map.has(k) ? { enumerable: true, configurable: true, value: map.get(k) } : Reflect.getOwnPropertyDescriptor(t, k) });

beforeEach(() => {
  tab.clear(); local.clear();
  vi.stubGlobal("window", { sessionStorage: store(tab), localStorage: store(local), crypto: globalThis.crypto });
});
afterEach(() => vi.unstubAllGlobals());

const from = { title: "Examining a workplace practice", href: "/learn/leadership/development/organizational-culture-dsd" };

describe("carrying a practice draft to the journal", () => {
  it("is read once, then gone", () => {
    expect(offerToJournal({ kind: "draft", title: "Practice", text: "My notes", from })).toBe(true);
    expect(takeJournalHandoff()).toMatchObject({ kind: "draft", text: "My notes", from });
    expect(takeJournalHandoff()).toBeNull();
    expect(tab.has(JOURNAL_HANDOFF_KEY)).toBe(false);
  });
  it("refuses other sites, empty notes, stale or altered handoffs", () => {
    expect(offerToJournal({ kind: "draft", title: "x", text: "notes", from: { title: "x", href: "https://evil.test/" } })).toBe(false);
    expect(offerToJournal({ kind: "draft", title: "x", text: "  ", from })).toBe(false);
    tab.set(JOURNAL_HANDOFF_KEY, JSON.stringify({ kind: "draft", title: "x", text: "old", from, at: Date.now() - 31 * 60_000 }));
    expect(takeJournalHandoff()).toBeNull();
    tab.set(JOURNAL_HANDOFF_KEY, JSON.stringify({ kind: "folio", title: "x", text: "x", from, at: Date.now() }));
    expect(takeJournalHandoff()).toBeNull();
    tab.set(JOURNAL_HANDOFF_KEY, "{");
    expect(takeJournalHandoff()).toBeNull();
  });
});

describe("thinking an entry through with Ask", () => {
  it("places a short entry in the question box for review, within 2,000 characters", () => {
    const draft = askDraftFor({ title: "Bus schedule", text: "I noticed the pickup time." });
    expect(draft.attached).toBe(false);
    const read = readAskReviewDraft(draft.raw)!;
    expect(read.question.startsWith(ASK_PROMPT)).toBe(true);
    expect(read.question).toContain("I noticed the pickup time.");
    expect(read.question.length).toBeLessThanOrEqual(2000);
    expect(read.attachment).toBeUndefined();
  });
  it("attaches a longer entry, removable in Ask, instead of cutting it", () => {
    const text = "Reflection. ".repeat(400);
    const draft = askDraftFor({ title: "", text });
    expect(draft.attached).toBe(true);
    const read = readAskReviewDraft(draft.raw)!;
    expect(read.question).toBe(ASK_PROMPT);
    expect(read.attachment?.text).toBe(text);
    expect(read.attachment?.note).toMatch(/not a decision or an assessment/);
  });
  it("only stores the draft for Ask in this tab; nothing is sent", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    sendToAsk({ title: "t", text: "words" });
    expect(tab.get(ASK_REVIEW_DRAFT_KEY)).toContain("words");
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("downloading the journal is done in the browser", () => {
  const data: NotebookData = { entries: [
    makeEntry({ kind: "reflection", title: "Bus schedule", text: "First paragraph.\n\nSecond paragraph.", from }),
    makeEntry({ kind: "journal", title: "", text: "Untitled thought" }),
  ], advised: true };
  it("builds the program's document model with each entry as a section", () => {
    const doc = journalDocument("dsd", data.entries);
    expect(doc.title).toBe("My journal");
    expect(doc.sections.map(s => s.heading)).toEqual(["Bus schedule", "Journal entry"]);
    expect(JSON.stringify(doc)).toContain("From Examining a workplace practice.");
  });
  it("writes Word, web page, plain text and a copy to bring back, without any network request", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const format of ["html", "txt", "json"] as const) {
      const file = await journalFile("dhs", data, format);
      const text = await file.blob.text();
      expect(text).toContain("Second paragraph.");
      expect(file.name).toBe(`my-journal.${format}`);
    }
    const word = await journalFile("dsd", data, "docx");
    expect(word.name).toBe("my-journal.docx");
    expect(word.blob.size).toBeGreaterThan(2000);
    const zip = new Uint8Array(await word.blob.arrayBuffer());
    expect(String.fromCharCode(zip[0], zip[1])).toBe("PK");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("gives a copy to bring back that holds the entries only, never the journal's key or sealed record", async () => {
    const copy = JSON.parse(await (await journalFile("dsd", data, "json")).blob.text());
    expect(Object.keys(copy).sort()).toEqual(["entries", "kind", "unit"]);
    expect(copy.entries).toEqual(data.entries);
    expect(JSON.stringify(copy)).not.toMatch(/ciphertext|"iv"|"key"|salt|passphrase/i);
  });
});

describe("earlier, unprotected practice notes", () => {
  it("are found with their written words only, and removed only when asked", () => {
    tab.set("racism-practice:naming-racism", JSON.stringify(["What I noticed in the meeting", ""]));
    local.set("pac-three-goal-plan:dsd", JSON.stringify({ version: 1, selected: ["goal-a"], drafts: { "goal-a": "Hold office hours at the library" } }));
    local.set("one-dsd-welcome-v1", JSON.stringify({ mode: "personal", name: "Sam" }));
    const notes = findLegacyNotes();
    expect(notes.map(n => n.title).sort()).toEqual(["Practice notes: Naming racism", "Three-goal plan draft"]);
    expect(notes.find(n => n.key.startsWith("pac"))?.text).toBe("Hold office hours at the library");
    removeLegacyNotes(notes);
    expect([...tab.keys(), ...local.keys()]).toEqual(["one-dsd-welcome-v1"]);
  });
});
