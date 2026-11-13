/** Shared text handling for import, search and Ask. Plain functions, no server imports, so scripts and tests can use them. */

const STOP = new Set(
  ("a an the of to for and or in on at by with from that this those these is are was were be been being it as if then than not no yes you we they i our your their " +
   "what who whom which how why when where into over after before also can may must should would could about such same just do does did have has had my me us them " +
   "his her its there here up out so very more most some any all each other another tell explain please give show find need want know get one dhs dsd").split(" "),
);

export function words(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s'-]/g, " ").split(/[\s-]+/)
    .map(w => w.replace(/^'+|'+$/g, "").replace(/'s$/, ""))
    .filter(w => w.length > 1 && !STOP.has(w));
}

/**
 * An OR query for Postgres full text search. A question rarely uses every word a passage uses,
 * so any matching word counts and ts_rank_cd rewards passages that match more of them, closer together.
 * Short acronyms such as ADA and IEP are kept.
 */
export function keywordQuery(question: string): string {
  const unique = [...new Set(words(question))].filter(w => /^[a-z0-9]+$/.test(w)).slice(0, 24);
  return unique.join(" | ");
}

export function normalizeWhitespace(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/[ \t ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

export function slugify(text: string, max = 80): string {
  return text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/, "");
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/** The old export flattened page data, so internal ids (course and lesson slugs) appear inside the text. They are noise for search and readers. */
export function stripInternalIds(text: string, extraIds: string[] = []): string {
  let out = text.replace(/\b(?:dc-[stli]\d+|div-[fia]\d+|ipe-\d+|idi|cq|gc|sm|di|dsd|pi|ei|ar|cv|sf)-[a-z0-9]+(?:-[a-z0-9]+){1,}\b/g, " ");
  for (const id of extraIds) if (id.length > 5) out = out.split(id).join(" ");
  return out.replace(/[ \t]{2,}/g, " ").trim();
}
