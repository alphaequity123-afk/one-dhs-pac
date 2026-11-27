import { practiceCards } from "@/lib/workplace/practice-cards";
import { pilotBody, pilotSlug } from "@/lib/workplace/pilot-content";
import { CurrentPracticeReading } from "@/components/current-practice-reading";
import Link from "next/link";
import pilot from "@/lib/workplace/practice-pilot.json";
import "./explore.css";

export const metadata = { title: "Explore an everyday practice | One DSD Workplace" };

export const dynamic = "force-dynamic";
export default async function ExploreWorkplacePractice() {
  const {cards,unavailable}=await practiceCards(pilot.pilots, pilotSlug, pilotBody);
  return <div className="shell workplace-explore">
    <nav aria-label="Breadcrumb"><Link href="/one-dsd/workplace">One DSD Workplace</Link> / Explore a practice</nav>
    <p className="kicker">Books into everyday practice</p>
    <h1>A useful pause in the work you do</h1>
    <p><Link href="/one-dsd/workplace/project-practice">Working through a project decision? Explore practical tools and follow-through.</Link></p>
    <p className="lede-text">Choose a situation that feels useful to you. Each short tool stands on its own: notice an assumption, consider another perspective and try a thoughtful next step.</p>
    <p>Participation is voluntary and individual. Use any tool, in any order, or leave it for another time. There are no completion requirements or reflection submissions on this page. You do not need to read the books first.</p>
    {unavailable ? <p role="status">The practice resources are temporarily unavailable. Please try again later.</p> : !cards.length ? <p>No practice tools are currently published here.</p> : null}
    <nav id="top-of-practices" className="explore-choices" aria-label="Choose a practice">
      {cards.map(({item:tool,resource}) => <a key={tool.id} href={`#${tool.id}`}><strong>{resource.title}</strong><span>About {tool.minutes} minutes · {tool.gap}</span></a>)}
    </nav>
    <p className="meta">These are original program practice tools informed by published perspectives. They are not book excerpts, assessments or interventions validated for this workplace.</p>
    {cards.map(({item:tool,resource,unchanged}) => !unchanged ? <CurrentPracticeReading key={tool.id} id={tool.id} resource={resource}/> : <section id={tool.id} key={tool.id} aria-labelledby={`${tool.id}-title`} className="explore-tool">
      <p className="meta">About {tool.minutes} minutes · Use independently</p>
      <h2 id={`${tool.id}-title`}>{tool.title}</h2>
      <p>{tool.purpose}</p>
      <div className="explore-scenario"><h3>Practice scenario</h3><p className="meta">An illustrative example created for learning.</p><p>{tool.scenario}</p></div>
      <h3>Leave room for more than one explanation</h3>
      <ul>{tool.ambiguity.map(text => <li key={text}>{text}</li>)}</ul>
      <h3>Try a next step</h3>
      <ol>{tool.practice.map(text => <li key={text}>{text}</li>)}</ol>
      <h3>Words you might adapt</h3><blockquote>{tool.words_to_try}</blockquote>
      <details><summary>Pause for an optional reflection</summary>
        <p>Consider either prompt on your own. Nothing needs to be entered or submitted here.</p>
        <p><strong>In your work:</strong> {tool.professional_reflection}</p>
        <p><strong>From your own experience:</strong> {tool.personal_reflection}</p>
      </details>
      <h3>If you choose to try it</h3><p>{tool.follow_up}</p>
      <p><strong>Keep in mind:</strong> {tool.limits}</p>
      <details><summary>Explore this situation with Ask</summary>
        <p>These prompts start from the practice scenario above, an illustrative example created for learning. If you add context in Ask, leave out identifying personnel or client details.</p>
        <ul>{tool.ask_prompts.map(prompt => <li key={prompt}><Link href={`/ask?${new URLSearchParams({ q: `${prompt} Use the workplace practice tool "${tool.title}". Use this practice scenario: ${tool.scenario} Offer practical options without inferring anyone's identity, needs or authority.` }).toString()}`}>{prompt}</Link></li>)}</ul>
      </details>
      <details><summary>Books and perspectives behind this tool ({tool.books.length})</summary>
        <p>These links open program-authored reading summaries, not the full books. The notes distinguish a publication's contribution from our suggested workplace application.</p>
        <ul className="explore-books">{tool.books.map(book => <li key={book.id}>
          <Link href={`/r/${book.resource_slug}`}><strong>{book.title}</strong></Link>
          <p>{book.authors} · {book.educational_contribution}</p>
          <p>{book.selection_reason_and_scope}</p>
          <p className="meta">{book.verification_note}</p>
          {book.primary_bibliography_url ? <a href={book.primary_bibliography_url} rel="noreferrer">Publisher information</a> : null}
        </li>)}</ul>
      </details>
      <p><a href="#top-of-practices">Choose another practice</a></p>
    </section>)}
    <section className="explore-tool" aria-labelledby="explore-sources-title">
      <h2 id="explore-sources-title">How to use these perspectives</h2>
      <p>Research, practitioner frameworks, conceptual scholarship, memoir and essays offer different kinds of insight. A published perspective can open a useful question without predicting an individual's experience.</p>
      <p>For this initial selection, the available program summaries of all 15 books were reviewed and seven publisher records or listings were checked. Full books were not read for this pass. Publisher checks establish identity and broad scope, not every claim in a summary. Each reading above states what was checked.</p>
      <p>Notice what becomes clearer or more usable, and what remains unresolved. Participation does not establish a person's cultural orientation or prove a change in workplace culture.</p>
      <p><Link href="/one-dsd/workplace/practice">Explore more everyday workplace practices</Link> · <Link href="/one-dsd/workplace">Return to One DSD Workplace</Link></p>
    </section>
  </div>;
}
