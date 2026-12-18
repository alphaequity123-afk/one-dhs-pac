import Link from "next/link";
import { currentUnit } from "@/lib/unit";


/**
 * Owner decision 2026-11-22: "How to use One DSD" is an anchor of the program. It reflects the application as it is now,
 * helps anyone find their way in a couple of minutes, and stays useful as a reference. Warm and plain; no system language.
 * The earlier screen recordings showed the old design and are retired from this page.
 */
const DOORWAYS = [
  { need: "I have a question about my work", where: "Ask", href: "/ask", what: "Describe a decision in your own words, leaving out names and private details. You can review the sources and ask a follow-up question." },
  { need: "I want to learn something new", where: "Learn", href: "/learn", what: "Search for a course, or explore by task, by role or by topic. Courses, learning paths and series are all in one place." },
  { need: "I'm preparing a decision, plan or document", where: "Disability services in practice", href: "/practice/disability", what: "Work through a realistic situation, compare your approach with feedback and draft your next step. The Equity Analysis Toolkit helps with a full review." },
  { need: "I lead or supervise people", where: "Leadership", href: "/learn/leadership", what: "Compare sixteen ways to lead. What would help someone on your team speak up or try a new responsibility?" },
  { need: "I'm working with a community", where: "Communities", href: "/minnesota-communities", what: "Prepare with community briefs and profiles, then ask about people's own preferences. A brief never speaks for an individual." },
  { need: "I need a source or a reading", where: "Library", href: "/library", what: "Find guidance, readings, tools and downloads in Word, Excel, PowerPoint and PDF." },
  { need: "I'm new to equity work", where: "Begin with equity", href: "/start", what: "Start with five shared values and what they look like in everyday DSD work." },
];

const MAP = [
  { title: "Home", href: "/", what: "Try a workplace situation, make a plan or watch the welcome video." },
  { title: "Your work", href: "/work", what: "Learning and resources for your responsibilities, with room to explore other roles." },
  { title: "Begin with equity", href: "/start", what: "The shared values behind the program and one change you can make in your own work." },
  { title: "Learn", href: "/learn", what: "Every course, learning path and series, with search and three ways to explore." },
  { title: "Leadership", href: "/learn/leadership", what: "The sixteen leadership styles, leadership courses, simulations and areas of practice." },
  { title: "Library", href: "/library", what: "Guidance, readings and tools, ready to read online or download." },
  { title: "Communities", href: "/minnesota-communities", what: "Minnesota community briefs and profiles, community outreach and the Culture Calendar." },
  { title: "Ask and Search", href: "/ask", what: "In the blue banner on every page. Ask for guidance on your work, or search everything at once." },
  { title: "At the bottom of every page", href: "/site-map", what: "The site map, the Audio library, the Culture Calendar, Support and more." },
];

const SCENARIOS = [
  {
    title: "A supervisor supporting a team",
    steps: [
      <>A colleague asks for written instructions before a complex assignment. The supervisor opens <Link href="/ask">Ask</Link> and describes the situation, leaving out names.</>,
      <>They ask a follow-up question. “How could I make written instructions available to everyone on the team?”</>,
      <>They open <Link href="/learn/leadership/styles/coaching">Coaching or developmental leadership</Link> to consider how to support people who prefer different kinds of feedback.</>,
      <>They practice in <Link href="/practice/disability/leadership">Lead an accessible and accountable DSD workplace</Link> and copy their draft into their own notes.</>,
    ],
  },
  {
    title: "An analyst explaining what the data shows",
    steps: [
      <>In <Link href="/learn?view=task">Learn, by task</Link>, the analyst chooses the task closest to their work and opens a suggested course.</>,
      <>They work through <Link href="/practice/disability/data">Use disability data without losing people&apos;s experience</Link> and compare their approach with the feedback.</>,
      <>They ask <Link href="/ask">Ask</Link> to check their reasoning about what the numbers can and can&apos;t show, then follow the sources listed under the answer.</>,
      <>They use <strong>Copy</strong> to keep the explanation and its sources with their working notes.</>,
    ],
  },
  {
    title: "A colleague supporting someone's informed choice",
    steps: [
      <>Before a conversation, the colleague reads the relevant brief in <Link href="/minnesota-communities">Communities</Link> to prepare respectful questions, remembering that no brief describes one person.</>,
      <>They practice in <Link href="/practice/disability/employment-first">Support employment goals and informed choice</Link>.</>,
      <>They find the source material in the <Link href="/library">Library</Link> and download it to share with their team.</>,
    ],
  },
];

