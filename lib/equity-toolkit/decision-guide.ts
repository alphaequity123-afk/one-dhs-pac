import scenarios from "../../data/equity-toolkit/decision-examples.json" with { type: "json" };
import mapping from "../../data/equity-toolkit/routing.json" with { type: "json" };
import type { ResourceDocument } from "@/lib/downloads/model";

export const toolkitHome = "/learn/equity-toolkit/resources";
export const toolkitSlug = "dhs-equity-analysis-toolkit";
export const policy = "https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf";
export const areas = scenarios;
export const steps = mapping.toolkit.steps;
export const examples = areas.flatMap(area => area.examples.map(example => ({ ...example, area: area.id, setting: area.label })));
export type Scenario = (typeof examples)[number];
export const findExample = (id: unknown) => typeof id === "string" ? examples.find(e=>e.id===id) : undefined;
export const guideHref = (id: string) => toolkitHome + "?example=" + encodeURIComponent(id);
export const worksheet = (id: string, step = 1) => "/learn/equity-toolkit?example=" + encodeURIComponent(id) + "#analysis-" + step;

const questions: Record<string, [string,string]> = {
  policy: ["What would show that the revised policy works for people with different circumstances?", "Compare the paths people take under the existing rule. What happens to the requests that never reach a decision?"],
  legislation: ["What change should people experience if the proposal passes?", "Check the assumptions in the estimate against the time and expense a household would face."],
  budget: ["What access should the budget protect, and whose costs might move elsewhere?", "Compare planned spending with unmet demand and the costs people cover themselves."],
  strategy: ["What change should people be able to describe by the next planning cycle?", "Compare the target with what people experience. Which groups disappear in the overall trend?"],
  "area-leadership": ["What outcome should hold across every area that depends on the shared resource?", "Compare volume, urgency and unresolved needs across areas. Whose needs do the totals miss?"],
  "division-leadership": ["What difference should the decision make for staff and the people they serve?", "Look at requests, delays and staff feedback across units and shifts. What could explain the differences?"],
  projects: ["What would a successful pilot demonstrate before you expand it?", "Which sites, shifts or handoffs have yet to be tested under ordinary working conditions?"],
  training: ["What should participants be able to do in their work after this session?", "Compare invitations, attendance, hands-on practice and access to feedback. Where does participation drop?"],
  procedures: ["What should people be able to do without an exception or an informal contact?", "Trace a request through the procedure, including repeat contacts, waits and personal costs."],
  committee: ["How will people who raise an issue know they had a voice in the decision?", "Compare sections represented, concerns received and responses given. Protect identities when the groups are small."],
  technology: ["What should someone be able to complete independently from sign-in to confirmation?", "Compare completion and recovery across devices and access needs. Check who is absent from usage data."],
  workforce: ["What opportunity should people have at this point in the employee life cycle?", "Compare who was eligible, who knew, who took part and who advanced. Keep small groups private."],
  engagement: ["What can participants still change, and who will decide?", "Compare who was invited with who could influence the decision before it closed."],
  procurement: ["What capacity does the work require, and who has a fair opportunity to demonstrate it?", "Compare who could access the materials, submit an offer and deliver the work. Where did participation narrow?"],
  recovery: ["What essential service or deadline should people be able to reach during disruption?", "Compare the oldest unresolved requests across channels, including those missing from the main system."],
  service: ["What outcome matters to the person using this service?", "Trace the whole service from request to completion. Who had to return, wait or start again?"],
  other: ["What result would matter to the people affected?", "Check the time period, who is counted and whose outcome is unknown."],
};

export function prompts(e: Scenario) {
  if ("prompts" in e && e.prompts) return e.prompts;
  return [...questions[e.area],
    "Invite input before deciding. What would you ask the people closest to this choice? Consider " + (e.voices || "people affected").replace(/^./,l=>l.toLowerCase()) + ".",
    "Compare these options. Who gains, who takes on extra work, and what third option might address the tradeoff?",
    "Who can authorize a change? Name a first action, a person responsible and a way to respond if the approach leaves someone out.",
    e.review + " What finding would lead you to revise the decision?",
  ];
}
const normalize = (s:string) => " " + s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim()+" ";
/** Match a named situation, never an asserted policy obligation. No user text leaves the caller. */
export function suggestExample(question: string, route?: string | null) {
  const words = normalize(question);
  const exact = examples.find(e=>normalize(e.question) === words);
  if (exact) return exact;
  const score = (terms:string[])=>Math.max(0,...terms.map(t=>words.includes(normalize(t)) ? t.length : 0));
  const ranked = examples.map(e=>({e,weight:score(e.terms)*3 + score(areas.find(a=>a.id===e.area)!.terms) + (e.route===route ? 1 : 0)}));
  const top=ranked.sort((a,b)=>b.weight-a.weight)[0];
  return top?.weight ? top.e : undefined;
}
export function toolkitGuide(origin: string, id?: string | null): ResourceDocument {
  const e=findExample(id) ?? findExample("notices")!;
  const lines=prompts(e);
  const text = (value: string) => ({ kind:"paragraph" as const, runs:[{text:value}] });
  return {
    kicker: "DHS Equity Analysis Toolkit · Practice example",
    title: e.question,
    subtitle: e.setting + " · Fictional situation for discussion. Use the authorized process in your area for official review.",
    meta: [],
    sections: [
      {heading:"The decision",blocks:[text(e.evidence)]},
      ...steps.map((s,i) => ({
        heading: s.n + ". " + s.title,
        blocks: [text(lines[i]),...(i===3?e.paths.map(([action,effect])=>text(action.replace(/\.$/,"") + ". " + effect)):[]),
          ...(i===5 && !lines[i].includes(e.review)?[text(e.review)]:[]),
          {kind:"fields" as const,rows:[{label:"Notes for discussion",value:" "}]}
        ],
      })),
      {heading:"What will we do next?",blocks:[{kind:"fields",rows:["Choice and reason","Whose input changed the decision","Who will act and by when","Evidence to check","When and how to report back"].map(label=>({label,value:" "}))}]},
    ],
    sources: [
      {title:"Minnesota DHS Equity Policy, pages 2–4", href:policy+"#page=2"},
      {title:"Practice this decision",href:origin+guideHref(e.id)},
      {title:e.course.title,href:origin+"/r/"+e.course.slug},
      {title:e.aid.title,href:origin+"/r/"+e.aid.slug}
    ],
    attribution: "DHS Equity Analysis Toolkit · Practice guide",
  };
}
