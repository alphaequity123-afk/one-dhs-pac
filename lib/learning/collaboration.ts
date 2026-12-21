import courses from "../../data/reference-pages/learn/collaboration-courses.json";

/**
 * Teams and Cross-Collaboration (/learn/collaboration), moved from the original application (repo B
 * lib/learning/collaboration-collection.ts and app/learn/collaboration/page.tsx). The 99 courses, their order,
 * topics and levels are data/reference-pages/learn/collaboration-courses.json, read from the original page.
 *
 * Every choice of focus and level is a page built ahead of time at its own address (collaborationHref), so no choice
 * needs a fresh render; next.config.ts sends the original `?focus=` and `?level=` addresses there.
 */
export const COLLABORATION_FOCUSES = [
  { id: "teams", title: "Strengthen your team", description: "Build trust, make room for different perspectives, and work through everyday decisions together.", example: "Start here when a meeting leaves some voices unheard, a new colleague needs a welcome, or your team wants to work through a disagreement." },
  { id: "cross-unit", title: "Work across DSD and ADSA", description: "Connect responsibilities, improve handoffs, and work through priorities shared by more than one team.", example: "Start here when work moves between units, a policy change needs several teams, or it is unclear who carries the next step." },
  { id: "partners", title: "Collaborate with partners", description: "Build useful partnerships with agencies, counties, providers, and communities, with a clear purpose and meaningful participation.", example: "Start here when partners are shaping a decision, a joint group needs direction, or people need to hear how their contributions were used." },
] as const;

export const COLLABORATION_LEVELS = [
  { id: "foundation", title: "Foundation" },
  { id: "intermediate", title: "Intermediate" },
  { id: "advanced", title: "Advanced" },
] as const;

export type CollaborationFocus = typeof COLLABORATION_FOCUSES[number]["id"];
export type CollaborationLevel = typeof COLLABORATION_LEVELS[number]["id"];
export type CollaborationFilters = { focus?: CollaborationFocus; level?: CollaborationLevel };
export type CollaborationCourse = { id: string; title: string; summary: string; focus: CollaborationFocus; level: CollaborationLevel; category: string };

export const COLLABORATION_COURSES = courses as CollaborationCourse[];

export function normalizeCollaborationFilters(query: { focus?: string; level?: string }): CollaborationFilters {
  const level = (query.level ?? "").toLowerCase().replace(/^foundations$/, "foundation");
  return {
    focus: COLLABORATION_FOCUSES.find(item => item.id === query.focus)?.id,
    level: COLLABORATION_LEVELS.find(item => item.id === level)?.id,
  };
}

/** Each choice has its own address: /learn/collaboration/teams, /learn/collaboration/advanced, /learn/collaboration/teams-advanced. */
export function collaborationHref(filters: CollaborationFilters = {}): string {
  const view = [filters.focus, filters.level].filter(Boolean).join("-");
  return `/learn/collaboration${view ? `/${view}` : ""}`;
}

export function collaborationCourses(filters: CollaborationFilters = {}): CollaborationCourse[] {
  return COLLABORATION_COURSES.filter(course => (!filters.focus || course.focus === filters.focus) && (!filters.level || course.level === filters.level));
}

export function parseCollaborationView(view: string): CollaborationFilters | null {
  const value = decodeURIComponent(view).toLowerCase();
  for (const focus of [undefined, ...COLLABORATION_FOCUSES.map(f => f.id)]) {
    const rest = focus ? (value === focus ? "" : value.startsWith(`${focus}-`) ? value.slice(focus.length + 1) : null) : value;
    if (rest === null) continue;
    if (!rest) { if (focus) return { focus }; continue; }
    const { level } = normalizeCollaborationFilters({ level: rest });
    if (level) return { focus, level };
  }
  return null;
}

/** The fifteen choices, each a page built ahead of time. */
export function collaborationViews(): string[] {
  const choices: CollaborationFilters[] = [
    ...COLLABORATION_FOCUSES.map(f => ({ focus: f.id })), ...COLLABORATION_LEVELS.map(l => ({ level: l.id })),
    ...COLLABORATION_FOCUSES.flatMap(f => COLLABORATION_LEVELS.map(l => ({ focus: f.id, level: l.id }))),
  ];
  return choices.map(filters => collaborationHref(filters).split("/").pop()!);
}

/** next.config.ts: the original page's query addresses (?focus=, ?level=) open the page for that choice. */
export function collaborationRedirects() {
  const focus = `(?<focus>${COLLABORATION_FOCUSES.map(f => f.id).join("|")})`;
  const level = "(?<level>[Ff]oundations?|[Ii]ntermediate|[Aa]dvanced)";
  return [
    { source: "/learn/collaboration", has: [{ type: "query" as const, key: "focus", value: focus }, { type: "query" as const, key: "level", value: level }], destination: "/learn/collaboration/:focus-:level", permanent: false },
    { source: "/learn/collaboration", has: [{ type: "query" as const, key: "focus", value: focus }], destination: "/learn/collaboration/:focus", permanent: false },
    { source: "/learn/collaboration", has: [{ type: "query" as const, key: "level", value: level }], destination: "/learn/collaboration/:level", permanent: false },
  ];
}
