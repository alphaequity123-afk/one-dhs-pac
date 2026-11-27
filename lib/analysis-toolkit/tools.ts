/** Definitions for the analysis toolkit. Each tool belongs to one stage of the companion's policy planning flow. */
export type Column = { key: string; label: string; type?: 'text' | 'number' | 'select'; options?: string[] };
export type Part =
  | { type: 'text'; key: string; label: string; hint?: string; multiline?: boolean; numeric?: boolean }
  | { type: 'list'; key: string; label: string; hint?: string }
  | { type: 'rows'; key: string; label: string; hint?: string; columns: Column[] }
  | { type: 'checklist'; key: string; label: string; items: Array<[string, string]> }
  | { type: 'ratings'; key: string; label: string; options: string[]; items: Array<[string, string]> }
  | { type: 'select'; key: string; label: string; options: string[] };
export type Calc = 'needs' | 'pestle' | 'stake' | 'equity' | 'bench' | 'map' | 'cba' | 'cea' | 'reaim' | 'rba' | 'kpi' | 'evalfw' | 'logic';
export type Tool = { id: string; name: string; stage: number; family: 'Policy' | 'Program' | 'Data' | 'Practice'; purpose: string; when: string; basis: string; parts: Part[]; calc?: Calc };

export const STAGES = ['Scope the question', 'Context and people', 'Impact and equity', 'Options and value', 'Implementation', 'Evaluation and results', 'Throughout the work'];
/** Map from the companion's six policy planning stages to toolkit stages. */
export const COMPANION_STAGE = [0, 1, 2, 3, 4, 5];

const LEVEL = ['Low', 'Medium', 'High'];
const FIVE = ['1', '2', '3', '4', '5'];

