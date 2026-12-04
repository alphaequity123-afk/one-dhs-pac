import { PageBand as PacBand } from "@/components/page-band";
import Link from "next/link";
import { PER_PAGE, RESEARCH_ENTRIES, RESEARCH_SECTIONS, researchLetters, researchTopics, searchResearch, trainingBasis } from "@/lib/content/research-catalog";
import type { ResearchEntry } from "@/lib/content/research-catalog";
import styles from "./research.module.css";

export const metadata = { title: "Research and evidence" };

const BASE = "/research-and-evidence";
type Search = { q?: string; section?: string; topic?: string; letter?: string; page?: string; training?: string };
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

function href(params: Record<string, string>) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return query ? `${BASE}?${query}` : BASE;
}

function Entry({ entry }: { entry: ResearchEntry }) {
  const outside = entry.href.startsWith("http");
  const by = [entry.authors, entry.year ? `(${entry.year})` : "", entry.source && entry.source !== "This program" ? entry.source : ""].filter(Boolean).join(" ");
  return <li className={styles.entry}>
    <p className={styles.kind}>{entry.evidence}</p>
    <h3>{outside
      ? <a href={entry.href} rel="noreferrer" target="_blank">{entry.title}</a>
      : <Link href={entry.href}>{entry.title}</Link>}</h3>
    {by ? <p className={styles.by}>{by}</p> : null}
    {entry.note ? <p>{entry.note}</p> : null}
    {entry.cited?.length ? <p className={styles.used}>Used in: {entry.cited.slice(0, 2).map((c, i) => <span key={c.href}>{i ? "; " : ""}<Link href={c.href}>{c.title}</Link></span>)}</p> : null}
  </li>;
}

export default async function ResearchAndEvidencePage({ searchParams }: { searchParams: Promise<Search> }) {
  const raw = await searchParams;
  const q = one(raw.q).slice(0, 120), section = one(raw.section), topic = one(raw.topic), letter = one(raw.letter), training = one(raw.training);
  const topics = researchTopics();
  const browsing = Boolean(q || section || topic || letter);
  const matches = searchResearch({ q, section, topic, letter });
  const pages = Math.max(1, Math.ceil(matches.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(one(raw.page), 10) || 1));
  const shown = matches.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const keep = { q, section, topic, letter };

  return <div className={styles.page}>
    <PacBand title="Research and evidence" lead="Find the studies, data, laws, guidance and community background behind the work, and see what kind of evidence each one is." image="/images/home/research.jpg" />

    {!browsing && !training ? <section aria-labelledby="companions-title">
      <h2 id="companions-title">Research into practice</h2>
      <p>Start with a question you recognize. These companions connect published research with human services work, keeping the authors’ findings distinct from our examples and possible applications.</p>
      <p>Browse by topic, then by title. You can read the source, explore a concept or try a situation; there is no required sequence.</p>
      <article className={styles.companion}>
        <p>Workplace equity and opportunity</p>
        <h3><Link href="/research-and-evidence/racioethnic-equity">What opportunity looks like at work</Link></h3>
        <p>How everyday decisions can shape what people believe about fair opportunity. Based on Garcia, Hatter, Avery and McKay’s 2026 research on racioethnic equity.</p>
        <p><Link href="/research-and-evidence/racioethnic-equity">Explore the research companion</Link></p>
      </article>
    </section> : null}

    <form className={styles.search} action={BASE} method="get" role="search">
      <label>Search<input type="search" name="q" defaultValue={q} placeholder="Words in a title, author or summary" /></label>
      <label>Section<select name="section" defaultValue={section}><option value="">All sections</option>{RESEARCH_SECTIONS.map(s => <option key={s.name}>{s.name}</option>)}</select></label>
      <label>Topic<select name="topic" defaultValue={topic}><option value="">All topics</option>{topics.map(t => <option key={t}>{t}</option>)}</select></label>
      <button type="submit">Search</button>
    </form>

    {!browsing && !training ? <>
      <section aria-labelledby="sections-title">
        <h2 id="sections-title">Browse by section</h2>
        <ul className={styles.tiles}>{RESEARCH_SECTIONS.map(s => {
          const count = RESEARCH_ENTRIES.filter(e => e.type === s.name).length;
          return count ? <li key={s.name}><Link href={href({ section: s.name })}><strong>{s.name}</strong><span>{s.about}</span><em>{count} entries</em></Link></li> : null;
        })}</ul>
        <p><Link href="/learn/cultural-intelligence/research">Cultural intelligence research, explained in plain language</Link> · <Link href="/learn/cultural-intelligence/research/case-studies">Cultural intelligence case studies</Link></p>
      </section>
      <section aria-labelledby="training-title">
        <h2 id="training-title">Find a basis for training</h2>
        <p>Choose a topic to see the laws, studies, guidance and data to build a session on. Sources the program already teaches from come first.</p>
        <ul className={styles.pills}>{topics.filter(t => t !== "General").map(t => <li key={t}><Link href={href({ training: t })}>{t}</Link></li>)}</ul>
      </section>
    </> : null}

    {training && !browsing ? <section aria-labelledby="basis-title">
      <h2 id="basis-title">A basis for training: {training}</h2>
      <p><Link href={BASE}>All of Research and evidence</Link></p>
      <p>Read each source before you rely on it, and check that it is current. A topic match is a starting point, not a review of the source.</p>
      {trainingBasis(training).map(group => <div key={group.section}><h2>{group.section}</h2><ul className={styles.list}>{group.entries.map(e => <Entry key={e.href} entry={e} />)}</ul></div>)}
    </section> : null}

    {browsing ? <section aria-labelledby="results-title">
      <h2 id="results-title">{section || (topic ? topic : "Results")}</h2>
      <p role="status">{matches.length} {matches.length === 1 ? "entry" : "entries"}, A to Z. <Link href={BASE}>Start over</Link></p>
      <nav aria-label="Jump to a letter"><ul className={styles.letters}>
        {letter ? <li><Link href={href({ q, section, topic })}>All</Link></li> : null}
        {researchLetters(searchResearch({ q, section, topic, letter: "" })).map(l => <li key={l}><Link aria-current={l === letter ? "true" : undefined} href={href({ q, section, topic, letter: l })}>{l}</Link></li>)}
      </ul></nav>
      {shown.length ? <ul className={styles.list}>{shown.map(e => <Entry key={e.href} entry={e} />)}</ul> : <p>Nothing matched. Try fewer words, or a different section or topic.</p>}
      {pages > 1 ? <nav aria-label="Result pages" className={styles.pager}>
        {page > 1 ? <Link href={href({ ...keep, page: String(page - 1) })}>Previous</Link> : <span />}
        <span>Page {page} of {pages}</span>
        {page < pages ? <Link href={href({ ...keep, page: String(page + 1) })}>Next</Link> : <span />}
      </nav> : null}
    </section> : null}

    <section aria-labelledby="reading-evidence">
      <h2 id="reading-evidence">How to read the labels</h2>
      <p>The label on each entry says what it is, based on where it was published. It does not rate its quality. A published study can still have limits, a summary is not the source itself, and book summaries are ideas to consider rather than evidence. Community briefs are preparation, never a profile of a person.</p>
    </section>
  </div>;
}
