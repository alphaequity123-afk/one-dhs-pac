import Link from "next/link";
import { currentUnit } from "@/lib/unit";


/**
 * Owner decision 2026-11-22: "How to use One DSD" is an anchor of the program. It reflects the application as it is now,
 * helps anyone find their way in a couple of minutes, and stays useful as a reference. Warm and plain; no system language.
 * The earlier screen recordings showed the old design and are retired from this page.
 */
const DOORWAYS = [
  { need: "I have a question about my work", where: "Ask", href: "/ask", what: "Describe the situation in your own words. You'll get an answer with its sources, and a few good questions to explore next." },
  { need: "I have a decision in front of me", where: "Act", href: "/work", what: "Start from the decision or choose your role, and find a practical first step and a way to check whether it helped." },
  { need: "I want to learn something new", where: "Learn", href: "/learn", what: "Search for a course, or explore by task, by role or by topic. Courses, learning paths and series are all in one place." },
  { need: "I lead a team, a meeting or a project", where: "Leadership", href: "/learn/leadership", what: "Explore sixteen leadership styles, open a 20-minute team discussion kit, or turn to Leading for equity for the harder moments." },
  { need: "I want to try a situation before it's real", where: "Practice", href: "/one-dsd/workplace/practice", what: "Choose a realistic situation, decide what you would do, and see what follows." },
  { need: "I'm preparing to work with a community", where: "Communities", href: "/minnesota-communities", what: "Read a community brief to understand the community and prepare better questions. The person you're talking with is the one who answers them." },
  { need: "I want to help my team work well together", where: "Workplace", href: "/one-dsd/workplace", what: "Making it easier to speak up, team learning, and everyday practice for any member of a team." },
  { need: "I want to share a win or find a mentor", where: "Amplify Equity", href: "/one-dsd/amplify", what: "Read and share wins from across the division, join a gathering, find a mentor, and see the Culture Calendar." },
  { need: "I want to see what we're working toward", where: "The six goals", href: "/learn/equity-toolkit/goals", what: "The six equity goals of the Aging and Disability Services Administration, with the pages that support each one." },
  { need: "I'm new to equity work", where: "Begin with equity", href: "/start", what: "Start with five shared values and what they look like in everyday DSD work." },
];

const MAP = [
  { title: "Home", href: "/", what: "One card for each part of the program, with a new pick every Monday; the six goals we're working toward together; and shortcuts that start from a task." },
  { title: "Learn", href: "/learn", what: "Every course, learning path and series, with search and ways to explore by task, role or topic." },
  { title: "Practice", href: "/one-dsd/workplace/practice", what: "Realistic situations about services, partnerships and the workplace, plus practice guides for disability services." },
  { title: "Act", href: "/work", what: "Start from a decision or your role. Plain-language practice, contracts and grants, hiring and belonging, and the division's program areas." },
  { title: "Across DHS", href: "/across-dhs", what: "A directory of DHS administrations, offices and divisions, with what each one does." },
  { title: "Leadership", href: "/learn/leadership", what: "The sixteen leadership styles, team discussion kits, simulations, and Leading for equity." },
  { title: "Workplace", href: "/one-dsd/workplace", what: "Speaking up, team learning, everyday practice and Amplify Equity." },
  { title: "Communities", href: "/minnesota-communities", what: "42 community briefs with stories and photographs, a short film on using a brief at work, and Prepare for a conversation." },
  { title: "Topics A–Z", href: "/topics", what: "Find any topic by name, with its readings, tools and courses." },
  { title: "Watch and listen, Ask and Search", href: "/audio-library", what: "At the top of every page. Recordings and leadership podcasts, answers with their sources, and a search of everything at once." },
  { title: "At the bottom of every page", href: "/site-map", what: "The site map, the Audio library, the Culture Calendar, Support and more." },
];

