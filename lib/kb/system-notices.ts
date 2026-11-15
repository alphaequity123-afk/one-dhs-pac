/**
 * Owner decision 2026-11-15: readings carry no system language about participation
 * ("Participation is optional.", "Learning is voluntary.", score and credit disclaimers).
 * Only whole, exact boilerplate sentences are removed here. Sentences that pair such words
 * with a real duty (for example reporting to HR) are left for editorial review.
 */
const REMOVE = [
  "Participation is optional.",
  "Participation in this learning is voluntary.",
  "Learning is voluntary.",
  "Participation is voluntary.",
  "Learning and reflection are voluntary.",
  "Voluntary and self-directed: no score, no ranking, no completion requirement, and you can keep personal reflections in your own notes.",
  "Voluntary and self-directed: no score, no ranking, no completion requirement.",
  "Participation in this program is voluntary and does not replace required training.",
  "Participation is voluntary and does not count toward DHS-required training credits unless management, a director or DHS leadership expressly approves an exception.",
  "Category: Optional learning",
];
const REPLACE: Array<[string, string]> = [
  ["Participation is voluntary and lessons can be opened in any order.", "Lessons can be opened in any order."],
  ["Participation is voluntary, and every lesson is open without prerequisites.", "Every lesson is open without prerequisites."],
  ["For optional practice, choose", "For practice, choose"],
];
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const REMOVERS = REMOVE.map(sentence => new RegExp(`(^|[\\s>])${escape(sentence)}(?=\\s|$|<)[ \\t]*`, "g"));

export function withoutSystemNotices(text: string): string {
  if (!text || !/oluntary|optional/i.test(text)) return text;
  let out = text;
  for (const [before, after] of REPLACE) out = out.split(before).join(after);
  for (const remover of REMOVERS) out = out.replace(remover, "$1");
  if (out === text) return text;
  // Tidy what the removed sentences leave behind: doubled spaces, bullet marks with nothing after them, extra blank lines.
  return out.replace(/[ \t]{2,}/g, " ").replace(/^[ \t]*[•\-][ \t]*$/gm, "").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").replace(/^\s+/, "").trimEnd() + (text.endsWith("\n") ? "\n" : "");
}
