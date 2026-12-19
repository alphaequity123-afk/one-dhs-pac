import { paths } from "./content.ts";

export const mainLinks:readonly (readonly [string,string])[] = [
  ["Home","/"], ["Learn","/pathways/learn"], ["Plan","/pathways/plan"], ["Act","/pathways/act"],
  ["Leadership","/pathways/leadership"], ["Communities",paths.communities]
];
export const programLinks = [
  ...mainLinks,
  ["Your work",paths.work],["Workplace",paths.workplace],["Across DHS",paths.areas],["Topics A–Z",paths.topics],
  ["Practice a situation","/pathways/practice"],["Start with an ADSA goal","/pathways/goals"],
  ["Begin with equity", paths.start],["Courses and learning pathways",paths.learn],["Leadership development",paths.leadership],
  ["Equity Analysis Toolkit", "/learn/equity-toolkit"],["Program integrity", "/program-integrity"],
  ["Culture Navigator", "/culture-navigator"],["Library", paths.library],["Audio library", "/audio-library"],["Support", "/support"]
] as const;
export function currentSection(pathname: string):string|undefined {
  const path = pathname.replace(/\/$/, "") || "/";
  const under = (prefix: string) => path === prefix || path.startsWith(prefix + "/");
  if (under(paths.leadership) || under("/leadership") || under("/pathways/leadership")) return "/pathways/leadership";
  if (path.startsWith("/r/community-")||under(paths.communities)) return paths.communities;
  if (under("/pathways")) {
    const phase=path.split("/").at(-1);
    return phase==="plan"||phase==="goals"?"/pathways/plan":phase==="act"||phase==="review"?"/pathways/act":"/pathways/learn";
  }
  if (under("/decisions")||under("/equity-review")||under("/learn/equity-toolkit"))return "/pathways/plan";
  if (under("/work-packets")||under("/document-review"))return "/pathways/act";
  if ([paths.start,paths.learn,"/courses","/trainings","/practice","/r","/practice-tracks"].some(under))return "/pathways/learn";
  return mainLinks.find(([, url]) => under(url))?.[1];
}