export const TOOLS: Tool[] = [
  { id: 'needs', name: 'Needs assessment', stage: 0, family: 'Data', calc: 'needs',
    purpose: 'Compare where things are with where they need to be, then rank the gaps.',
    when: 'Early, before choosing a solution, or when deciding where limited resources should go first.',
    basis: 'Gap analysis. Priority combines the size of the gap with how serious it is for people.',
    parts: [
      { type: 'text', key: 'scope', label: 'Population and service in scope', multiline: true },
      { type: 'rows', key: 'rows', label: 'Needs', hint: 'Use aggregate measures only. Severity: 1 is minor, 5 is serious harm to health, safety or independence.',
        columns: [{ key: 'need', label: 'Need' }, { key: 'current', label: 'Current level', type: 'number' }, { key: 'desired', label: 'Desired level', type: 'number' }, { key: 'unit', label: 'Unit' }, { key: 'severity', label: 'Severity', type: 'select', options: FIVE }, { key: 'source', label: 'Source and date' }] },
      { type: 'list', key: 'voices', label: 'What people receiving services, families and staff told you', hint: 'One point per line.' }
    ] },
  { id: 'rootcause', name: 'Root cause analysis', stage: 0, family: 'Data',
    purpose: 'Look past the first explanation to the conditions that keep a problem in place.',
    when: 'When a problem keeps coming back, or a quick fix has not held.',
    basis: 'Five Whys and a cause-and-effect (fishbone) diagram, with categories adapted for human services.',
    parts: [
      { type: 'text', key: 'problem', label: 'The problem, as observed', hint: 'Describe what happens, where and for whom. Avoid naming a cause yet.', multiline: true },
      { type: 'text', key: 'why1', label: 'Why does this happen?' }, { type: 'text', key: 'why2', label: 'Why is that?' }, { type: 'text', key: 'why3', label: 'And why is that?' }, { type: 'text', key: 'why4', label: 'Why does that continue?' }, { type: 'text', key: 'why5', label: 'What sits underneath it?' },
      { type: 'list', key: 'policy', label: 'Fishbone: policy and rules' }, { type: 'list', key: 'process', label: 'Fishbone: process and handoffs' }, { type: 'list', key: 'people', label: 'Fishbone: people and workforce' },
      { type: 'list', key: 'place', label: 'Fishbone: place and access' }, { type: 'list', key: 'communication', label: 'Fishbone: communication and language' }, { type: 'list', key: 'data', label: 'Fishbone: data and systems' },
      { type: 'text', key: 'root', label: 'Most likely root cause, and how you will test it', multiline: true }
    ] },
  { id: 'pestle', name: 'PESTLE scan', stage: 0, family: 'Policy', calc: 'pestle',
    purpose: 'Scan the outside forces that could shape a policy or program.',
    when: 'During planning, before a legislative session, or when forecasting a rollout.',
    basis: 'Political, economic, social, technological, legal and environmental factors, rated by likelihood and impact.',
    parts: [{ type: 'rows', key: 'rows', label: 'Factors', columns: [{ key: 'factor', label: 'Factor', type: 'select', options: ['Political', 'Economic', 'Social', 'Technological', 'Legal', 'Environmental'] }, { key: 'item', label: 'What is happening' }, { key: 'effect', label: 'Likely effect on people served' }, { key: 'likelihood', label: 'Likelihood', type: 'select', options: LEVEL }, { key: 'impact', label: 'Impact', type: 'select', options: LEVEL }] }] },
  { id: 'swot', name: 'SWOT analysis', stage: 0, family: 'Policy',
    purpose: 'Take stock of internal strengths and weaknesses and outside opportunities and threats.',
    when: 'Strategic planning, program redesign or preparing a proposal.',
    basis: 'Strengths, weaknesses, opportunities and threats, followed by strategies that connect them.',
    parts: [
      { type: 'list', key: 's', label: 'Strengths (inside the program)' }, { type: 'list', key: 'w', label: 'Weaknesses (inside the program)' },
      { type: 'list', key: 'o', label: 'Opportunities (outside)' }, { type: 'list', key: 't', label: 'Threats (outside)' },
      { type: 'text', key: 'strategies', label: 'Strategies: which strengths meet which opportunities, and which weaknesses need protection from which threats', multiline: true }
    ] },
  { id: 'stake', name: 'Stakeholder analysis', stage: 1, family: 'Policy', calc: 'stake',
    purpose: 'Map who is affected and who has influence, and plan how each will shape the work.',
    when: 'Before engagement begins, and again when the proposal changes.',
    basis: 'Influence and interest grid, with an added check for people directly affected but with little formal influence.',
    parts: [{ type: 'rows', key: 'rows', label: 'Stakeholders', hint: 'Name groups or roles, not individuals. Influence and interest: 1 is low, 5 is high.',
      columns: [{ key: 'name', label: 'Group or role' }, { key: 'influence', label: 'Influence', type: 'select', options: FIVE }, { key: 'interest', label: 'Interest', type: 'select', options: FIVE }, { key: 'affected', label: 'Directly affected?', type: 'select', options: ['Yes', 'No'] }, { key: 'plan', label: 'How they will shape the work' }] }] },
  { id: 'cbpr', name: 'Community partnership planner', stage: 1, family: 'Practice',
    purpose: 'Plan how communities share the work at each phase, not only at the end.',
    when: 'Designing engagement, research or evaluation with communities affected by a decision.',
    basis: 'Community-based participatory research principles and the spectrum of community engagement.',
    parts: [
      { type: 'ratings', key: 'phases', label: 'Community role at each phase', options: ['Inform', 'Consult', 'Involve', 'Collaborate', 'Share decision-making'],
        items: [['Defining the problem', ''], ['Designing the approach', ''], ['Collecting information', ''], ['Making sense of results', ''], ['Deciding what to do', ''], ['Sharing results back', '']] },
      { type: 'checklist', key: 'principles', label: 'Partnership commitments', items: [
        ['Community partners are involved from the start', 'Not invited only to review a finished draft.'],
        ['Partners help set the questions', ''],
        ['Partners are paid or otherwise compensated for their time', ''],
        ['Agreements cover who owns, sees and uses the information', ''],
        ['Tribal data sovereignty is respected where Tribal Nations or citizens are involved', 'Follow Tribal consultation and data agreements.'],
        ['Materials and meetings are accessible and offered in people’s languages', ''],
        ['Results go back to the community before or with any public release', ''],
        ['Capacity is built in both directions', 'Agency staff learn from community expertise, not only the reverse.']] }
    ] },
  { id: 'equityia', name: 'Equity impact assessment', stage: 2, family: 'Policy',
    purpose: 'Examine how a policy or change could affect different groups, before it is final.',
    when: 'Any policy, rule, notice, budget or program change that affects people served or staff.',
    basis: 'Common equity impact questions. Use alongside the DHS Equity Analysis Toolkit, which remains the agency’s required process.',
    parts: [
      { type: 'text', key: 'proposal', label: 'The proposal, in a sentence or two', multiline: true },
      { type: 'text', key: 'benefit', label: 'Who benefits, and how?', multiline: true },
      { type: 'text', key: 'burden', label: 'Who may be burdened or left out?', multiline: true },
      { type: 'text', key: 'data', label: 'What do data show by race, ethnicity, disability, age, language, geography and Tribal citizenship? What is missing?', multiline: true },
      { type: 'text', key: 'voice', label: 'What did affected communities say, and what changed as a result?', multiline: true },
      { type: 'text', key: 'unintended', label: 'Possible unintended consequences', multiline: true },
      { type: 'text', key: 'mitigate', label: 'Changes or safeguards, and who owns each', multiline: true },
      { type: 'text', key: 'measure', label: 'How you will know: the measure, the groups it is broken down by and the check-in date', multiline: true }
    ] },
  { id: 'equitydash', name: 'Equity data dashboard', stage: 2, family: 'Data', calc: 'equity',
    purpose: 'See an outcome rate for each group, with a range that shows how certain it is.',
    when: 'Monitoring access or outcomes by race, ethnicity, disability, age, language, geography or other groups.',
    basis: 'Rates with Wilson 95% ranges and a ratio to a reference group. Small counts are hidden.',
    parts: [
      { type: 'text', key: 'measure', label: 'Outcome being measured', hint: 'For example: people connected to employment support within 90 days.' },
      { type: 'text', key: 'reference', label: 'Reference group (must match a group name below)' },
      { type: 'text', key: 'threshold', label: 'Hide counts below', numeric: true },
      { type: 'rows', key: 'rows', label: 'Groups', columns: [{ key: 'group', label: 'Group' }, { key: 'numerator', label: 'Reached the outcome', type: 'number' }, { key: 'denominator', label: 'Total in group', type: 'number' }] }
    ] },
  { id: 'bench', name: 'Benchmarking', stage: 2, family: 'Data', calc: 'bench',
    purpose: 'Compare performance across programs, agencies, regions or time periods against a standard.',
    when: 'Setting targets, finding peers to learn from, or checking progress over time.',
    basis: 'Comparison to a benchmark with rank and difference. Compare like with like.',
    parts: [
      { type: 'text', key: 'measure', label: 'Measure' },
      { type: 'text', key: 'benchmark', label: 'Benchmark or standard', numeric: true },
      { type: 'select', key: 'direction', label: 'Better is', options: ['Higher', 'Lower'] },
      { type: 'text', key: 'source', label: 'Where the benchmark comes from' },
      { type: 'rows', key: 'rows', label: 'Comparison units', columns: [{ key: 'unit', label: 'Program, agency, region or period' }, { key: 'period', label: 'Reporting period' }, { key: 'value', label: 'Value', type: 'number' }] }
    ] },
  { id: 'map', name: 'County map', stage: 2, family: 'Data', calc: 'map',
    purpose: 'See geographic patterns in access, supply or outcomes across Minnesota’s 87 counties.',
    when: 'Planning rollouts, spotting service deserts, or comparing metro and Greater Minnesota.',
    basis: 'Choropleth in five equal-count classes, with a full data table. Tribal Nations are listed in the table rather than drawn as separate boundaries.',
    parts: [
      { type: 'text', key: 'measure', label: 'Measure shown on the map', hint: 'For example: people served per case manager FTE.' },
      { type: 'select', key: 'direction', label: 'Darker means', options: ['Higher values', 'Lower values'] },
      { type: 'text', key: 'csv', label: 'County values (CSV: county,value)', hint: 'One county per line. Download the template for all 87 names.', multiline: true },
      { type: 'rows', key: 'tribal', label: 'Tribal Nation values (optional)', columns: [{ key: 'nation', label: 'Tribal Nation' }, { key: 'value', label: 'Value', type: 'number' }] }
    ] },
  { id: 'cba', name: 'Cost-benefit analysis', stage: 3, family: 'Policy', calc: 'cba',
    purpose: 'Compare the costs and benefits of an option in today’s dollars.',
    when: 'Funding and resource decisions where benefits can reasonably be put in dollars.',
    basis: 'Net present value and benefit-cost ratio, with low, middle and high estimates. Blank estimates stay open questions.',
    parts: [
      { type: 'text', key: 'option', label: 'Option being analyzed' },
      { type: 'text', key: 'rate', label: 'Discount rate (%)', hint: 'Use the rate your budget or finance office specifies.', numeric: true },
      { type: 'rows', key: 'rows', label: 'Costs and benefits', hint: 'Year 0 is now. Record who pays or who receives each item.',
        columns: [{ key: 'item', label: 'Item' }, { key: 'kind', label: 'Type', type: 'select', options: ['Cost', 'Benefit'] }, { key: 'year', label: 'Year', type: 'number' }, { key: 'low', label: 'Low ($)', type: 'number' }, { key: 'mid', label: 'Middle ($)', type: 'number' }, { key: 'high', label: 'High ($)', type: 'number' }, { key: 'who', label: 'Who pays or receives', type: 'select', options: ['State', 'Counties and Tribal Nations', 'Providers', 'People and families', 'Federal', 'Shared'] }] },
      { type: 'text', key: 'unpriced', label: 'Benefits and costs that cannot fairly be put in dollars', multiline: true }
    ] },
  { id: 'cea', name: 'Cost-effectiveness analysis', stage: 3, family: 'Policy', calc: 'cea',
    purpose: 'Compare what each option costs to achieve the same kind of outcome.',
    when: 'When outcomes, such as people housed or months employed, cannot easily be put in dollars.',
    basis: 'Cost per outcome and the added cost for each added outcome compared with the first option.',
    parts: [
      { type: 'text', key: 'outcome', label: 'Outcome counted (one unit)', hint: 'For example: a transfer completed with no gap in services.' },
      { type: 'rows', key: 'rows', label: 'Options', hint: 'Put the current approach first; it is the comparison.', columns: [{ key: 'option', label: 'Option' }, { key: 'cost', label: 'Total cost ($)', type: 'number' }, { key: 'outcomes', label: 'Outcomes achieved', type: 'number' }, { key: 'source', label: 'Source of the estimates' }] }
    ] },
  { id: 'toc', name: 'Theory of change', stage: 4, family: 'Program',
    purpose: 'Spell out how and why a change is expected to happen, and what has to be true along the way.',
    when: 'Designing or rethinking a program, and before choosing what to measure.',
    basis: 'Backward mapping from the long-term change through preconditions, with stated assumptions.',
    parts: [
      { type: 'text', key: 'longterm', label: 'Long-term change in people’s lives', multiline: true },
      { type: 'list', key: 'preconditions', label: 'Conditions that must be true first (earliest first)' },
      { type: 'list', key: 'interventions', label: 'What the program does to create those conditions' },
      { type: 'list', key: 'assumptions', label: 'Assumptions to test' },
      { type: 'list', key: 'evidence', label: 'Evidence or experience behind each link' },
      { type: 'text', key: 'indicators', label: 'How you will know each condition has been reached', multiline: true }
    ] },
  { id: 'cfir', name: 'Implementation check (CFIR)', stage: 4, family: 'Program',
    purpose: 'Understand why a change may succeed or struggle in real settings.',
    when: 'Before a rollout, and when results differ across agencies or regions.',
    basis: 'The five domains of the updated Consolidated Framework for Implementation Research (CFIR).',
    parts: [
      { type: 'ratings', key: 'domains', label: 'Barriers and facilitators', options: ['Strong barrier', 'Barrier', 'Mixed or neutral', 'Facilitator', 'Strong facilitator'], items: [
        ['Innovation', 'The change itself: evidence, fit, complexity, cost and room to adapt.'],
        ['Outer setting', 'Laws, funding, partnerships and community needs outside the organization.'],
        ['Inner setting', 'Structure, culture, capacity, communication and readiness inside lead agencies and DHS.'],
        ['Individuals', 'Leaders, case managers and people served: their capability, opportunity and motivation.'],
        ['Implementation process', 'Planning, engaging people, tailoring, and reflecting and evaluating as you go.']] },
      { type: 'text', key: 'strategies', label: 'Strategies for the strongest barriers', multiline: true }
    ] },
  { id: 'reaim', name: 'RE-AIM planning', stage: 4, family: 'Program', calc: 'reaim',
    purpose: 'Plan and judge a program on who it reaches, what it changes and whether it lasts.',
    when: 'Planning a rollout or pilot, and reviewing it after launch.',
    basis: 'Reach, Effectiveness, Adoption, Implementation and Maintenance, with an equity question for each.',
    parts: [] },
  { id: 'logic', name: 'Logic model', stage: 5, family: 'Program', calc: 'logic',
    purpose: 'Show what a program puts in, what it does and what difference it is meant to make.',
    when: 'Planning, funding requests and setting up an evaluation.',
    basis: 'Inputs, activities, outputs, short-, medium- and long-term outcomes, and impact.',
    parts: [
      { type: 'list', key: 'inputs', label: 'Inputs' }, { type: 'list', key: 'activities', label: 'Activities' }, { type: 'list', key: 'outputs', label: 'Outputs (counts of what was done)' },
      { type: 'list', key: 'short', label: 'Short-term outcomes' }, { type: 'list', key: 'medium', label: 'Medium-term outcomes' }, { type: 'list', key: 'long', label: 'Long-term outcomes' },
      { type: 'list', key: 'impact', label: 'Impact' }, { type: 'text', key: 'external', label: 'Outside factors that could help or get in the way', multiline: true }
    ] },
  { id: 'rba', name: 'Results-Based Accountability', stage: 5, family: 'Program', calc: 'rba',
    purpose: 'Connect a population result to program performance, and ask whether anyone is better off.',
    when: 'Setting shared results with partners and reviewing performance.',
    basis: 'Population and performance accountability: how much did we do, how well did we do it, and is anyone better off.',
    parts: [
      { type: 'text', key: 'result', label: 'Population result', hint: 'A condition of well-being for a whole population, in plain words.' },
      { type: 'text', key: 'indicator', label: 'Indicator for the result' },
      { type: 'text', key: 'baseline', label: 'Baseline value', numeric: true }, { type: 'text', key: 'current', label: 'Current value', numeric: true }, { type: 'text', key: 'forecast', label: 'Forecast if nothing changes', numeric: true },
      { type: 'select', key: 'direction', label: 'Better is', options: ['Higher', 'Lower'] },
      { type: 'rows', key: 'measures', label: 'Performance measures', columns: [{ key: 'quadrant', label: 'Question', type: 'select', options: ['How much did we do?', 'How well did we do it?', 'Is anyone better off?'] }, { key: 'measure', label: 'Measure' }, { key: 'value', label: 'Value' }, { key: 'period', label: 'Period' }] },
      { type: 'text', key: 'story', label: 'The story behind the curve', multiline: true },
      { type: 'text', key: 'partners', label: 'Partners with a role to play', multiline: true },
      { type: 'text', key: 'actions', label: 'What works, and what you will do next', multiline: true }
    ] },
  { id: 'evalfw', name: 'Evaluation planner', stage: 5, family: 'Program', calc: 'evalfw',
    purpose: 'Choose the kind of evaluation that fits the question and plan it.',
    when: 'Before a program starts, at midpoints, and before decisions about continuing or scaling.',
    basis: 'Formative, process, outcome and impact evaluation.',
    parts: [
      { type: 'select', key: 'type', label: 'Type of evaluation', options: ['Formative', 'Process', 'Outcome', 'Impact'] },
      { type: 'text', key: 'questions', label: 'Evaluation questions', multiline: true },
      { type: 'text', key: 'methods', label: 'Methods and data sources', multiline: true },
      { type: 'text', key: 'comparison', label: 'Comparison or baseline', multiline: true },
      { type: 'text', key: 'timing', label: 'Timing and decision it informs' },
      { type: 'text', key: 'voices', label: 'How people served and community partners shape the evaluation', multiline: true }
    ] },
  { id: 'kpi', name: 'Performance dashboard', stage: 5, family: 'Data', calc: 'kpi',
    purpose: 'Track key measures against their targets and see which need attention.',
    when: 'Ongoing monitoring and regular performance reviews.',
    basis: 'Progress from baseline toward target. On track at 75% of the way or more, watch from 25%, off track below that.',
    parts: [{ type: 'rows', key: 'rows', label: 'Measures', columns: [{ key: 'kpi', label: 'Measure' }, { key: 'baseline', label: 'Baseline', type: 'number' }, { key: 'target', label: 'Target', type: 'number' }, { key: 'current', label: 'Current', type: 'number' }, { key: 'period', label: 'Period' }, { key: 'owner', label: 'Owner (role)' }] }] },
  { id: 'trauma', name: 'Trauma-informed evaluation check', stage: 6, family: 'Practice',
    purpose: 'Make sure gathering and using information does not cause harm.',
    when: 'Any interview, survey, focus group, case review or listening session.',
    basis: 'The six principles of a trauma-informed approach (SAMHSA), applied to evaluation.',
    parts: [{ type: 'checklist', key: 'principles', label: 'Principles in practice', items: [
      ['Safety', 'Participation is voluntary, settings feel safe, and people can stop at any time without losing services.'],
      ['Trustworthiness and transparency', 'People know why information is gathered, who will see it and how it will be used.'],
      ['Peer support', 'People with lived experience help design and carry out the work.'],
      ['Collaboration and mutuality', 'Power is shared; participants are partners, not subjects.'],
      ['Empowerment, voice and choice', 'People choose how to take part and can review how their words are used.'],
      ['Cultural, historical and gender issues', 'The work recognizes historical trauma, including government harm to Tribal Nations and communities of color, and responds to culture and gender.']] }] },
  { id: 'cre', name: 'Culturally responsive evaluation check', stage: 6, family: 'Practice',
    purpose: 'Center the culture and context of the people a program serves throughout an evaluation.',
    when: 'Designing and carrying out any evaluation or data review.',
    basis: 'The stages of the culturally responsive evaluation framework (Frierson, Hood, Hughes and Thomas).',
    parts: [{ type: 'checklist', key: 'stages', label: 'Stages', items: [
      ['Prepare for the evaluation', 'Learn the history and context of the community and program.'],
      ['Engage stakeholders', 'Build a diverse team that includes the community.'],
      ['Identify the purpose', 'Agree why the evaluation is being done and for whom.'],
      ['Frame the right questions', 'Include questions that matter to the community.'],
      ['Design the evaluation', 'Choose methods that fit the culture and context.'],
      ['Select and adapt instruments', 'Check language, meaning and validity for each group.'],
      ['Collect the data', 'Use collectors who understand the culture and language.'],
      ['Analyze the data', 'Make sense of results with community partners.'],
      ['Share and use results', 'Report back in accessible ways and use results to make change.']] }] }
];

