import Link from "next/link";
import { notFound } from "next/navigation";
import { ResourceDownloads } from "@/components/resource-downloads";
import { sentenceGroups } from "@/lib/equity-toolkit/paragraphs";
import { READINGS_HOME, SERVICE_NOTICE_READINGS, connectionsFor, readingById, readingHref, sectionTitle, themeTitle, writtenForDsd } from "@/lib/readings/collection";
import { currentUnit } from "@/lib/unit";
import "../readings.css";

type Params = { params: Promise<{ readingId: string }> };

export async function generateMetadata({ params }: Params) {
  const book = readingById((await params).readingId);
  return book ? { title: book.title, description: `Reading notes: ${book.title} by ${book.authors}.` } : { title: "Reading not found" };
}

const paragraphs = (texts: readonly string[]) => texts.flatMap(text => sentenceGroups(String(text)));

/**
 * One reading, moved from the original One DSD app on 2026-12-07. It uses this application's layout on both sites.
 * Not moved: the knowledge-graph lists ("where these ideas live", community briefs that suggest the book) and owner
 * editing. On One DHS, notes written for Disability Services Division staff are labelled as such.
 */
export default async function ReadingPage({ params }: Params) {
  const book = readingById((await params).readingId);
  if (!book) notFound();
  const dhs = currentUnit().id === "dhs";
  const path = readingHref(book.id);
  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Learn</Link> › <Link href={READINGS_HOME}>Books and ideas</Link> › {book.title}</p>
    <p className="eyebrow">{sectionTitle(book.section)}</p>
    <h1>{book.title}</h1>
    <p className="lede">{book.authors}</p>
    <details className="reading-downloads"><summary>Download or share this reading</summary>
      <ResourceDownloads slug={book.id} title={book.title} noun="reading" download={`/api/downloads/page?path=${encodeURIComponent(path)}`} share={path} />
    </details>
    <article className="reading reading-article">
      <section><h2>About this book</h2>{paragraphs(book.overview).map((text, i) => <p key={i}>{text}</p>)}</section>
      <section><h2>Key ideas</h2><p>These reading notes present the author&apos;s arguments for reflection and discussion. They are not statements of DHS policy.</p><ul>{book.mainPoints.map((text, i) => <li key={i}>{text}</li>)}</ul></section>
      <details><summary>Read the full summary</summary>{paragraphs(book.summary).map((text, i) => <p key={i}>{text}</p>)}</details>
      <section><h2>Use this reading</h2>
        <details><summary>Connections to your work</summary>
          {dhs && writtenForDsd(book) ? <p><span className="pill">From the Disability Services Division</span> These notes were written for Disability Services Division staff. Adapt them to your own work.</p> : null}
          {paragraphs(book.relevance).map((text, i) => <p key={i}>{text}</p>)}
          <p><Link href={`${READINGS_HOME}/pathways#collection-${book.section}`}>Explore a practical question with this collection</Link></p>
        </details>
        <details><summary>Reflect or discuss with your team</summary>
          <ol>{book.questions.map((text, i) => <li key={i}>{text}</li>)}</ol>
          <p>Choose one question that matters to your work. You can reflect privately, use a practice example or discuss the ideas with colleagues.</p>
        </details>
      </section>
      {connectionsFor(book).map(item => <section key={item.course} className="reading-path"><h2>Put an idea into practice</h2><p>{item.reason}</p><p>{item.practice}</p><p>This activity is a learning suggestion inspired by the reading.</p><p><Link href={`/courses/${item.course}`}>Continue with the related course</Link></p><p>Return to your reflection after trying the idea. What evidence would help you judge whether it made a difference?</p></section>)}
      {(SERVICE_NOTICE_READINGS as readonly string[]).includes(book.id) ? <section className="reading-path"><h2>Try an example</h2><p>Explore how a service notice can create work for the person receiving it, then consider a more accessible approach.</p><p><Link href={`${READINGS_HOME}/practice/service-notice`}>Improve a service notice</Link></p></section> : null}
      <details><summary>Keep exploring</summary><ul className="reading-links">{book.themes.map(id => <li key={id}><Link href={`${READINGS_HOME}?theme=${id}`}>{themeTitle(id)}</Link></li>)}</ul></details>
      <details><summary>About these reading notes</summary>
        <p>These notes summarize and discuss the book; they do not reproduce the full text. Ideas attributed to the author are perspectives for consideration, not statements of DHS policy. Consult the book for its complete argument and the applicable guidance for decisions in your work.</p>
        <p><a href={book.sourceUrl} rel="noopener noreferrer">Find the original book and available editions</a></p>
        {book.editionNote ? <p>{book.editionNote}</p> : null}
      </details>
    </article>
  </div>;
}
