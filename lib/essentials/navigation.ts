import { paths } from "./content.ts";

export const mainLinks:readonly (readonly [string,string])[] = [
  ["Home","/"], ["Learn","/pathways/learn"], ["Practice","/pathways/practice"],
  ["Plan","/pathways/plan"], ["Act","/pathways/act"], ["Across DHS",paths.areas],
  ["Leadership","/pathways/leadership"], ["Workplace",paths.workplace],
  ["Communities",paths.communities], ["Topics A–Z",paths.topics]
];
export const programLinks = [
  ...mainLinks,
  ["Your work",paths.work],["Help confirm an assessment","/pathways/assessment"],
  ["Start with an ADSA goal","/pathways/goals"],["Begin with equity", paths.start],
  ["Meet Denise and Aunt Jo","/community-stories#brief/african-american"],
  ["42 community stories","/community-stories#briefs"],
  ["Courses and learning pathways",paths.learn],["Leadership development",paths.leadership],
  ["Equity Analysis Toolkit","/community-stories#home"],["Equity analysis resources","/learn/equity-toolkit"],
  ["Program integrity", "/program-integrity"],["Culture Navigator", "/culture-navigator"],
  ["Library", paths.library],["Audio library", "/audio-library"],["Support", "/support"]
] as const;
export function currentSection(pathname: string):string|undefined {
  const path = pathname.replace(/\/$/, "") || "/";
  const under = (prefix: string) => path === prefix || path.startsWith(prefix + "/");
  if (under(paths.leadership) || under("/leadership") || under("/pathways/leadership")) return "/pathways/leadership";
  if (path.startsWith("/r/community-")||under(paths.communities)||under("/community-stories")) return paths.communities;
  if (under("/pathways")) {
    const phase=path.split("/").at(-1);
    if(phase==="practice"||phase==="assessment")return "/pathways/practice";
    if(phase==="plan"||phase==="goals")return "/pathways/plan";
    if(phase==="act"||phase==="review")return "/pathways/act";
    return "/pathways/learn";
  }
  if (under("/decisions")||under("/equity-review")||under("/learn/equity-toolkit"))return "/pathways/plan";
  if (under("/work-packets")||under("/document-review"))return "/pathways/act";
  if (["/practice","/staff-scenarios","/practice-tracks",paths.practice].some(under))return "/pathways/practice";
  if ([paths.start,paths.learn,"/courses","/trainings","/r"].some(under))return "/pathways/learn";
  return mainLinks.find(([, url]) => under(url))?.[1];
}