const SCENARIOS = [
  {
    title: "A supervisor supporting a team",
    steps: [
      <>A colleague asks for written instructions before a complex assignment. The supervisor opens <Link href="/ask">Ask</Link> and describes the situation, leaving out names.</>,
      <>The answer explains what to consider and suggests a next step. From <strong>You might also ask</strong>, the supervisor chooses a question about making written guidance part of how the team works.</>,
      <>They open <Link href="/learn/leadership/styles/coaching">Coaching or developmental leadership</Link> to think about how they develop everyone, not only the people it comes easiest with.</>,
      <>They practice in <Link href="/practice/disability/leadership">Lead an accessible and accountable DSD workplace</Link> and copy their draft into their own notes.</>,
    ],
  },
  {
    title: "An analyst explaining what the data shows",
    steps: [
      <>In <Link href="/learn?view=task">Learn, by task</Link>, the analyst chooses the task closest to their work and opens a suggested course.</>,
      <>They work through <Link href="/practice/disability/data">Use disability data without losing people&apos;s experience</Link> and compare their approach with the feedback.</>,
      <>They ask <Link href="/ask">Ask</Link> to check their reasoning about what the numbers can and can&apos;t show, then follow the sources listed under the answer.</>,
      <>They use <strong>Copy answer</strong> to keep the explanation and its sources with their working notes.</>,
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
      <p className="eyebrow">Welcome</p>
      <h1>How to use {unit.short}</h1>
      <p className="guide-lede">{unit.name} brings together learning, practical guidance and trusted sources for the work of the Disability Services Division. Here&apos;s how to find your way around, and how to get the most from it.</p>
      <p><strong>New here?</strong> Start with <Link href="/program-introduction">the introduction</Link>, a two-minute overview you can read or listen to, or <Link href="/walkthrough">read the tour</Link> of what each part offers.</p>
    </header>

    <section aria-labelledby="doorways-title" className="guide-section">
      <p className="eyebrow">Start here</p>
      <h2 id="doorways-title">Start with what you need</h2>
      <ul className="guide-doorways">{DOORWAYS.map(d => <li key={d.need}><Link href={d.href}>
        <span className="guide-need">{d.need}</span>
        <span className="guide-where">{d.where}</span>
        <span className="guide-what">{d.what}</span>
      </Link></li>)}</ul>
    </section>

    <section id="learn" aria-labelledby="map-title" className="guide-section">
      <p className="eyebrow">Find your way</p>
      <h2 id="map-title">A map of {unit.short}</h2>
      <p className="guide-section-lede">The menu under the banner takes you to each part. The same menu is on every page, so you can always find your way back.</p>
      <ul className="guide-map">{MAP.map(m => <li key={m.title}><Link href={m.href}><strong>{m.title}</strong><span>{m.what}</span></Link></li>)}</ul>
    </section>

    <section aria-labelledby="ask-tips-title" className="guide-section">
      <p className="eyebrow">Ask</p>
      <h2 id="ask-tips-title">Getting the most from Ask</h2>
      <div className="guide-tips">
        <ul>
          <li><strong>Describe the situation.</strong> Say what&apos;s happening and what you&apos;re trying to decide or do. Mentioning your role or team helps Ask fit the answer to your work.</li>
          <li><strong>Keep it general.</strong> Ask works best with the situation, not names or case details.</li>
          <li><strong>Check the sources.</strong> Each answer lists the resources it draws on, so you can read further and confirm what applies to your decision.</li>
          <li><strong>Go deeper.</strong> Under each answer, <em>You might also ask</em> suggests questions a thoughtful colleague might raise next. Choose one to continue the conversation.</li>
          <li><strong>Keep or pass it on.</strong> Use <em>Copy answer</em> to keep the answer and its sources, or <em>Share</em> to send it to a colleague.</li>
        </ul>
        <p><Link className="button" href="/ask">Open Ask</Link></p>
      </div>
    </section>

    <section aria-labelledby="scenarios-title" className="guide-section">
      <p className="eyebrow">See it in practice</p>
      <h2 id="scenarios-title">Three ways colleagues use {unit.short}</h2>
      <div className="guide-scenarios">{SCENARIOS.map((s, i) => <details key={s.title} open={i === 0}>
        <summary>{s.title}</summary>
        <ol>{s.steps.map((step, j) => <li key={j}>{step}</li>)}</ol>
      </details>)}</div>
    </section>

    <section aria-labelledby="help-title" className="guide-section">
      <p className="eyebrow">Help</p>
      <h2 id="help-title">Need a hand?</h2>
      <ul className="guide-help">
        <li><Link href="/support"><strong>Support</strong><span>Find the person or area that can help with your question.</span></Link></li>
        <li><Link href="/site-map"><strong>Site map</strong><span>Every part of {unit.short} on one page.</span></Link></li>
        <li><Link href="/audio-library"><strong>Audio library</strong><span>Leadership podcasts and course recordings, with the full text alongside.</span></Link></li>
      </ul>
      <p className="guide-note">Every page works with a keyboard and a screen reader, recordings come with their full text, and downloads are offered in several formats so you can use what works best for you.</p>
    </section>
  </div>;
}