export function DsdGuide() {
  const unit = currentUnit();
  return <div className="shell user-guide-v2">
    <p className="crumbs"><Link href="/">{unit.short}</Link></p>
    <header className="guide-head">
      <h1>How to use {unit.short}</h1>
      <p className="guide-lede">You may need a source before a meeting or a chance to try out a conversation. Choose the question that sounds closest to yours.</p>
      <p><Link href="/walkthrough">Take the tour</Link> to see how staff use One DSD tools in everyday decisions.</p>
    </header>

    <section aria-labelledby="doorways-title" className="guide-section">
      <h2 id="doorways-title">Start with what you need</h2>
      <ul className="guide-doorways">{DOORWAYS.map(d => <li key={d.need}><Link href={d.href}>
        <span className="guide-need">{d.need}</span>
        <span className="guide-where">{d.where}</span>
        <span className="guide-what">{d.what}</span>
      </Link></li>)}</ul>
    </section>

    <section id="learn" aria-labelledby="map-title" className="guide-section">
      <h2 id="map-title">A map of {unit.short}</h2>
      <p className="guide-section-lede">The main links appear at the top of the page. Open Menu for more options, including the Culture Navigator.</p>
      <ul className="guide-map">{MAP.map(m => <li key={m.title}><Link href={m.href}><strong>{m.title}</strong><span>{m.what}</span></Link></li>)}</ul>
    </section>

    <section aria-labelledby="ask-tips-title" className="guide-section">
      <h2 id="ask-tips-title">Getting the most from Ask</h2>
      <div className="guide-tips">
        <ul>
          <li>Describe what’s happening and what you’d like help deciding. You can mention your role if it helps explain the question.</li>
          <li>Leave out names, case details, health information and confidential employee information.</li>
          <li>Read any linked sources to check what applies to your decision. You can ask a follow-up question or try a suggested one.</li>
          <li>Use <em>Copy</em> to keep a response with your notes or <em>Share</em> to pass it along.</li>
        </ul>
        <p><Link className="button" href="/ask">Open Ask</Link></p>
      </div>
    </section>

    <section aria-labelledby="scenarios-title" className="guide-section">
      <h2 id="scenarios-title">Three ways colleagues use {unit.short}</h2>
      <div className="guide-scenarios">{SCENARIOS.map((s, i) => <details key={s.title} open={i === 0}>
        <summary>{s.title}</summary>
        <ol>{s.steps.map((step, j) => <li key={j}>{step}</li>)}</ol>
      </details>)}</div>
    </section>

    <section aria-labelledby="help-title" className="guide-section">
      <h2 id="help-title">Need a hand?</h2>
      <ul className="guide-help">
        <li><Link href="/support"><strong>Support</strong><span>See what to include when you ask for help with a page or document.</span></Link></li>
        <li><Link href="/site-map"><strong>Site map</strong><span>Every part of {unit.short} on one page.</span></Link></li>
        <li><Link href="/audio-library"><strong>Audio library</strong><span>Podcasts and course conversations, with the full text alongside.</span></Link></li>
      </ul>
      <p className="guide-note">If a recording or download is hard to use, look for a transcript or another format. <Link href="/accessibility">Accessibility information</Link> can help you find support.</p>
    </section>
  </div>;
}
