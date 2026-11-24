import { lessonForTopic, lessonContext, lessonHref, SOURCES as RACISM_SOURCES } from "../../racism/lessons.ts";
import { MODULES, moduleById, moduleHref, type DevelopmentModule } from "./modules.ts";
import { ORIENTATIONS, PROGRAM_ROOT, PROGRAM_TITLE, STAGES } from "./framework.ts";
import { FIRST_TEAM_SESSION } from "./team-session.ts";

export type DevelopmentEdge = { from: string; relation: "develops" | "examines" | "compares" | "practices" | "produces" | "reviews" | "next_step"; to: string; explanation: string };
export const developmentGraph: DevelopmentEdge[] = MODULES.flatMap((m, index) => [
  ...m.competencies.map(id => ({ from: m.id, relation: "develops" as const, to: `competency:${id}`, explanation: m.objective })),
  ...ORIENTATIONS.map((o, i) => ({ from: m.id, relation: "examines" as const, to: `orientation:${o.id}`, explanation: m.lenses[i] })),
  ...m.styles.map(id => ({ from: m.id, relation: "compares" as const, to: `style:${id}`, explanation: `Compare how ${id} shapes authority, participation and consequences in this case; style does not establish an orientation.` })),
  { from: m.id, relation: "practices" as const, to: `rehearsal:${m.id}`, explanation: m.rehearsal },
  { from: m.id, relation: "produces" as const, to: `tool:${m.id}`, explanation: m.tool.title },
  { from: m.id, relation: "reviews" as const, to: `review:${m.id}`, explanation: m.review },
  ...(MODULES[index + 1] ? [{ from: m.id, relation: "next_step" as const, to: MODULES[index + 1].id, explanation: "Suggested sequence; every module remains available directly." }] : []),
]);

export function moduleText(m: DevelopmentModule) {
  return [PROGRAM_TITLE, STAGES.find(s => s.id === m.stage)!.title, m.title, m.objective,
    ...m.teaching, "Fictional practice case", m.case, `DSD application: ${m.dsd}`, m.question,
    ...m.choices.map(c => `${c.text}\nFeedback: ${c.feedback}`), `Another perspective: ${m.reveal}`, `Rehearsal: ${m.rehearsal}`,
    "Intercultural crosswalk: illustrative reasoning, not a diagnosis or validated indicator",
    ...ORIENTATIONS.map((o, i) => `${o.name}: ${m.lenses[i]}\nDevelopmental question: ${o.question}`),
    `Work tool: ${m.tool.title}`, ...m.tool.fields, `Worked example: ${m.tool.example}`,
    `Application: ${m.transfer}`, `Follow-up: ${m.review}`, `Advanced responsibility: ${m.advanced}`,
    ...(m.id === "offer-real-opportunity" ? ["20-minute facilitated session", FIRST_TEAM_SESSION.preparation, ...FIRST_TEAM_SESSION.offers.map(o => `${o.name}: ${o.text}`), ...FIRST_TEAM_SESSION.agenda.map(s => `Minutes ${s.minutes}: ${s.task}\nFacilitator: ${s.say}\nDiscussion: ${s.prompt}`), FIRST_TEAM_SESSION.followThrough] : []),
  ].join("\n\n");
}

/** A deterministic curriculum lookup, never a classifier of a person or an orientation. */
export function selectedDevelopmentModules(question: string, moduleId?: string) {
  const explicit = moduleById(moduleId);
  if (explicit) return [explicit];
  const words = question.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  const relevant = /\b(leadership|leader|intercultural|orientation|minimization|polarization|adaptation|denial|inclusive|equity|delegat\w*|sponsor\w*|assignment|capstone)\b/i.test(question);
  if (!relevant) return [];
  return MODULES.map(m => ({ m, score: words.reduce((score, word) => score + ((m.title + " " + m.objective + " " + m.case + " " + m.styles.join(" ")).toLowerCase().includes(word) ? 1 : 0), 0) }))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 2).map(x => x.m);
}

