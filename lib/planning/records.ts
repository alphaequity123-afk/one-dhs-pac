/**
 * Personal action plans, decision records and reflections (/my-work/action-plan, /decision-records, /reflections):
 * plain, typed field lists kept in the person's own browser. Moved from the original One DSD application at step 11
 * of docs/ONE-CODEBASE-PLAN.md (lib/implementation/records.ts there). The storage keys and the saved shape are the
 * original's, so records made on the original pages open here in the same browser. The team-space copy of a
 * decision record (an original-application team tool, plan step 13) was not moved; a record that carries its
 * reference keeps it untouched.
 */
export const RECORD_STORAGE_KEYS = { "action-plan": "one-dsd-action-plans-v1", "decision-record": "one-dsd-decision-records-v1", reflection: "one-dsd-reflections-v1" } as const;

export type RecordField = { key: string; label: string; help: string; kind?: "text" | "long" | "date" | "choice"; choices?: string[] };
export type RecordKind = "action-plan" | "decision-record" | "reflection";
export type LocalRecord = { id: string; kind: RecordKind; title: string; createdAt: string; updatedAt: string; fields: Record<string, string>; teamRecordId?: string };
export type RecordBook = { version: 1; records: LocalRecord[] };

export const ACTION_PLAN_FIELDS: RecordField[] = [
  { key: "source", label: "What I learned from", help: "The lesson, practice or reading that prompted this plan." },
  { key: "insight", label: "What I want to carry forward", help: "One idea, in your own words, that you want to act on.", kind: "long" },
  { key: "commitment", label: "What I will do next", help: "Identify a specific step within your responsibility. The evidence may support retaining a practice, making a change, checking a question or seeking the responsible review.", kind: "long" },
  { key: "situation", label: "Where and when it will happen", help: "The meeting, task or moment where you will try it. A real date helps." },
  { key: "firstStep", label: "My first small step this week", help: "A manageable first step; note any information, support or authorization needed before proceeding." },
  { key: "involve", label: "Who I will involve or tell", help: "A colleague, supervisor or the people affected. Naming a role is enough." },
  { key: "obstacle", label: "What might get in the way, and my plan for it", help: "If this happens, then I will...", kind: "long" },
  { key: "reviewDate", label: "Review date", help: "The form starts with a thirty-day review date. Adjust it to the work and any required timing.", kind: "date" },
  { key: "happened", label: "At review: what happened", help: "What you tried and what you noticed. Leave out client, case, health and personnel details.", kind: "long" },
  { key: "changed", label: "At review: what changed for the people affected", help: "Separate what you observed from what you hope.", kind: "long" },
  { key: "next", label: "At review: keep, adjust or stop", help: "Your next step after the review.", kind: "choice", choices: ["", "Keep doing it", "Adjust it", "Stop and try something else"] },
];

export const DECISION_RECORD_FIELDS: RecordField[] = [
  { key: "decision", label: "The decision", help: "What is being decided, by whom, and by when.", kind: "long" },
  { key: "authority", label: "Person or area responsible", help: "The role that holds authority for this decision." },
  { key: "affected", label: "Who is affected", help: "Groups of people who receive, deliver or pay for the service. Describe groups, not individuals.", kind: "long" },
  { key: "heard", label: "What we heard, and from whom", help: "Input from people affected and how it was gathered.", kind: "long" },
  { key: "evidence", label: "Evidence and gaps", help: "What the evidence shows, what is inference, and what is not yet known.", kind: "long" },
  { key: "options", label: "Options considered", help: "At least two, including keeping the current practice.", kind: "long" },
  { key: "choice", label: "What we chose and why", help: "The reasoning a reader can follow later.", kind: "long" },
  { key: "toolkit", label: "Equity Analysis Toolkit", help: "Whether the Toolkit was used and where its record is kept.", kind: "choice", choices: ["", "Used for this decision", "Not required for this decision", "Planned before final approval"] },
  { key: "followUp", label: "How people will hear what happened to their input", help: "Who closes the loop, how and when." },
  { key: "reviewDate", label: "Review date", help: "When to revisit the decision and its effects.", kind: "date" },
];

