import words from "@/data/explainer-words.json";
import { currentUnit } from "@/lib/unit";

type Passage = { heading?: string; text: string };

/** One DHS pages don't carry One DSD's name; there the division is named instead. */
const DHS_NAMES: [string, string][] = [
  ["with One DSD as a worked example", "with the Disability Services Division as a worked example"],
  ["One DSD's language-access resources", "The division's language-access resources"],
  ["One DHS and One DSD People, Access and Culture", "One DHS People, Access and Culture"],
  ["the One DSD Self-Directed Learning Series", "the Self-Directed Learning Series"],
];

/**
 * What a narrated explainer said, as plain text (owner, 2026-12-23: no avatars and no videos of voices over cards; keep
 * the content where it matters). The words are the recording's own, only set in paragraphs: data/explainer-words.json.
 */
export function ExplainerWords({ id, open = false, title }: { id: keyof typeof words; open?: boolean; title: string }) {
  const dhs = currentUnit().id === "dhs";
  const said = (text: string) => dhs ? DHS_NAMES.reduce((t, [from, to]) => t.replaceAll(from, to), text) : text;
  return <details className="explainer-words" open={open}><summary>Read: {title}</summary>
    {(words[id] as Passage[]).map((passage, i) => <div key={i}>{passage.heading ? <p><strong>{passage.heading}</strong></p> : null}<p>{said(passage.text)}</p></div>)}
  </details>;
}
