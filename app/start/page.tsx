import { values } from "@/lib/essentials/values";
import Image from "next/image";
import { byUnit, currentUnit } from "@/lib/unit";
import Link from "next/link";
import { EquityIntroductionPractice } from "@/components/equity-introduction-practice";
import "./equity.css";

export const metadata = { title: "Begin with equity" };
/** One DHS readers are not all in the Disability Services Division; the examples on this page come from it. */
const LEDE = {
  dsd: "Think of a service plan you’ve helped shape. How much of it reflects what the person wants? Five values can guide your next conversation in the Disability Services Division.",
  dhs: "A meeting invitation can look the same to everyone and still leave someone out. Try an example from the Disability Services Division and consider what would help people take part in your work.",
};
export default function EquityIntroduction() {
  return <div className="equity-introduction">
    <div className="shell"><p className="crumbs"><Link href="/">{currentUnit().short}</Link> › Begin with equity</p></div>
    <header className="equity-intro-hero shell" id="new-to-dsd">
      <div><h1>Equity begins in everyday practice.</h1><p className="equity-lede">{byUnit(LEDE)}</p><a className="button" href="#understand-equity">Read the example</a></div>
      <Image src="/images/home/people-access-culture-hero.webp" width={3840} height={1748} sizes="(min-width: 850px) 48vw, 100vw" priority alt="Colleagues sharing perspectives around a conference table." />
    </header>
    <div className="shell equity-intro-body">
      <nav className="equity-jump-links" aria-label="In this introduction"><a href="#understand-equity">Understand equity</a><a href="#values">Put values into practice</a><a href="#try-it">Try a situation</a><a href="#your-next-step">Choose a next step</a></nav>
      <section id="understand-equity"><h2>Can the person apply?</h2><p>Someone finds a job they’d like to pursue. The only way to apply is online, and the form won’t work with their assistive technology. The deadline is close.</p><p>You could start by asking how they’d like to apply. Who can arrange an accessible way to submit the application in time? Who could then work with applicants to test a change to the form?</p><aside className="equity-note"><p>“What would make it possible for you to take part? Is there anything I’ve missed?”</p></aside></section>
      <section id="values"><h2>Five values for everyday decisions</h2><p>Which of these would help you talk through a decision with a colleague?</p><ul className="equity-values">{values.map(([name, meaning, action]) => <li key={name}><h3>{name}</h3><p>{meaning}</p><p className="equity-value-action">{action}</p></li>)}</ul></section>
      <EquityIntroductionPractice />
    </div>
  </div>;
}
