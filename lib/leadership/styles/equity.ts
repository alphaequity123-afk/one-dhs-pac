/**
 * Where each style tends to sit in relation to advancing equity, following the program's leadership styles guide
 * (the opening of each style's "How it affects staff and fair service"). Placement describes styles, never people.
 */
export type EquityZone = { id: string; label: string; note: string; styles: string[] };

export const EQUITY_ZONES: EquityZone[] = [
  { id: "against", label: "Works against equity", note: "Undermines the conditions equity needs.", styles: ["authoritarian", "laissez-faire"] },
  { id: "mixed", label: "Double-edged", note: "Helps or harms depending on how it is used.", styles: ["directive", "transactional", "procedural", "charismatic", "participative"] },
  { id: "foundation", label: "Strong foundation, used with care", note: "Builds equity when its blind spot is watched.", styles: ["transformational", "adaptive-situational", "empowering", "shared", "servant", "coaching", "ethical"] },
  { id: "advances", label: "Most directly advances equity", note: "Changes systems and daily experience.", styles: ["transformative", "inclusive"] },
];

/**
 * The leadership collection (owner, 2026-12-23): a short opening course, then the 16 styles in two groups. Every course asks
 * how the style advances equity and where it can get in the way. The groups follow the zones above: "Lead for equity" holds
 * the styles that most directly advance equity and the strong foundations; "Use with care" holds the double-edged styles and
 * the two that work against equity, which are here so that people can recognize them.
 */
export type CollectionGroup = { id: string; title: string; note: string; styles: string[] };
export const LEADERSHIP_START = { title: "Know your leadership style", note: "Notice the style you reach for, and what it feels like to others.", href: "/learn/slides/leadership-start-here" };
export const LEADERSHIP_COLLECTION: CollectionGroup[] = [
  { id: "lead-for-equity", title: "Lead for equity", note: "Styles that share power, remove barriers, or build the ground for both. A good place to begin.", styles: ["inclusive", "transformative", "shared", "empowering", "servant", "coaching", "ethical", "transformational", "adaptive-situational"] },
  { id: "use-with-care", title: "Use with care", note: "Styles that fit some moments, and can shut people out when they become a habit.", styles: ["participative", "directive", "transactional", "procedural", "charismatic", "laissez-faire", "authoritarian"] },
];

/** One slide course per style. The earlier video courses' records and files are kept; the applications no longer lead to them from here. */
const COURSES = LEADERSHIP_COLLECTION.flatMap(group => group.styles);
export function styleCourseHref(slug: string) {
  return COURSES.includes(slug) ? `/learn/slides/leadership-${slug}` : null;
}