/** The kinds of reflection a person can choose from. The same three questions serve them all. */
export const REFLECTION_KINDS = ["After a lesson", "A moment that mattered", "After a project or a stretch task", "At the end of a path", "What I am leaving in place"] as const;

export const REFLECTION_FIELDS: RecordField[] = [
  { key: "type", label: "Kind of reflection", help: "Choose the one that fits. The three questions below work for all of them.", kind: "choice", choices: ["", ...REFLECTION_KINDS] },
  { key: "about", label: "What this is about", help: "The lesson, the moment or the piece of work. A few words are enough." },
  { key: "what", label: "What happened", help: "What you saw, heard or did. Stay with what you observed. Leave out client, case, health and personnel details.", kind: "long" },
  { key: "soWhat", label: "Why it matters", help: "What it shows you about access, fairness or how your team works, and about your own part in it.", kind: "long" },
  { key: "nowWhat", label: "What I will do next", help: "One thing you will keep, change or try. Start with a verb.", kind: "long" },
  { key: "reviewDate", label: "When I will look back", help: "The form starts with a one-week review date. Choose a date that lets you examine the experience without assuming a fixed period will establish its effects.", kind: "date" },
  { key: "lookBack", label: "Looking back: what I notice now", help: "Come back on that date. What changed, for whom, and what would you do differently?", kind: "long" },
];

export const FIELDS_FOR: Record<RecordKind, RecordField[]> = { "action-plan": ACTION_PLAN_FIELDS, "decision-record": DECISION_RECORD_FIELDS, reflection: REFLECTION_FIELDS };
export const RECORD_LABEL: Record<RecordKind, string> = { "action-plan": "Action plan", "decision-record": "Decision record", reflection: "Reflection" };
const DEFAULT_TITLE: Record<RecordKind, string> = { "action-plan": "My action plan", "decision-record": "Decision record", reflection: "My reflection" };
/** How far ahead the look-back date starts: a month for a plan or a decision, a week for a reflection. */
const REVIEW_AFTER_DAYS: Record<RecordKind, number> = { "action-plan": 30, "decision-record": 30, reflection: 7 };
/** The field a person fills in when they look back. A record with a date that has come and this field still empty is ready to revisit. */
const LOOK_BACK_FIELD: Partial<Record<RecordKind, string>> = { "action-plan": "happened", reflection: "lookBack" };

/** A calendar date in the person's own time zone, as YYYY-MM-DD. */
export function localDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** True when the record's look-back date has arrived and nothing has been written about it yet. `today` is a YYYY-MM-DD date. */
export function lookBackDue(record: LocalRecord, today: string): boolean {
  const field = LOOK_BACK_FIELD[record.kind];
  const date = record.fields.reviewDate;
  return Boolean(field && /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") && date <= today && !record.fields[field]?.trim());
}
export const MAX_FIELD = 4000;
export const MAX_TITLE = 160;
export const MAX_RECORDS = 60;

function isRecord(value: unknown): value is Record<string, unknown> { return !!value && typeof value === "object" && !Array.isArray(value); }

export function validRecord(value: unknown, kind?: RecordKind): value is LocalRecord {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id || typeof value.title !== "string" || value.title.length > MAX_TITLE) return false;
  if (typeof value.kind !== "string" || !Object.hasOwn(FIELDS_FOR, value.kind)) return false;
  if (kind && value.kind !== kind) return false;
  if (typeof value.createdAt !== "string" || typeof value.updatedAt !== "string" || !isRecord(value.fields)) return false;
  const allowed = new Set(FIELDS_FOR[value.kind as RecordKind].map(field => field.key));
  for (const [key, text] of Object.entries(value.fields)) if (!allowed.has(key) || typeof text !== "string" || text.length > MAX_FIELD) return false;
  return value.teamRecordId === undefined || typeof value.teamRecordId === "string";
}

