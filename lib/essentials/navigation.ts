import { navigation, paths } from "./content.ts";

// Shared page and menu destinations for One DSD.
export const mainLinks = navigation.map(([key, label]) => [label, paths[key]] as const);
export const programLinks = [
  ...mainLinks,
  ["Begin with equity", paths.start],
  ["Equity Analysis Toolkit", "/learn/equity-toolkit"],
  ["The six ADSA equity goals", "/learn/adsa-goals"],
  ["Review a document", "/document-review"],
  ["Write a notice or agenda", "/work-packets"],
  ["Practice a decision", "/practice-tracks"],
  ["Compare a decision together", "/learn/leadership/shared-decision-review"],
  ["Inside DSD", paths.inside],
  ["Culture Calendar", "/calendar"],
  ["Research and evidence", "/research-and-evidence"],
  ["Help using One DSD", "/user-guide"],
  ["Program integrity", "/program-integrity"],
  ["Prepare for a conversation", "/culture-navigator"],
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
