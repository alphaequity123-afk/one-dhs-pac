import { MAX_ENTRY_TEXT } from "./private-notebook";

/**
 * Practice notes and drafts that tools kept in this browser before the journal existed, unprotected.
 * The person chooses whether to copy them into the journal and, separately, whether to remove the originals.
 */
export type LegacyNote = { store: "local" | "session"; key: string; title: string; text: string };

const SOURCES: { pattern: RegExp; store: "local" | "session"; title: (match: RegExpMatchArray) => string }[] = [
  { pattern: /^racism-practice:([a-z0-9-]+)$/, store: "session", title: m => `Practice notes: ${words(m[1])}` },
  { pattern: /^leadership-development:([a-z0-9-]+):v1$/, store: "session", title: m => `Leadership practice: ${words(m[1])}` },
  { pattern: /^dsd-organizational-culture-workbook-v1$/, store: "session", title: () => "Examining a workplace practice" },
  { pattern: /^pac-three-goal-plan:(?:dsd|dhs)$/, store: "local", title: () => "Three-goal plan draft" },
  { pattern: /^one-dsd-structural-review-draft$/, store: "local", title: () => "Structural review draft" },
  // Kept by the original application's planning tools (plan step 11). Practice plans and action plans also open in
  // the rebuilt tools (/my-work/plan, /my-work/action-plan), which read the same keys. Decision records and
  // reflections have no page any more (their addresses open Your work on both sites), so the journal is where they go.
  { pattern: /^one-dsd-practice-plans-v1$/, store: "local", title: () => "Practice plans" },
  { pattern: /^one-dsd-action-plans-v1$/, store: "local", title: () => "Action plans" },
  { pattern: /^one-dsd-decision-records-v1$/, store: "local", title: () => "Decision records" },
  { pattern: /^one-dsd-reflections-v1$/, store: "local", title: () => "Reflection notebook" },
  // The original's equity review toolkit and "Analyze a document", whose analysis service stays switched off: the
  // material and question a person chose to keep. Its earlier equity analysis draft (the toolkit practice workspace,
  // not moved in phase 1) too.
  { pattern: /^one-dhs-equity-toolkit-analysis-v1$/, store: "local", title: () => "Equity review: toolkit analysis" },
  { pattern: /^one-dsd-analyze-document-v1$/, store: "local", title: () => "Analyze a document: kept work" },
  { pattern: /^pac_equity_analysis_draft_v1$/, store: "local", title: () => "Equity analysis draft" },
];

const words = (id: string) => id.replace(/-/g, " ").replace(/^./, c => c.toUpperCase());

/** Written sentences only: identifiers, flags and numbers in a saved draft are left out. */
function writing(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") { const text = value.trim(); if (/\s/.test(text) && text.length > 3) out.push(text); }
  else if (Array.isArray(value)) value.forEach(item => writing(item, out));
  else if (value && typeof value === "object") Object.values(value).forEach(item => writing(item, out));
  return out;
}

function storage(store: "local" | "session") {
  return store === "local" ? window.localStorage : window.sessionStorage;
}

export function findLegacyNotes(): LegacyNote[] {
  const found: LegacyNote[] = [];
  for (const store of ["session", "local"] as const) {
    let keys: string[] = [];
    try { keys = Object.keys(storage(store)); } catch { continue; }
    for (const key of keys) {
      const source = SOURCES.find(item => item.store === store && item.pattern.test(key));
      if (!source) continue;
      try {
        const text = writing(JSON.parse(storage(store).getItem(key) || "null")).join("\n\n").slice(0, MAX_ENTRY_TEXT);
        if (text) found.push({ store, key, title: source.title(key.match(source.pattern)!), text });
      } catch { /* An unreadable draft is left where it is. */ }
    }
  }
  return found;
}

export function removeLegacyNotes(notes: LegacyNote[]) {
  for (const note of notes) {
    try { storage(note.store).removeItem(note.key); } catch { /* Left in place; the person can clear it in the tool. */ }
  }
}
