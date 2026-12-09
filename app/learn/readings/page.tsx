import Link from "next/link";
import { READING_SECTIONS, READING_THEMES, READINGS_HOME, oneLine, readingHref, readings, searchReadings, sectionTitle } from "@/lib/readings/collection";
import "./readings.css";

export const metadata = { title: "Books and ideas for your work", description: "Reading notes on 304 books about equity, inclusion, accessibility and public service: key ideas, a summary and questions for reflection." };

const PER_PAGE = 12;
type Query = { q?: string | string[]; theme?: string | string[]; section?: string | string[]; page?: string | string[] };
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value ?? "").slice(0, 120);

function pageHref(choices: Record<string, string>, page: number) {
  const query = new URLSearchParams(Object.entries({ ...choices, page: page > 1 ? String(page) : "" }).filter(([, value]) => value));
  const text = query.toString();
  return text ? `${READINGS_HOME}?${text}` : READINGS_HOME;
}

/** Moved from the original One DSD app on 2026-12-07; uses this application's layout on both sites. */
export default async function ReadingsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const q = one(params.q).trim();
  const theme = READING_THEMES.some(item => item.id === one(params.theme)) ? one(params.theme) : "";
  const section = /^[1-9]$/.test(one(params.section)) ? one(params.section) : "";
  const found = searchReadings(q, theme, section);
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(one(params.page), 10) || 1));
  const shown = found.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const choices = { q, theme, section };
  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Learn</Link> › Books and ideas</p>
    <p className="eyebrow">Read, reflect and put ideas to work</p>
    <h1>Books and ideas for your work</h1>
    <div className="reading">
      <p>Find a perspective that helps you understand a situation, ask a better question or try a different approach. Each reading brings together an introduction, key ideas, a fuller summary and questions for reflection or conversation.</p>
      <p>The authors offer different perspectives. Use them alongside the evidence, guidance and people relevant to your work.</p>
      <p><Link href={`${READINGS_HOME}/pathways`}>Find a reading path for a question in your work</Link> · <Link href={`${READINGS_HOME}/practice/service-notice`}>Try an example: make a service notice easier to use</Link></p>
    </div>
    <form className="readings-filters" action={READINGS_HOME} method="get" role="search" aria-label="Find a reading">
      <label htmlFor="reading-q">Find a reading<input id="reading-q" name="q" defaultValue={q} type="search" placeholder="Title, author or idea" /></label>
      <label htmlFor="reading-theme">Subject<select id="reading-theme" name="theme" defaultValue={theme}><option value="">All subjects</option>{READING_THEMES.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label>
      <label htmlFor="reading-section">Reading collection<select id="reading-section" name="section" defaultValue={section}><option value="">All collections</option>{READING_SECTIONS.map((title, i) => <option value={i + 1} key={title}>{title}</option>)}</select></label>
      <button type="submit" className="button">Find readings</button>
      <Link href={READINGS_HOME}>Clear choices</Link>
    </form>
    <p role="status">{found.length
      ? `Showing ${(page - 1) * PER_PAGE + 1} to ${(page - 1) * PER_PAGE + shown.length} of ${found.length} ${found.length === 1 ? "reading" : "readings"}${found.length < readings.length ? ` (${readings.length} in all)` : ""}.`
      : q ? `No readings match “${q}” with those choices. Try a shorter phrase or a broader subject.` : "No readings match those choices. Try a broader subject."}</p>
    {shown.length ? <ul className="readings-list" aria-label="Readings">{shown.map(book => <li key={book.id}>
      <h2><Link href={readingHref(book.id)}>{book.title}</Link></h2>
      {book.mainPoints[0] ? <p>{oneLine(book.mainPoints[0])}</p> : null}
      <p className="meta">{book.authors} · {sectionTitle(book.section)}</p>
    </li>)}</ul> : null}
    {pages > 1 ? <nav className="readings-pager" aria-label="Reading result pages">
      {page > 1 ? <Link href={pageHref(choices, page - 1)}>Previous page</Link> : null}
      <span>Page {page} of {pages}</span>
      {page < pages ? <Link href={pageHref(choices, page + 1)}>Next page</Link> : null}
    </nav> : null}
  </div>;
}
