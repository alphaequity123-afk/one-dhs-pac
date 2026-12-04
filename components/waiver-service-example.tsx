import Link from 'next/link';
import type { MouseEvent } from 'react';

const steps = [
  {
    title: 'Define the service-access gap',
    question: 'Where does the wait begin and end, and who may be missing from the records?',
    enter: 'Current wait: ____; desired wait: ____; time period: ____; source: ____. Leave unknown values blank in the tool.',
    owner: 'A service-process lead and data analyst agree on the measure with people who use the service. The policy owner checks any proposed target against current requirements.',
    links: [['needs', 'Open needs assessment']],
  },
  {
    title: 'Examine access and equity',
    question: 'Could language, disability access, location or the way the process works create different barriers?',
    enter: 'People affected: ____; what they report: ____; evidence still needed: ____. Use the equity impact questions first. Use group counts only if they are approved and comparable.',
    owner: 'Community partners and an accessibility lead help interpret barriers. The data steward decides what aggregate information may be used or shared.',
    links: [['equityia', 'Open equity impact assessment'], ['equitydash', 'Open the aggregate outcome comparison']],
  },
  {
    title: 'Compare ways to improve access',
    question: 'Would clearer next-step guidance or a supported handoff better address the identified problem?',
    enter: 'Current approach cost and outcome: ____; alternative cost and the same outcome: ____; period and sources: ____. These are possible options to examine, not proven solutions.',
    owner: 'A program lead and finance partner check comparable costs, feasibility and evidence. People affected help define what a useful outcome means.',
    links: [['cea', 'Open cost-effectiveness comparison']],
  },
  {
    title: 'Plan a small, authorized change',
    question: 'What would staff and partners need to carry out the selected change, and who might still be missed?',
    enter: 'Change to test: ____; permission needed: ____; staff or partner support: ____; reach and delivery measures: ____. Do not change a required process without the appropriate approval.',
    owner: 'The process owner agrees on scope and responsibility with frontline staff, community partners and the policy owner.',
    links: [['cfir', 'Open the implementation check'], ['reaim', 'Open reach and delivery planning']],
  },
  {
    title: 'Check what happened and decide the next step',
    question: 'Was the change delivered as intended, did access improve, and were there unintended burdens?',
    enter: 'Evaluation question: ____; approved evidence: ____; review date: ____; next action and owner: ____. Record what remains unknown before deciding to continue, adapt or stop.',
    owner: 'An evaluation lead reviews evidence with staff and people affected. The accountable program or policy owner makes the next decision.',
    links: [['evalfw', 'Open evaluation planning']],
  },
] as const;

/** An optional teaching scenario. It never inserts assumed data into a user's analysis. */
export function WaiverServiceExample({ onChoose }: { onChoose: (id: string) => void }) {
  const choose = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onChoose(id);
  };
  return <details className="waiver-service-example">
    <summary>Try a fictional waiver service-access example</summary>
    <p>A team hears that people exploring waiver services sometimes wait without clear next steps between requesting an assessment and learning what happens next. The team wants to understand the gap and improve the process. This is a fictional learning scenario, not a description of actual program performance.</p>
    <p>No counts, costs, targets or outcomes are supplied. The blanks show what to establish with approved evidence; do not substitute guesses. These tools support process improvement. They do not determine a person's waiver eligibility, authorize services or replace current policy and professional responsibilities.</p>
    <p>Start with the question that fits your work. Opening a tool here keeps your existing entries in this tab. Download your private workspace before closing or refreshing the page.</p>
    <ol>{steps.map(step => <li key={step.title}>
      <h3>{step.title}</h3><p>{step.question}</p>
      <p><strong>Fill in with your evidence:</strong> {step.enter}</p>
      <p><strong>Suggested roles to agree locally:</strong> {step.owner}</p>
      <ul>{step.links.map(([id, label]) => <li key={id}><Link href={`/practice/analysis-toolkit?tool=${id}`} onClick={event => choose(event, id)}>{label}</Link></li>)}</ul>
    </li>)}</ol>
    <p><strong>Keep the work private:</strong> Use non-identifying process notes and approved aggregate data. Do not enter names, case records, addresses or personal histories. Small counts and group combinations can identify people even without names. Ask the data steward about release rules; a hidden result is not an approval to share. Record the action, responsible role, timing and follow-up in each tool's Your next steps section.</p>
  </details>;
}
