import decisions from "./dsd-review.json";
import routes from "./dsd-pathways.json";
import shortcuts from "./practice-shortcuts.json";

// Both applications use the same editorial decisions. Only the audience labels vary.
export const groupedCourseSlugs = [...decisions, ...routes].map(row => row.slug);
export const courseDecision = (slug: string) => decisions.find(row => row.slug === slug);
export const relatedModules = (slug: string) => decisions.filter(row => row.target === slug && row.action === "Consolidate");
export const relatedReadings = (slug: string) => decisions.filter(row => row.target === slug && row.action === "Read only");
export const shortcut = (slug: string) => shortcuts.find(item => item.slug === slug);

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function catalogChoices(query: string, audience: "dsd" | "dhs") {
  const q = normalize(query);
  const matches = (value: string) => !query || (!!q && normalize(value).includes(q));
  const groups = new Map<string, typeof routes>();
  for (const route of routes) {
    let title = route.title;
    if (audience === "dhs") {
      if (route.href.endsWith("?version=executive")) title = "Executive leadership";
      if (route.href.endsWith("?version=managers")) title = "Managers and directors";
    }
    if (!matches(route.group + " " + title) && !matches(title + " " + route.group)) continue;
    const items = groups.get(route.group) ?? [];
    items.push({...route, title});
    groups.set(route.group, items);
  }
  const readings = decisions.filter(d => d.action === "Read only" && matches(d.title + " " + d.topic));
  const modules = query ? decisions.filter(d => {
    if (d.action !== "Consolidate") return false;
    const extra = shortcut(d.slug);
    return matches(d.title) || (extra && (matches(extra.label) || matches(extra.help) || extra.aliases.some(matches)));
  }) : [];
  return {groups, readings, modules, hasResults: Boolean(groups.size || readings.length || modules.length)};
}
