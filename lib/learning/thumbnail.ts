// Small, locally hosted versions of the program's photographs. Keep role
// variants of the same training tied to its scene, even in filtered results.
const named: Record<string, string> = {
  executive: "board", managers: "lead", supervisors: "group", "policy-program": "plan",
  "licensing-integrity": "conversation", "eligibility-public": "listen", "data-research": "meeting",
  "finance-contracts": "research", "enterprise-services": "team", "admin-support": "learn",
  "technology-partners": "meeting", "interpret-evidence": "meeting", "fund-services": "research",
  "write-policy": "plan", "design-service": "board", "hire-fairly": "conversation",
  "support-team": "group", "lead-change": "lead", "communicate-accessibly": "learn",
  "support-choice": "listen", "review-oversight": "plan", "engage-community": "community"
};
const subjects: [RegExp, string][] = [
  [/assertive[ -]communication/, "conversation"], [/cultural[ -]humility/, "listen"],
  [/psychological[ -]safety/, "board"], [/rate.setting|budget|financial|funding/, "research"],
  [/contract|grant|procure|purchas/, "conversation"], [/data|research|evaluat|technolog|analys/, "meeting"],
  [/communities|community|engage|partner/, "community"], [/lead|govern|supervis/, "lead"],
  [/safety|planning|strateg|design|organiz/, "plan"], [/accessib|disabil|service|choice|assess/, "listen"],
  [/language|accent|communicat|conflict|interview|feedback/, "conversation"],
  [/policy|writing|written|guidance|accountab/, "board"], [/employ|hire|hiring|workforce|team/, "team"],
  [/bias|culture|intercultural|belong|identity/, "group"]
];
export function thumbnail(id: string, title = "") {
  const subject = (id + " " + title).toLowerCase();
  const photo = Object.hasOwn(named,id) ? named[id] : subjects.find(([pattern]) => pattern.test(subject))?.[1];
  const general = ["learn", "group", "listen", "meeting", "plan", "board"];
  const slot = Array.from(id).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
  return "/essentials/" + (photo ?? general[slot % general.length]) + "-small.avif";
}
