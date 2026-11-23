/**
 * Owner rule (2026-11-18): the program does not use Minnesota Management and Budget's leader-competency labels.
 * Imported text keeps what it teaches about the State's competency guide, in the program's own words.
 * Specific sentences come first so they read naturally; the general names follow.
 */
const PHRASES: Array<[RegExp, string]> = [
  [/the State's Leading Self competency/g, "the State's leader competency on self-awareness and growth"],
  [/places Leading Self first/g, "places self-awareness and growth first"],
  [/Supports the Leading Self definition/g, "Supports the self-awareness and growth definition"],
  [/Supports Leading Self,/g, "Supports the self-awareness and growth competency,"],
  [/proficient behaviors for Leading Others/g, "proficient behaviors for developing people"],
  [/Leading the Organization stages/g, "direction-setting stages"],
  [/the Leading Others item/g, "the developing-people item"],
  [/expert description for leading others/g, "expert description for developing people"],
  [/under Leading the Organization/g, "under setting direction"],
  [/\bLeading Self\b/g, "Self-awareness and growth"],
  [/\bLeading Others\b/g, "Developing people"],
  [/\bLeading the Organization\b/g, "Direction and priorities"],
  [/\bLeading Outside the Organization\b/g, "Partners and communities"],
  [/\bGetting Work Done\b/g, "Planning and delivery"],
  [/\bLeading with DE(?:AI|IA)\b/g, "Fair access and inclusion"],
];
const ANY = /expert description for leading others|Leading Self|Leading Others|Leading the Organization|Leading Outside the Organization|Getting Work Done|Leading with DE(?:AI|IA)/;

export function withoutRetiredLabels(text: string): string {
  if (!text || !ANY.test(text)) return text;
  return PHRASES.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text);
}
