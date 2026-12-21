import briefs from "@/data/blocks/ref-community-briefs.json";

/**
 * Community names as the Community Outreach and Engagement pages show them (the wording of the original One DSD
 * pages), limited to communities that have a brief page in this application (/minnesota-communities/<id>), so every
 * community link answers. Native communities are never listed here (owner rule: those pages defer to the Office of
 * Indian Affairs and the department's Tribal relations offices).
 */
const ORIGINAL_TITLES: Record<string, string> = {
  "african-american": "African American Minnesota",
  amharic: "Amharic-speaking Minnesota",
  "arabic-speaking": "Arabic-speaking Minnesota",
  burmese: "Burmese Minnesota",
  chinese: "Chinese Minnesota",
  "deaf-deafblind-hard-of-hearing": "Deaf, DeafBlind, and hard of hearing Minnesotans",
  ethiopian: "Ethiopian Minnesota",
  hmong: "Hmong Minnesota",
  indian: "Indian (Asian Indian) Minnesota",
  karen: "Karen Minnesota",
  korean: "Korean Minnesota",
  lao: "Lao Minnesota",
  latino: "Latino Minnesota",
  liberian: "Liberian Minnesota",
  oromo: "Oromo Minnesota",
  rural: "Rural and Greater Minnesota",
  "russian-speaking": "Russian-speaking Minnesota",
  somali: "Somali Minnesota",
  vietnamese: "Vietnamese Minnesota",
};

const BRIEF_IDS = new Set(briefs.items.map(item => item.id.replace(/^community-/, "")));

/** The shown name of a community with a brief page, or undefined. */
export function communityTitle(id: string): string | undefined {
  return BRIEF_IDS.has(id) ? ORIGINAL_TITLES[id] : undefined;
}

export const communityHref = (id: string) => `/minnesota-communities/${id}`;

/** Communities with a page, sorted by name. */
export function linkedCommunities(ids: Iterable<string>): string[] {
  return [...new Set(ids)].filter(id => communityTitle(id)).sort((a, b) => communityTitle(a)!.localeCompare(communityTitle(b)!));
}
