/** Local, deterministic task suggestions shared by the home page and Ask.
 * Links only contain known catalogue keys, never an employee's question. */
const topics = [
  ["reminders", /\b(?:reminders?|text(?:ing|s| messages?)? (?:instead of|or|vs) (?:regular )?mail|missed appointments?)\b/],
  ["opportunity", /\b(?:same (?:two |few )?(?:people|staff|colleagues)|stretch (?:work|projects?|assignments?)|visible (?:work|projects?|assignments?)|assignments?|opportunit(?:y|ies)|workload)\b/],
  ["resistance", /\b(?:resist(?:ance|ing|ant|s)?|push ?back|reluctance|sabotage|skeptical|indifference|opposition)\b/],
  ["hiring", /\b(?:hir(?:e|ing)|recruit(?:ing|ment)?|interviews?|selection (?:panel|criteria)|job postings?|applicants?|candidates?|retention)\b/],
  ["procurement", /\b(?:procurement|contracts?|bids?|rfps?|request for proposals?|solicitations?|vendors?|suppliers?)\b/],
  ["disparities", /\b(?:disparit(?:y|ies)|unequal outcomes?|outcome gaps?|data gaps?|access gaps?|regional differences?|gaps? in (?:access|outcomes?|services?)|compare (?:rates|outcomes))\b/],
  ["notice", /\b(?:notices?|letters?|plain language|requested paperwork)\b/],
  ["training", /\b(?:training|team learning|learning session|workshops?|huddles?|staff development|learning and development)\b/],
  ["meeting", /\b(?:meetings?|community (?:input|engagement|participation|outreach)|listening sessions?|public forums?|engage (?:with )?(?:a |the )?communit(?:y|ies)|invited (?:everyone|people|the community).{0,45}(?:nobody|no one) (?:came|showed up|attended))\b/],
  ["conversation", /\b(?:conversations?|dialogue|difficult discussion|give feedback|talk (?:with|to) (?:my|a|an) (?:supervisor|manager|colleague|coworker|employee))\b/],
] as const;

type WorkStep = "learn" | "plan" | "practice" | "act";
type WorkMatch = { task: typeof topics[number][0]; step: WorkStep };

function normalized(input: string) {
  return input.slice(0, 2000).toLowerCase().replace(/[–—-]/g, " ").replace(/\s+/g, " ").trim();
}

export function matchWork(query: string): WorkMatch | null {
  const q = normalized(query);
  // A reference to policy, formal review, or Tribal relations needs its own guidance.
  if (/\b(?:tribal|tribes?|sovereignty|consultation|equity (?:analysis|scan|director|policy)|tool ?kit|laws?|legal|compliance|appeals?|grievance|accommodation request|employee complaint|disciplin(?:e|ary)|harassment)\b/.test(q)) return null;
  const task = topics.find(([, pattern]) => pattern.test(q))?.[0];
  if (!task) return null;
  // Avoid sending a generic job or course lookup to a work product.
  if (task === "opportunity" && !/\b(?:assignments?|workload|stretch|project|visible|opportunit(?:y|ies)|gets?|getting)\b/.test(q)) return null;
  if (/\b(?:job opportunities|training records?|training history|best practices?|i (?:did not|didn't) notice|i notice(?:d)? that)\b/.test(q)) return null;

  const practice = /\b(?:practi[cs](?:e|ing)|rehears(?:e|al|ing)|role play|fictional|sample exercise|try (?:an? )?(?:example|scenario)|simulation)\b/.test(q);
  const original = /\b(?:no|not|skip|instead of|without) (?:an? |the )?(?:fictional|practi[cs]e|example|exercise)|\b(?:my|our) own\b/.test(q);
  if (practice && !original) return { task, step: "practice" };
  if (/\b(?:learn(?:ing)? (?:about |to |how )|teach me|new to |basics of )/.test(q)) return { task, step: "learn" };
  if (/\b(?:draft(?:ing)?|writ(?:e|ing)|rewrit(?:e|ing)|revis(?:e|ing)|compos(?:e|ing)|creat(?:e|ing)|work on|download|build|template|finish|produce|edit|my own|our own|real (?:work|notice|letter))\b/.test(q)) return { task, step: "act" };
  if (/\b(?:plan(?:ning)?|prepar(?:e|ing|ation)|consider|compare|options|before|organize|decid(?:e|ing)|design|next steps?|what (?:do|should|can|could) (?:i|we) do)\b/.test(q)) return { task, step: "plan" };
  if (/\b(?:learn|understand|introduc(?:tion|e)|explain|why|what (?:is|are)|basics?|new to|read about)\b/.test(q)) return { task, step: "learn" };
  return { task, step: task === "notice" ? "act" : "plan" };
}

const prompts = {
  learn: "Start with the short explanation to see how the issue can affect someone’s options.",
  practice: "Choose a response to the fictional situation and try a second one. The feedback helps you compare the effects before trying it at work.",
  plan: "Identify who could be affected while there is still time to change the plan.",
  act: "Use the fields to prepare a draft. Check it against the original instructions so important details stay accurate. Leave out names and private details.",
};

/** Only a direct request to find a tool gets a directory answer. Broader questions
 * still go through Ask with all its evidence, context and review safeguards. */
export function guidedSuggestion(
  question: string,
  context: { unit: string; attachment?: unknown; learningTopic?: string; leadershipModule?: string; decisionId?: string },
) {
  if (context.unit !== "dsd" || context.attachment || context.learningTopic || context.leadershipModule || context.decisionId) return null;
  const q = normalized(question);
  const match = matchWork(q);
  if (!match || /\b(?:requirements?|required|mandatory|official|must|polic(?:y|ies)|rule|regulations?|statute|adsa|sources?|attached|approval|authorize|confidential|this (?:document|page|course|example)|one dhs)\b/.test(q)) return null;
  const request = /\b(?:which|what) (?:one dsd |dsd )?(?:tool|template|exercise|activity|pathway|practice tool|workbook) (?:can|should|do|would|could|will|helps?)\b/.test(q)
    || /\bwhere (?:can|do|could|should) (?:i|we) (?:practi[cs]e|draft|write|rewrite|revise|prepare|plan|learn|find (?:a |the )?(?:tool|template|exercise))\b/.test(q)
    || /\b(?:open|find|show|give|recommend|link to|take me to) (?:me |us )?(?:the |a |an )?(?:one dsd |dsd )?(?:[a-z]+ ){0,5}(?:tool|template|exercise|activity|pathway)\b/.test(q);
  const direct = request && q.length <= 320 && !/\b(?:how (?:can|do|would|should|will|to)|why|what else|when|whether|evaluate|critique|review my|and (?:why|what|which|how|explain))\b/.test(q);
  return {
    ...match,
    href: `/pathways/${match.task}/${match.step}`,
    prompt: direct ? prompts[match.step] : undefined,
  };
}
