import Link from 'next/link';

const contexts = {
  policy: {
    title: 'Analysis tools for policy and service decisions',
    intro: 'Start with the question in front of you. Each tool helps you document an action and follow-up.',
    links: [
      ['needs','Identify a service or access gap'], ['rootcause','Find what may be causing a recurring problem'],
      ['pestle','Scan outside changes that may affect a decision'], ['swot','Review strengths, limitations, opportunities and risks'],
      ['stake','Plan who needs to be involved'], ['cbpr','Plan shared work with community partners'],
      ['equityia','Examine access and equity effects'], ['cba','Compare costs and monetary benefits'],
      ['cea','Compare costs for the same outcome']
    ],
  },
  evidence: {
    title: 'Tools for evidence and results',
    intro: 'Use these when you need to examine a service pattern or find out whether a change helped.',
    links: [
      ['equitydash','Compare approved aggregate outcomes'], ['bench','Compare a measure with a suitable reference'],
      ['map','Explore aggregate differences by county'], ['evalfw','Plan an evaluation'],
      ['kpi','Track a measure over time'], ['rba','Review how much, how well and whether people are better off'],
      ['trauma','Make feedback safer and more voluntary'], ['cre','Check whether evaluation fits the people and context']
    ],
  },
  implementation: {
    title: 'Tools for planning and implementing a change',
    intro: 'Use these with the people who will carry out, experience and assess the work.',
    links: [
      ['toc','Explain how the change is expected to work'], ['logic','Connect resources, activities and outcomes'],
      ['cfir','Find barriers and supports to implementation'], ['reaim','Plan for reach, delivery and sustainment'],
      ['stake','Plan involvement in a decision'], ['evalfw','Decide how to learn whether the change helped']
    ],
  },
} as const;
export function AnalysisWorkLinks({ context, showAll = true }: { showAll?: boolean; context: keyof typeof contexts }) {
  const item = contexts[context];
  return <section aria-label={item.title} className="analysis-work-links">
    <h2>{item.title}</h2><p>{item.intro}</p>
    <ul>{item.links.map(([tool, label]) => <li key={tool}><Link href={`/practice/analysis-toolkit?tool=${tool}`}>{label}</Link></li>)}</ul>
    {showAll && <p><Link href="/practice/analysis-toolkit">Browse all 21 analysis tools</Link></p>}
  </section>;
}