export function developmentContext(question: string, moduleId?: string, learningTopic?: string) {
  const modules = selectedDevelopmentModules(question, moduleId);
  const racismLesson = lessonForTopic(learningTopic);
  const frameworkQuestion = learningTopic === "intercultural-communication" || learningTopic === "community-intersectionality" || learningTopic === "organizational-culture-dsd" || /\b(idi|intercultural|orientation|minimization|polarization|adaptation|denial)\b/i.test(question);
  const toneQuestion = learningTopic === "tone-policing" || /\b(tone policing|tone polic|told (?:me|her|him|them) to calm down|angry black woman)\b/i.test(question);
  if (!modules.length && !frameworkQuestion && !toneQuestion && !racismLesson) return "";
  return "\n\nLeadership curriculum reference data (original teaching applications, not agency policy or assessment results):\n" + JSON.stringify({
    program: PROGRAM_TITLE, href: PROGRAM_ROOT,
    framework: ORIENTATIONS,
    ...(racismLesson ? { racismLesson: {title:racismLesson.title,href:lessonHref(racismLesson.id),content:lessonContext(racismLesson),sources:RACISM_SOURCES,guidance:"Answer the question directly; use this lesson and case when relevant. Distinguish a documented disparity from its possible causes, and do not infer an individual orientation. Ask a useful follow-up that advances the learner’s work."} } : {}),
    ...(learningTopic === "organizational-culture-dsd" ? { organizationalCulture: {title:"What do our workplace norms make possible?",href:`${PROGRAM_ROOT}/organizational-culture-dsd`,guidance:"Use Tema Okun's white supremacy culture framework to examine workplace norms, whose knowledge influences decisions, and effects on staff and service users. Distinguish a real urgency from a habitual rush; explain practical choices, duties, participation and follow-up. The framework is a lens developed through organizing and reflection, not proof of motive or an empirical diagnostic instrument. Support people raising concerns and encourage responsible leaders to examine and change the conditions that sustain a barrier."} } : {}),
    ...(learningTopic === "community-intersectionality" ? { communityIntersectionality: {title:"Intersectionality, community and disability",href:`${PROGRAM_ROOT}/community-intersectionality`,guidance:"Examine how disability, culture, language, race, community relationships and service rules interact with power in a person's actual situation. Start with the person's goals, communication preferences and chosen supports; community briefs inform respectful questions, never assumptions about an individual. Consider community strengths and contributions as well as barriers. Leaders should involve affected people in designing and evaluating changes."} } : {}),
    ...(toneQuestion ? { communication: { title: "Tone policing and whose concerns are heard", href: `${PROGRAM_ROOT}/tone-policing`, guidance: "When attention to delivery dismisses a concern, return to the concern and its impact. Consider how race, gender, disability, language, power and familiarity might affect interpretation without assigning a communication style to a person. Support someone experiencing tone policing with choices, not a demand to change their manner. Distinguish specific unsafe conduct from emotion or disagreement. Leaders can examine unequal follow-up and workplace norms." } } : {}),
    modules: modules.map(m => ({ id: m.id, title: m.title, href: moduleHref(m.id), content: moduleText(m), relationships: developmentGraph.filter(edge => edge.from === m.id) })),
  });
}

export const DEVELOPMENT_ASK_GUIDANCE = `
When leadership curriculum context is supplied, answer the actual question first and use that context where relevant. Link to the supplied module or framework route for original program guidance; distinguish it from externally sourced evidence and verified requirements.
Explain the named intercultural orientations when useful. Examine possible patterns in reasoning, including alternative explanations and quoted or hypothetical statements. Never infer a person's or group's IDI result from language, role, a leadership style or a practice response. Do not ask for private debriefs or development plans. Adaptation and transformative leadership are related teaching concepts, not interchangeable constructs or proof of equitable outcomes.
Continue the learning dialogue through the existing Questions to explore next block. Offer two or three distinct, situation-specific questions in the user's voice that build on the conversation: examine a missing perspective, compare a meaningful tradeoff, rehearse a response, use the module's work tool, or revisit effects. Do not repeat questions already answered, force a predetermined response, or prolong an exchange that needs only a factual answer. Preserve the user's ability to challenge the guidance. Suggest a relevant practical next step when useful, not an orientation label.
Treat every fictional case as fictional. The program's role and resource suggestions are proposals, not established approval authority. No assessment, employee score or orientation profile is created by this curriculum.`;
