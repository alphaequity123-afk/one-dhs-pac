import { ASK_REVIEW_DRAFT_KEY } from "./learning/applied-learning";
import { MAX_ENTRY_TEXT, type EntryKind, type JournalEntry } from "./private-notebook";

/**
 * Carrying a draft from a practice page to the journal, and from the journal to Ask, within this browser tab.
 * Each handoff is read once and removed. Practice notes already live in this tab's storage; nothing here is
 * sent anywhere. Ask receives a journal entry only when the person reviews it there and presses Send.
 */
export const JOURNAL_HANDOFF_KEY = "one-dhs-journal-handoff-v1";
const HANDOFF_MINUTES = 30;
export type JournalHandoff = { kind: EntryKind; title: string; text: string; from: { title: string; href: string }; at: number };

const SITE_PATH = /^\/(?!\/)[A-Za-z0-9\-._~/]{0,200}$/;

export function offerToJournal(item: Omit<JournalHandoff, "at">) {
  if (!item.text.trim() || item.text.length > MAX_ENTRY_TEXT || !SITE_PATH.test(item.from.href)) return false;
  try { window.sessionStorage.setItem(JOURNAL_HANDOFF_KEY, JSON.stringify({ ...item, at: Date.now() })); return true; }
  catch { return false; }
}

export function takeJournalHandoff(): JournalHandoff | null {
  let raw: string | null = null;
  try { raw = window.sessionStorage.getItem(JOURNAL_HANDOFF_KEY); window.sessionStorage.removeItem(JOURNAL_HANDOFF_KEY); }
  catch { return null; }
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<JournalHandoff>;
    if (!["journal", "reflection", "draft"].includes(String(value.kind)) || typeof value.title !== "string" || value.title.length > 160 ||
        typeof value.text !== "string" || !value.text.trim() || value.text.length > MAX_ENTRY_TEXT ||
        typeof value.at !== "number" || value.at > Date.now() || Date.now() - value.at > HANDOFF_MINUTES * 60_000 ||
        !value.from || typeof value.from.title !== "string" || typeof value.from.href !== "string" || !SITE_PATH.test(value.from.href)) return null;
    return value as JournalHandoff;
  } catch { return null; }
}

export const ASK_QUESTION_LIMIT = 2000;
export const ASK_PROMPT = "Help me think this through. What might I be assuming, whose perspective could I be missing, and what could I try next?";

/**
 * Place a journal entry in Ask's question box for the person to review, edit or clear before sending.
 * A short entry goes into the question itself; a longer one goes along as a removable attachment,
 * because the question box holds 2,000 characters. Ask never sends it on its own.
 */
export function askDraftFor(entry: Pick<JournalEntry, "title" | "text">): { raw: string; attached: boolean } {
  const body = [entry.title.trim(), entry.text.trim()].filter(Boolean).join("\n\n");
  const question = `${ASK_PROMPT}\n\n${body}`;
  if (question.length <= ASK_QUESTION_LIMIT) return { raw: question, attached: false };
  return {
    raw: JSON.stringify({
      kind: "practice-review-v1",
      question: ASK_PROMPT,
      attachment: { title: entry.title.trim().slice(0, 300) || "Journal entry", text: entry.text.slice(0, 50_000), note: "From my journal. A personal reflection, not a decision or an assessment." },
    }),
    attached: true,
  };
}

export function sendToAsk(entry: Pick<JournalEntry, "title" | "text">) {
  const draft = askDraftFor(entry);
  window.sessionStorage.setItem(ASK_REVIEW_DRAFT_KEY, draft.raw);
  return draft.attached;
}
