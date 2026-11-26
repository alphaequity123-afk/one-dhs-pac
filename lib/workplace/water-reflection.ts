import type { ImportResource } from '../../scripts/kb/build-import.ts';

export const WATER_SLUG = 'workplace-water-reflection';
export const WATER_PATH = '/one-dsd/workplace/water-we-swim-in';
export const WATER_TITLE = 'The Water We Swim In: noticing the assumptions we bring to work';
export const WATER_SUMMARY = 'A practical reflection for staff and leaders: notice a familiar assumption, ask what matters to the people affected, adapt a routine and check whether it helped.';
export const WATER_TAGS = ['workplace-culture', 'cultural-self-awareness', 'culturally-responsive-practice', 'communication', 'person-directed-support', 'community-connection', 'reflection', 'behavioral-follow-through'];
export const WATER_SECTIONS = [
  { id: 'notice', title: 'What feels normal has a history', paragraphs: [
    'Think about a routine you use often: opening a meeting, answering a question, reviewing a form or describing a good outcome. What makes that routine feel professional or fair? Some expectations come from actual requirements. Others come from family, community, education, earlier workplaces or habits this team developed over time. Familiarity can make the difference hard to see.',
    'The water we swim in is a way of noticing those often-unspoken expectations. Staff bring culture into work just as the people we serve do. A warm greeting, a quiet disagreement or a preference for deciding together can carry different meanings. Our intent matters, and so does what another person can understand, influence and use.',
    'Minnesota is home to many cultures, histories and ways of communicating. This reflection does not describe every Minnesotan or predict anyone’s behavior from race, birthplace, disability or family background. Start with a situation you can observe, then ask about its meaning. Culture may be relevant alongside power, access, workload, past experience and the design of the process.'
  ]},
  { id: 'kind-clear', title: 'When kindness leaves a question unanswered', paragraphs: [
    'Fictional example: a family has called three times about a service interruption. A staff member drafts a friendly reply: “Thank you for your patience. We are looking into it.” The message expresses goodwill, but the family still does not know what happened, who will follow up or when they can expect an update.',
    'Pause before judging the staff member or the family. Is the response avoiding an uncomfortable fact, reflecting uncertainty, or following an unclear handoff? What does the person need to know now? A more useful response can acknowledge the unanswered calls, explain what is known, distinguish what still needs checking and name a realistic next update. Do not promise a resolution date you cannot confirm.',
    'Check the person’s preferred way to communicate and use the appropriate language and accessibility supports. A phone call is not automatically better than writing. Warmth and clear information can work together. Afterward, ask whether the person knows the next step; sending a message alone does not establish that it was usable.'
  ]},
  { id: 'same', title: 'When the same process does not offer the same opportunity', paragraphs: [
    'Fictional example: a team takes silence at the end of a meeting as agreement. A new colleague later explains that they needed time to read the proposal and did not know whether the decision was still open. The silence did not tell the team what it assumed.',
    'Make the decision explicit: what can still change, who decides, and how can people raise a concern? Offer the material in a usable format before the conversation when possible, and a realistic way to contribute afterward. Do not require a colleague to disclose an identity or personal history to explain a different preference. Leaders can make room for disagreement and respond to the issue rather than treating discomfort as disloyalty.',
    'A shared commitment to fairness can coexist with different access needs and experiences. Instead of assuming an identical process is sufficient, examine whether people can understand the information and meaningfully participate. Adjust a habit within your responsibility; seek the appropriate decision-maker when a change involves a requirement or authority you do not hold.'
  ]},
  { id: 'person', title: 'Let the person define what matters', paragraphs: [
    'In service planning, notice whether a form or familiar success story is supplying your picture of a good life before you have heard the person’s. Living alone, living with family and using shared supports do not tell you by themselves how much choice a person has. Ask what matters to them, how they want to communicate and whom they want involved.',
    'Keep the person’s own voice, choices and applicable rights central. Family involvement can be welcome when the person wants it; it should not erase their wishes. Explain available options accessibly without assuming that someone’s cultural background determines their preference. Questions about consent, decision-making authority or a rights concern need the appropriate guidance, not a cultural guess.'
  ]},
  { id: 'outward', title: 'Look outward while being honest about what you know', paragraphs: [
    'Community engagement capacity is limited. A staff conversation, a published account or an AI-generated scenario cannot establish what a community wants. Use existing community-authored material and feedback to prepare better questions, identify whose perspective is missing and separate what people actually said from your interpretation. A single account does not represent everyone.',
    'Where there is a genuine opportunity to seek input, confirm who can respond, what participants can influence, access needs and how an update will be returned. Avoid repeatedly asking for stories without a route to action. When that capacity is not yet available, record the unanswered question and the responsible team to approach. Call an internal reflection an internal reflection; co-design requires actual participation in shaping the work.'
  ]},
  { id: 'follow-through', title: 'Try one change and return to it', paragraphs: [
    'Choose one recurring moment this week. You might answer the direct question before adding reassurance, explain a decision before inviting input, or ask what a good outcome means before opening a template. Notice what you assumed, what you learned and which adjustment is within your responsibility.',
    'Return after using the adjustment. Was the next step clearer? Could someone raise a concern or express a preference? Did their input change anything? What remains uncertain? Seek feedback without pressing someone to educate you or disclose personal information. Keep identifying client and personnel details out of learning notes.',
    'This is voluntary reflection, not an assessment of anyone’s cultural orientation. Reading it or completing an activity does not prove behavior changed. Progress is in the work: clearer explanations, meaningful choices, barriers addressed and follow-through that people can actually experience.'
  ]},
] as const;
export const WATER_PROMPTS = [
  'What am I treating as normal here?',
  'Is that a requirement, an organizational habit or my preference?',
  'What have I actually heard from the person, and what am I assuming?',
  'What could I adjust while preserving their choices, access and applicable requirements?',
  'How will I check whether that adjustment helped?'
];
export const WATER_DISCUSSION = [
  'First 3 minutes: choose one fictional or non-identifying example of a routine. Participation is optional; people may pass or reflect privately.',
  'Next 5 minutes: separate observations from interpretations. Identify the requirement, the habit and the perspectives you have not heard. Do not label colleagues or ask anyone to speak for a community.',
  'Next 5 minutes: use the five prompts to choose one feasible adjustment. Name who can act and any approval or support needed.',
  'Final 2–7 minutes: agree when to revisit the change and what would show it helped. Explain what remains unanswered. Do not collect personal reflection responses or treat discussion participation as a performance measure.'
];
export const WATER_SOURCES = [
  { title: 'Intercultural Development Continuum — IDI', url: 'https://www.idiinventory.com/idc', note: 'A framework for considering cultural similarities, differences and adaptation. This reflection is not an IDI assessment or a finding about DSD.' },
  { title: 'National CLAS Standards — HHS Office of Minority Health', url: 'https://thinkculturalhealth.hhs.gov/clas/standards', note: 'Guidance for culturally and linguistically appropriate health and healthcare services. The workplace examples are program-authored applications, not a statement that every standard is a DHS requirement.' },
  { title: 'Parallels in Time — Minnesota Governor’s Council on Developmental Disabilities', url: 'https://mn.gov/mnddc/parallels/', note: 'Optional historical context on disability services and advocacy. Some historical material describes mistreatment; choose the sections useful to you.' }
];
export const waterBody = () => [WATER_SUMMARY, ...WATER_SECTIONS.map(s => `## ${s.title}\n\n${s.paragraphs.join('\n\n')}`), `## Five prompts for everyday practice\n\n${WATER_PROMPTS.map((p,i)=>`${i+1}. ${p}`).join('\n')}`, `## Optional team conversation: 15–20 minutes\n\n${WATER_DISCUSSION.join('\n\n')}`, `## Optional sources and context\n\n${WATER_SOURCES.map(s=>`${s.title}: ${s.url}\n${s.note}`).join('\n\n')}`, 'Program-authored reflection, November 26, 2026. Replaces the former six-module course and essay packaging. Original source text is retained in the owner archive for reference and recovery.'].join('\n\n');
export function waterReflectionResource(): ImportResource {
  return {slug:WATER_SLUG,legacy_id:'workplace:water-reflection',legacy_href:WATER_PATH,kind:'reflection',title:WATER_TITLE,summary:WATER_SUMMARY,body:waterBody(),collection_id:'one-dsd-workplace',collection_title:'One DSD Workplace',parent_slug:null,position:0,tier:'foundational',outcome_area_id:'team-culture',audience:['All staff','Leaders','Technology partners'],source_url:null,source_name:'One DSD program-authored reflection; sources identified in text',status:'published',links:[]};
}
