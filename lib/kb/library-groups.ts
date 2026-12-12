import dsdPurposes from "../../data/discovery/dsd-collection-purposes.json";

export const LIBRARY_GROUPS = [
  { id: "learning", title: "Learning and development", collections: ["courses", "interactive-training", "leading-others", "leadership-learning", "cultural-intelligence", "curricula-clas-and-other-lessons", "curricula-water-we-swim-in-self-directed"] },
  { id: "tools", title: "Policies and practical tools", collections: ["staff-library", "disability-services-policies", "equity-policy-and-framework", "equity-data"] },
  { id: "communities", title: "Communities and partnerships", collections: ["minnesota-communities", "community-organizations", "community-outreach"] },
  { id: "reference", title: "Program information and reference", collections: ["program-foundation", "cultural-calendar", "reading-collection"] },
] as const;

export const COLLECTION_DESCRIPTIONS: Record<string, string> = {
  "courses": "Explore courses on culture, equity and the decisions you face at work.",
  "interactive-training": "Work through interactive learning with versions for different job families.",
  "leading-others": "Explore leadership courses built around workplace and service decisions.",
  "leadership-learning": "Find leadership readings and resources to support reflection and practice.",
  "cultural-intelligence": "Explore perspectives on culture, communication and learning across differences.",
  "curricula-clas-and-other-lessons": "Find lessons on culturally and linguistically appropriate services and applying them in your work.",
  "curricula-water-we-swim-in-self-directed": "Courses built on real service and workplace situations, at three levels.",
  "staff-library": "Find practical guidance for meetings, communication, access and everyday workplace decisions.",
  "disability-services-policies": "Explore policies and guidance that shape disability services.",
  "equity-policy-and-framework": "Review the policy and framework that guide the programâ€™s equity work.",
  "equity-data": "Explore data resources to inform questions about equity and access.",
  "minnesota-communities": "Learn about Minnesota communities, their histories, perspectives and experiences.",
  "community-organizations": "Browse organization profiles to learn about community services and areas of work.",
  "community-outreach": "Explore organizations connected with DSD and their work with people with disabilities.",
  "program-foundation": "Understand the programâ€™s purpose, approach and supporting materials.",
  "cultural-calendar": "Explore cultural observances and dates with context for learning and planning.",
  "reading-collection": "Browse books and reading summaries that offer perspectives on culture, identity and equity.",
};

export function groupLibraryCollections<T extends { id: string }>(collections: T[], unit: "dhs" | "dsd" = "dhs") {
  const assigned = new Set<string>();
  const purposes = unit === "dsd" ? dsdPurposes : LIBRARY_GROUPS;
  const groups = purposes.map(group => ({
    id: group.id, title: group.title,
    collections: group.collections.flatMap(id => {
      const collection = collections.find(item => item.id === id);
      if (!collection) return [];
      assigned.add(id);
      return [collection];
    }),
  })).filter(group => group.collections.length);
  const remaining = collections.filter(item => !assigned.has(item.id));
  return remaining.length ? [...groups, { id: "more", title: "More collections", collections: remaining }] : groups;
}

/** Display names that replace a stored collection title. */
export const COLLECTION_TITLES: Record<string, string> = {
  "curricula-water-we-swim-in-self-directed": "Practice for the Moments That Matter",
};
export function collectionTitle(id: string, title: string) { return COLLECTION_TITLES[id] ?? title; }
