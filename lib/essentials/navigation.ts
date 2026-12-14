import { navigation, paths } from "./content.ts";

// Render these links as document navigations. A Next RSC request bypasses
// the compact hubs and opens their long-form equivalents.
export const mainLinks = navigation.map(([key, label]) => [label, paths[key]] as const);
export const programLinks = [
  ...mainLinks,
  ["Begin with equity", paths.start],
  ["Equity Analysis Toolkit", "/learn/equity-toolkit"],
  ["Program integrity", "/program-integrity"],
  ["Navigator", "/culture-navigator"],
  ["Library", paths.library],
  ["Audio library", "/audio-library"],
  ["Support", "/support"],
] as const;

export function currentSection(pathname: string) {
  const path = pathname.replace(/\/$/, "") || "/";
  const under = (prefix: string) => path === prefix || path.startsWith(prefix + "/");
  if (under(paths.leadership) || under("/leadership")) return paths.leadership;
  if (under(paths.amplify) || under("/practice")) return paths.workplace;
  if (under("/courses") || under("/trainings") || under("/program-integrity") || under("/r/dhs-equity-analysis-toolkit")) return paths.learn;
  if (under("/decisions") || under("/work-packets") || under("/practice-tracks") || under("/document-review")) return paths.work;
  if (path.startsWith("/r/community-")) return paths.communities;
  return mainLinks.find(([, url]) => under(url))?.[1];
}