export function emptyRecord(kind: RecordKind, id: string, now: Date, prefill: Record<string, string> = {}): LocalRecord {
  const fields: Record<string, string> = {};
  for (const field of FIELDS_FOR[kind]) fields[field.key] = "";
  const later = new Date(now.getFullYear(), now.getMonth(), now.getDate() + REVIEW_AFTER_DAYS[kind]);
  const review = localDate(later);
  fields.reviewDate = review;
  for (const [key, text] of Object.entries(prefill)) if (key in fields) fields[key] = text.slice(0, MAX_FIELD);
  const stamp = now.toISOString();
  return { id, kind, title: prefill.title?.slice(0, MAX_TITLE) || DEFAULT_TITLE[kind], createdAt: stamp, updatedAt: stamp, fields };
}

/** The original's prompts for each kind of reflection (lib/content/leadership-journey.ts there). */
export const REFLECTION_PROMPTS: readonly { kind: string; when: string; questions: readonly string[] }[] = [
  { kind: "After a lesson", when: "A few minutes, the same day.", questions: ["What stood out?", "Why does it matter for the work I do?", "What will I try?"] },
  { kind: "A moment that mattered", when: "When something at work helped or got in the way of fair access or a good team.", questions: ["What happened, as I saw it?", "Who was affected, and how do I know?", "What was my part, and what would I do next time?"] },
  { kind: "After a project or a stretch task", when: "Soon after it ends, while it is fresh.", questions: ["What did we set out to do?", "What happened?", "Why was there a difference?", "What will we keep, change or stop?"] },
  { kind: "At the end of a path", when: "When you have finished the lessons you chose.", questions: ["What do I do differently now?", "What have I seen that tells me so?", "What is still hard?", "What comes next?"] },
  { kind: "What I am leaving in place", when: "For leaders who set direction, once or twice a year.", questions: ["What will still be in place after me?", "What barriers remain?", "What will I personally do differently?"] },
];

/** A saved collection, or an empty one when nothing is saved. Records that do not match the shape are left out. */
export function loadBook(raw: string | null): RecordBook {
  if (!raw) return { version: 1, records: [] };
  try {
    const parsed = JSON.parse(raw);
    if (isRecord(parsed) && parsed.version === 1 && Array.isArray(parsed.records)) return { version: 1, records: parsed.records.filter(record => validRecord(record)) as LocalRecord[] };
  } catch { /* unreadable: start over without throwing away the raw value */ }
  return { version: 1, records: [] };
}

function escapeHtml(value: string): string { return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

export function recordText(record: LocalRecord): string {
  const lines = [`${RECORD_LABEL[record.kind]}: ${record.title}`, `Last updated ${record.updatedAt.slice(0, 10)}`, ""];
  for (const field of FIELDS_FOR[record.kind]) lines.push(field.label, record.fields[field.key]?.trim() || "(not yet written)", "");
  lines.push("This is an exported copy. Any copy saved in a browser is separate; manage each according to the requirements that apply to your work.");
  return lines.join("\n");
}

/** A Word-readable document (HTML saved with a .doc name), so no conversion service is needed. */
export function recordWordDocument(record: LocalRecord): string {
  const body = FIELDS_FOR[record.kind].map(field => `<h2>${escapeHtml(field.label)}</h2><p>${escapeHtml(record.fields[field.key]?.trim() || "(not yet written)").replace(/\n/g, "<br>")}</p>`).join("");
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${escapeHtml(record.title)}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.4}h1{font-size:18pt}h2{font-size:12pt;margin-top:14pt}</style></head><body><h1>${escapeHtml(record.title)}</h1><p>${RECORD_LABEL[record.kind]}. Last updated ${record.updatedAt.slice(0, 10)}.</p>${body}</body></html>`;
}

export function fileName(record: LocalRecord, extension: string): string {
  const base = record.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || record.kind;
  return `${base}.${extension}`;
}
