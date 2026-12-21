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
