import { PageBand } from "@/components/page-band";
import { practiceCards } from "@/lib/workplace/practice-cards";
import { projectPracticeBody } from "@/lib/workplace/project-practice-body";
import { CurrentPracticeReading } from "@/components/current-practice-reading";
import bookPractice from "@/lib/workplace/practice-pilot.json";
import Link from "next/link";
import { equityToolkitHref } from "@/lib/unit-redirects";
import practice from "@/lib/workplace/project-practice.json";
import { projectPracticeAskHref, projectPracticeSlug, projectPracticeSources } from "@/lib/workplace/project-practice-evidence";
import { ResourceSources } from "@/components/resource-sources";
import { ResourceDownloads } from "@/components/resource-downloads";
import "../explore/explore.css";

export const metadata = { title: "From project questions to everyday practice | One DSD Workplace" };
export const dynamic = "force-dynamic";
export default async function ProjectPracticePage() {
  const {cards,unavailable}=await practiceCards(practice.tools, tool=>projectPracticeSlug(tool.id), projectPracticeBody);
  return <div className="shell workplace-explore">
    <nav aria-label="Breadcrumb"><Link href="/one-dsd/workplace">One DSD Workplace</Link> / Project questions and practice</nav>
    <PageBand title="Bring learning into the next decision" lead="Use a question. Try a practice. Learn from the result." image="/images/leading-others/scenes/ic-c.4k.webp"><p>{practice.introduction}</p></PageBand>
    <p>Choose a tool that fits your question. Participation is voluntary; there is no required sequence, completion score or reflection submission.</p>
    {unavailable ? <p role="status">The practice resources are temporarily unavailable. Please try again later.</p> : !cards.length ? <p>No practice tools are currently published here.</p> : null}
    <p className="pac-actions"><Link className="button" href="/one-dsd/workplace/project-practice/policy-tools" data-hint="Six tools for waiver, rate and program changes, with a brief and clarity workbench. They work alongside the Equity Analysis Toolkit and CLAS planning." data-hint-kind="set">HCBS policy and program tools</Link></p>
    <nav id="choose-practice" className="explore-choices" aria-label="Choose a project practice">
      {cards.map(({item:tool,resource}) => <a href={`#${tool.id}`} key={tool.id}><strong>{resource.title}</strong><span>{resource.summary}</span></a>)}
    </nav>
    {cards.map(({item:tool,resource,unchanged}) => !unchanged ? <CurrentPracticeReading key={tool.id} id={tool.id} resource={resource}/> : <section className="explore-tool" id={tool.id} key={tool.id} aria-labelledby={`${tool.id}-title`}>
      <h2 id={`${tool.id}-title`}>{tool.title}</h2><p>{tool.purpose}</p>
      <div className="explore-scenario"><h3>Practice scenario</h3><p className="meta">An illustrative example created for learning.</p><p>{tool.scenario}</p></div>
      <h3>Work through the question</h3><ol>{tool.steps.map(text => <li key={text}>{text}</li>)}</ol>
      <details><summary>Reflect if it helps</summary><p>Consider a prompt without entering or submitting an answer.</p><ul>{tool.reflection.map(text => <li key={text}>{text}</li>)}</ul></details>
      <h3>Follow through</h3><ul>{tool.follow_up.map(text => <li key={text}>{text}</li>)}</ul>
      <details><summary>Keep the scope clear</summary><ul>{tool.limits.map(text => <li key={text}>{text}</li>)}</ul></details>
      <ResourceSources references={projectPracticeSources(tool)} />
      <details><summary>Prepare a question for Ask</summary><p>These links open an editable draft using the practice scenario. Review it before sending; leave out identifying case or personnel details.</p><ul>{tool.ask_prompts.map(prompt => <li key={prompt}><Link href={projectPracticeAskHref(tool, prompt)}>{prompt}</Link></li>)}</ul></details>
      <ResourceDownloads slug={projectPracticeSlug(tool.id)} title={tool.title} noun="resource" />
      <p><Link href={`/r/${projectPracticeSlug(tool.id)}`}>Open the reading and its sources</Link> · <a href="#choose-practice">Choose another tool</a></p>
    </section>)}
    <section className="explore-tool" aria-labelledby="practice-review-loop"><h2 id="practice-review-loop">Let experience improve the resource</h2>
      <p>{practice.reuse_review_loop.purpose}</p><ol>{practice.reuse_review_loop.steps.map(text => <li key={text}>{text}</li>)}</ol><p>{practice.reuse_review_loop.participation}</p>
      <p>Proposed resource changes go to the application owner for review. Using a tool does not automatically change published content or establish that an approach worked.</p>
    </section>
    <section className="explore-tool"><h2>Keep exploring</h2><p>These program-authored book summaries offer additional perspectives; they are not the full books.</p><ul>{bookPractice.pilots.map(item => item.books[0]).map(book => <li key={book.id}><Link href={`/r/${book.resource_slug}`}>{book.title}</Link> — {book.authors}</li>)}</ul></section>
    <p><Link href={equityToolkitHref()}>Equity Analysis Toolkit</Link> · <Link href="/one-dsd/workplace/project-practice/policy-tools">HCBS policy and program tools</Link> · <Link href="/one-dsd/workplace/explore">Books into everyday practice</Link> · <Link href="/one-dsd/workplace/practice">More workplace practices</Link> · <Link href="/topics">Browse topics</Link></p>
  </div>;
}