export const REAIM: Array<[string, string, string]> = [
  ['Reach', 'Share of the intended population who take part', 'Who is not reached, and why?'],
  ['Effectiveness', 'Share of participants with the intended outcome', 'Does the effect differ by group?'],
  ['Adoption', 'Share of agencies, sites or staff who take it up', 'Which settings are not adopting, and what do they need?'],
  ['Implementation', 'Share of key steps delivered as intended', 'Were adaptations made for culture, language or disability?'],
  ['Maintenance', 'Share of sites or effects still in place after 6–12 months', 'Is it lasting for everyone, or only some?']
];

export const EVAL_GUIDE: Record<string, [string, string]> = {
  Formative: ['Is the design ready, and how could it be improved before or early in rollout?', 'Needs assessment, small tests, interviews and feedback from people served and staff.'],
  Process: ['Is it being delivered as planned, to whom, and with what adaptations?', 'Fidelity checklists, administrative counts, observation and staff and participant feedback.'],
  Outcome: ['Did the expected short- and medium-term changes happen for participants?', 'Before-and-after measures, broken down by group, with attention to who did not benefit.'],
  Impact: ['Did the program cause the change, compared with what would have happened otherwise?', 'A comparison group, interrupted time series or other design that rules out other explanations.']
};

export const TRIBAL_NATIONS = ['Bois Forte Band of Chippewa', 'Fond du Lac Band of Lake Superior Chippewa', 'Grand Portage Band of Lake Superior Chippewa', 'Leech Lake Band of Ojibwe', 'Lower Sioux Indian Community', 'Mille Lacs Band of Ojibwe', 'Prairie Island Indian Community', 'Red Lake Nation', 'Shakopee Mdewakanton Sioux Community', 'Upper Sioux Community', 'White Earth Nation'];
