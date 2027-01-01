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

/** Reused by every tool and its saved report; assignments are always entered by the user. */
export const ACTION_PLAN: Part = { type: 'rows', key: 'actionPlan', label: 'Your next steps', hint: 'Turn the analysis into work you can follow up. Name a role rather than a person when sharing outside your team.', columns: [
  { key: 'action', label: 'What will you do?' }, { key: 'owner', label: 'Who owns it? (role)' },
  { key: 'timing', label: 'When?' }, { key: 'followup', label: 'What will show progress?' }
] };

const LEVEL = ['Low', 'Medium', 'High'];
const FIVE = ['1', '2', '3', '4', '5'];

export const TOOLS: Tool[] = [
  { id: 'needs', name: 'Needs assessment', stage: 0, family: 'Data', calc: 'needs',
    purpose: 'A needs assessment compares the support people say they need with what is actually available.',
    when: 'Early, before choosing a solution, or when deciding where limited resources should go first.',
    basis: 'A discussion score combines the unmet share of a target with a severity rating. It is not a validated priority rule: compare compatible measures, affected people and evidence before deciding.',
    parts: [
      { type: 'text', key: 'scope', label: 'Population and service in scope', multiline: true },
      { type: 'rows', key: 'rows', label: 'Needs', hint: 'Use aggregate measures only. Severity: 1 is minor, 5 is serious harm to health, safety or independence.',
        columns: [{ key: 'need', label: 'Need' }, { key: 'current', label: 'Current level', type: 'number' }, { key: 'desired', label: 'Desired level', type: 'number' }, { key: 'direction', label: 'Better is', type: 'select', options: ['Higher', 'Lower'] }, { key: 'unit', label: 'Unit' }, { key: 'severity', label: 'Severity', type: 'select', options: FIVE }, { key: 'source', label: 'Source and date' }] },
      { type: 'list', key: 'voices', label: 'What people receiving services, families and staff told you', hint: 'One point per line.' }
    ] },
  { id: 'rootcause', name: 'Root cause analysis', stage: 0, family: 'Data',
    purpose: 'Root cause analysis examines the conditions behind a recurring problem so a team can test possible explanations.',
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
    purpose: 'A PESTLE scan looks at political, economic, social, technological, legal and environmental conditions outside a team that could affect a decision.',
    when: 'During planning, before a legislative session, or when forecasting a rollout.',
    basis: 'Political, economic, social, technological, legal and environmental factors, rated by likelihood and impact.',
    parts: [{ type: 'rows', key: 'rows', label: 'Factors', columns: [{ key: 'factor', label: 'Factor', type: 'select', options: ['Political', 'Economic', 'Social', 'Technological', 'Legal', 'Environmental'] }, { key: 'item', label: 'What is happening' }, { key: 'effect', label: 'Likely effect on people served' }, { key: 'likelihood', label: 'Likelihood', type: 'select', options: LEVEL }, { key: 'impact', label: 'Impact', type: 'select', options: LEVEL }] }] },
  { id: 'swot', name: 'SWOT analysis', stage: 0, family: 'Policy',
    purpose: 'A SWOT analysis compares strengths and weaknesses within a team with opportunities and threats outside it.',
    when: 'Strategic planning, program redesign or preparing a proposal.',
    basis: 'Strengths, weaknesses, opportunities and threats, followed by strategies that connect them.',
    parts: [
      { type: 'list', key: 's', label: 'Strengths (inside the program)' }, { type: 'list', key: 'w', label: 'Weaknesses (inside the program)' },
      { type: 'list', key: 'o', label: 'Opportunities (outside)' }, { type: 'list', key: 't', label: 'Threats (outside)' },
      { type: 'text', key: 'strategies', label: 'Strategies: which strengths meet which opportunities, and which weaknesses need protection from which threats', multiline: true }
    ] },
  { id: 'stake', name: 'Stakeholder analysis', stage: 1, family: 'Policy', calc: 'stake',
    purpose: 'Stakeholder analysis identifies who experiences a decision, who can influence it and whose perspective may be missing.',
    when: 'Before engagement begins, and again when the proposal changes.',
    basis: 'Influence and interest grid, with an added check for people directly affected but with little formal influence.',
    parts: [{ type: 'rows', key: 'rows', label: 'Stakeholders', hint: 'Name groups or roles, not individuals. Influence and interest: 1 is low, 5 is high.',
      columns: [{ key: 'name', label: 'Group or role' }, { key: 'influence', label: 'Influence', type: 'select', options: FIVE }, { key: 'interest', label: 'Interest', type: 'select', options: FIVE }, { key: 'affected', label: 'Directly affected?', type: 'select', options: ['Yes', 'No'] }, { key: 'plan', label: 'How they will shape the work' }] }] },
  { id: 'cbpr', name: 'Community partnership planner', stage: 1, family: 'Practice',
    purpose: 'Community partnership planning sets out how community members will share decisions, resources and interpretation of findings.',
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
    purpose: 'An equity impact assessment examines who may benefit or face barriers under a proposed change while options are still open.',
    when: 'Any policy, rule, notice, budget or program change that affects people served or staff.',
    basis: 'Common equity impact questions. Use alongside the Equity Analysis Toolkit and confirm the process required for your decision with the responsible agency.',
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
    purpose: 'An equity data dashboard compares the share of people reaching a result in different groups. The group each rate starts with affects its meaning.',
    when: 'Monitoring access or outcomes by race, ethnicity, disability, age, language, geography or other groups.',
    basis: 'Outcome percentages with Wilson 95% confidence intervals and a ratio to a reference group. These intervals assume independent yes/no observations; they do not correct for survey weights, clustering, missing data or bias. Display suppression is not a privacy guarantee.',
    parts: [
      { type: 'text', key: 'measure', label: 'Outcome being measured', hint: 'For example: people connected to employment support within 90 days.' },
      { type: 'text', key: 'reference', label: 'Group to compare with', hint: 'Enter a group name exactly as written below. Choose it for a stated reason, not because it is automatically the standard.' },
      { type: 'text', key: 'threshold', label: 'Hide results when a count is below', hint: '6 is an editable demonstration setting, not an agency release rule. Use your approved data stewardship rules. The downloaded JSON retains all original counts.', numeric: true },
      { type: 'rows', key: 'rows', label: 'Groups', hint: 'Use non-identifying group labels and aggregate counts for the same outcome and time period. Each person must be counted once within a group. Do not enter weighted survey estimates here.', columns: [{ key: 'group', label: 'Group' }, { key: 'numerator', label: 'Reached the outcome', type: 'number' }, { key: 'denominator', label: 'Total in group', type: 'number' }] }
    ] },
  { id: 'bench', name: 'Benchmarking', stage: 2, family: 'Data', calc: 'bench',
    purpose: 'Benchmarking compares results with a relevant reference point using consistent definitions and time periods.',
    when: 'Setting targets, finding peers to learn from, or checking progress over time.',
    basis: 'Comparison to a benchmark with tied ranks and differences. Match definitions, eligibility, reporting periods and population context. These ranks do not account for statistical uncertainty.',
    parts: [
      { type: 'text', key: 'measure', label: 'Measure' },
      { type: 'text', key: 'benchmark', label: 'Benchmark or standard', numeric: true },
      { type: 'select', key: 'direction', label: 'Better is', options: ['Higher', 'Lower'] },
      { type: 'text', key: 'source', label: 'Where the benchmark comes from' },
      { type: 'rows', key: 'rows', label: 'Comparison units', columns: [{ key: 'unit', label: 'Program, agency, region or period' }, { key: 'period', label: 'Reporting period' }, { key: 'value', label: 'Value', type: 'number' }] }
    ] },
  { id: 'map', name: 'County map', stage: 2, family: 'Data', calc: 'map',
    purpose: 'A county map shows where an indicator varies across Minnesota and helps identify questions for local partners.',
    when: 'Planning rollouts, spotting service deserts, or comparing metro and Greater Minnesota.',
    basis: 'County areas shaded in up to five groups based on the entered values, with a full data table. Ties can make groups uneven. Maps describe patterns, not causes or individual circumstances. Tribal Nation entries are separate; county boundaries do not represent Tribal jurisdiction.',
    parts: [
      { type: 'text', key: 'measure', label: 'Measure shown on the map', hint: 'For example: people served per case manager FTE. State the unit, period and source. Use only data approved for this level of geography; do not enter addresses or person-level records.' },
      { type: 'select', key: 'direction', label: 'Darker means', options: ['Higher values', 'Lower values'] },
      { type: 'text', key: 'csv', label: 'County values (CSV: county,value)', hint: 'One county per line, with one value for the same measure and period. Example format only: Hennepin,12. Leave missing values blank; do not use 0 for missing data. Download the template for all 87 names.', multiline: true },
      { type: 'rows', key: 'tribal', label: 'Tribal Nation values (optional)', columns: [{ key: 'nation', label: 'Tribal Nation' }, { key: 'value', label: 'Value', type: 'number' }] }
    ] },
  { id: 'cba', name: 'Cost-benefit analysis', stage: 3, family: 'Policy', calc: 'cba',
    purpose: 'Cost-benefit analysis compares costs and benefits that can reasonably be valued in money on a common time basis.',
    when: 'Funding and resource decisions where benefits can reasonably be put in dollars.',
    basis: 'Bring future costs and benefits to the same starting date, then subtract costs from benefits. The benefit-cost ratio divides total discounted benefits by costs. Low, middle and high are matching input estimates, not best- and worst-case bounds. Missing entries make results incomplete.',
    parts: [
      { type: 'text', key: 'option', label: 'Option being analyzed' },
      { type: 'text', key: 'baseline', label: 'What happens if you keep the current approach?', hint: 'Enter only costs and benefits that change compared with this starting point.', multiline: true },
      { type: 'text', key: 'scope', label: 'Whose costs and benefits, over what time period?', hint: 'Record the population, start year, number of years, currency and price year. Keep inflation assumptions consistent.', multiline: true },
      { type: 'text', key: 'evidence', label: 'Where do the estimates come from?', hint: 'Record sources, dates and assumptions. Do not count the same benefit twice.', multiline: true },
      { type: 'text', key: 'rate', label: 'Discount rate (%)', hint: 'Use the rate your budget or finance office specifies.', numeric: true },
      { type: 'rows', key: 'rows', label: 'Costs and benefits', hint: 'Year 0 is now. Record who pays or who receives each item.',
        columns: [{ key: 'item', label: 'Item' }, { key: 'kind', label: 'Type', type: 'select', options: ['Cost', 'Benefit'] }, { key: 'year', label: 'Year', type: 'number' }, { key: 'low', label: 'Low ($)', type: 'number' }, { key: 'mid', label: 'Middle ($)', type: 'number' }, { key: 'high', label: 'High ($)', type: 'number' }, { key: 'who', label: 'Who pays or receives', type: 'select', options: ['State', 'Counties and Tribal Nations', 'Providers', 'People and families', 'Federal', 'Shared'] }] },
      { type: 'text', key: 'unpriced', label: 'Benefits and costs that cannot fairly be put in dollars', multiline: true },
      { type: 'text', key: 'next', label: 'What needs checking before a decision?', hint: 'Name an owner and check-in date. Consider who gains or loses, affordability and how uncertain estimates could change the choice.', multiline: true }
    ] },
  { id: 'cea', name: 'Cost-effectiveness analysis', stage: 3, family: 'Policy', calc: 'cea',
    purpose: 'Cost-effectiveness analysis compares the cost of different ways to achieve the same measurable result.',
    when: 'When outcomes, such as people housed or months employed, cannot easily be put in dollars.',
    basis: 'Cost per outcome and the added cost for each added outcome compared with the first option.',
    parts: [
      { type: 'text', key: 'outcome', label: 'Outcome counted (one unit)', hint: 'For example: a transfer completed with no gap in services.' },
      { type: 'text', key: 'scope', label: 'Make the options comparable', hint: 'Use the same population, time period, outcome definition, cost perspective and price year. Count beneficial outcomes: more must mean better.', multiline: true },
      { type: 'rows', key: 'rows', label: 'Options', hint: 'Put the current approach first; it is the comparison. Include the same kinds of costs in each option.', columns: [{ key: 'option', label: 'Option' }, { key: 'cost', label: 'Total cost ($)', type: 'number' }, { key: 'outcomes', label: 'Outcomes achieved', type: 'number' }, { key: 'source', label: 'Source of the estimates' }] },
      { type: 'text', key: 'next', label: 'What would make an option worth its added cost?', hint: 'Record your decision criteria, uncertainty, effects on different groups and the person who will review them. A lower average cost alone does not select the best option.', multiline: true }
    ] },
  { id: 'toc', name: 'Theory of change', stage: 4, family: 'Program',
    purpose: 'A theory of change explains why an action is expected to lead to a result and which assumptions connect the two.',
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
    purpose: 'The Consolidated Framework for Implementation Research helps teams examine conditions that help or hinder a change in practice.',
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
    purpose: 'RE-AIM looks at reach, effectiveness, adoption, implementation and maintenance. These questions connect who benefits with whether a change lasts.',
    when: 'Planning a rollout or pilot, and reviewing it after launch.',
    basis: 'Reach, Effectiveness, Adoption, Implementation and Maintenance, with an equity question for each.',
    parts: [] },
  { id: 'logic', name: 'Logic model', stage: 5, family: 'Program', calc: 'logic',
    purpose: 'A logic model connects resources, activities and outputs to the changes people are expected to experience.',
    when: 'Planning, funding requests and setting up an evaluation.',
    basis: 'Inputs, activities, outputs, short-, medium- and long-term outcomes, and impact.',
    parts: [
      { type: 'list', key: 'inputs', label: 'Inputs' }, { type: 'list', key: 'activities', label: 'Activities' }, { type: 'list', key: 'outputs', label: 'Outputs (counts of what was done)' },
      { type: 'list', key: 'short', label: 'Short-term outcomes' }, { type: 'list', key: 'medium', label: 'Medium-term outcomes' }, { type: 'list', key: 'long', label: 'Long-term outcomes' },
      { type: 'list', key: 'impact', label: 'Impact' }, { type: 'text', key: 'external', label: 'Outside factors that could help or get in the way', multiline: true }
    ] },
  { id: 'rba', name: 'Results-Based Accountability', stage: 5, family: 'Program', calc: 'rba',
    purpose: 'Results-Based Accountability connects a broader community result to what a service does, how well it does it and whether people are better off.',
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
    purpose: 'An evaluation plan sets out what a team hopes to learn, whose experience matters and what evidence can answer the question.',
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
    purpose: 'A key performance indicator is a measure chosen to track progress toward a specific result. A dashboard makes changes in that measure easier to see.',
    when: 'Ongoing monitoring and regular performance reviews.',
    basis: 'Progress = (current - baseline) / (target - baseline). Labels describe movement, not whether work is on schedule. Set a dated target and expected progress with the people responsible; review context before acting.',
    parts: [{ type: 'rows', key: 'rows', label: 'Measures', columns: [{ key: 'kpi', label: 'Measure' }, { key: 'baseline', label: 'Baseline', type: 'number' }, { key: 'target', label: 'Target', type: 'number' }, { key: 'current', label: 'Current', type: 'number' }, { key: 'period', label: 'Current reporting period' }, { key: 'due', label: 'Target due date' }, { key: 'owner', label: 'Owner (role)' }, { key: 'next', label: 'Next step and review date' }] }] },
  { id: 'trauma', name: 'Trauma-informed evaluation check', stage: 6, family: 'Practice',
    purpose: 'Trauma-informed evaluation considers how asking for information may affect people and protects their choice over what they share.',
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
    purpose: 'Culturally responsive evaluation involves people in deciding what success means and interpreting findings in their own context.',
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
