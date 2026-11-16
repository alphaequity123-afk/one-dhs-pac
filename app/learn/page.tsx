import Link from "next/link";
import { databaseConfigured } from "@/lib/db";
import { outcomeAreas } from "@/lib/kb/resources";
import { TIERS, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
import { LearningRoleFinder } from "@/components/learning-role-finder";
import { LearningPathways } from "@/components/learning-pathways";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { LEARNING_PATHS, learningHref } from "@/lib/learning/paths";
import { learningCatalog, learningCounts, pathwayCourses, COURSE_PAGE_SIZE } from "@/lib/learning/catalog";

export const metadata = { title: "Learn" };
export const dynamic = "force-dynamic";
type Query = Record<string, string | string[] | undefined>;

export default async function LearnPage({ searchParams }: { searchParams: Promise<Query> }) {
  if (!databaseConfigured()) return <Unavailable what="Learn" />;
  const params = await searchParams;
  const value = (key: string) => typeof params[key] === "string" ? params[key] as string : "";
  const family = JOB_FAMILIES.find(f => f.id === value("family"));
  const task = LEARNING_PATHS.find(p => p.id === value("task"));
  const tier = TIERS.find(t => t.id === value("tier"))?.id;
  const [areas, counts] = await Promise.all([outcomeAreas(), learningCounts()]);
  const area = areas.find(a => a.id === value("outcome"));
  const q = value("q").trim().slice(0, 200);
  const browsing = Boolean(q || tier || area || value("browse") === "all");
  const invalid = Boolean(value("family") && !family || value("task") && !task || value("tier") && !tier || value("outcome") && !area);
  const selected = { family: family?.id, q, tier, outcome: area?.id, browse: "all" };
  const catalog = browsing ? await learningCatalog({ q, tier, outcome: area?.id, family: family?.id, page: /^\d{1,6}$/.test(value("page")) ? Number(value("page")) : 1 }) : null;
  const steps = task ? await pathwayCourses(task.steps.map(s => s.slug)) : [];
  const heading = task?.title || (browsing ? area?.title || "Browse courses" : family?.title || "Learn");
  return <div className="shell learning-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link>{family ? <> › <Link href={learningHref({ family: family.id })}>{family.title}</Link></> : null}{task ? ` › ${task.title}` : browsing ? " › Courses" : ""}</nav>
    <h1>{heading}</h1>
    {invalid ? <p role="status">That selection is no longer available. Choose a role, task or topic below.</p> : null}
    {!family && !task && !browsing ? <><p className="reading learning-lede">Develop your knowledge and judgment in ways that support your work.</p>
      <p className="reading">Explore learning connected to your responsibilities, examine a question in greater depth, or consider a perspective that could inform your next decision. Suggested pathways connect relevant courses with opportunities to apply what you learn.</p>
      <nav className="learning-doors" aria-label="Ways to find learning"><a className="button" href="#roles">Explore learning for my role</a><a className="button secondary" href="#tasks">Explore a work priority</a><Link href="/learn?browse=all">Explore all courses</Link></nav></> : null}
    {family && !task && !browsing ? <><p className="reading">Develop your practice in {family.title.toLowerCase()}.</p><p className="meta">{family.typical_roles}</p><p>Explore a responsibility or question that matters to your work. Each pathway connects relevant courses with an opportunity to examine how the ideas apply in practice. Learning from other roles remains available whenever it offers a useful perspective.</p><p><Link href="/learn#roles">Explore another role</Link> · <Link href={`/work?family=${family.id}`}>Tools and resources for this work</Link></p></> : null}
    {task ? <section className="learning-path" aria-label="Suggested learning sequence">
      <p className="reading">{task.summary}</p><p className="meta">This suggested sequence connects understanding with practical application. Begin with the step that fits your experience and current responsibilities, and continue at your own pace.</p>
      <ol className="learning-steps">{task.steps.map((step, index) => {
        const course = steps.find(c => c.slug === step.slug);
        return <li key={step.slug}><span className="meta">Step {index + 1}</span><h2>{course ? <Link href={`/r/${course.slug}?path=${task.id}${family ? `&family=${family.id}` : ""}`}>{course.title}</Link> : "Course currently unavailable"}</h2><p>{step.purpose}</p>{course?.tier ? <span className={`pill ${course.tier}`}>{tierLabel(course.tier)}</span> : null}</li>;
      })}<li><span className="meta">Apply the learning</span><h2><a href={task.practice.href}>{task.practice.title}</a></h2><p>{task.practice.purpose}</p></li></ol>
      <p><Link href={learningHref({ family: family?.id }) + "#tasks"}>Choose another task</Link> · <Link href={learningHref({ family: family?.id, browse: "all" })}>Browse courses</Link></p>
    </section> : null}
    {!task ? <form action="/learn" method="get" className="learning-search" role="search" aria-label="Search courses">
      {family ? <input type="hidden" name="family" value={family.id} /> : null}<input type="hidden" name="browse" value="all" />
      <div><label htmlFor="course-search">Search courses</label><input id="course-search" name="q" type="search" defaultValue={q} placeholder="Try interpreters, data or hiring" maxLength={200} /></div>
      {browsing ? <><div><label htmlFor="course-topic">Topic</label><select id="course-topic" name="outcome" defaultValue={area?.id || ""}><option value="">All topics</option>{areas.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select></div>
      <div><label htmlFor="course-level">Level</label><select id="course-level" name="tier" defaultValue={tier || ""}><option value="">All levels</option>{TIERS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div></> : null}
      <button className="button" type="submit">{browsing ? "Apply filters" : "Search courses"}</button>
    </form> : null}
    {catalog ? <section aria-labelledby="results-title">
      <h2 id="results-title">{catalog.total} {catalog.total === 1 ? "course" : "courses"}{q ? ` matching “${q}”` : ""}</h2>
      <p className="meta">{[area?.title, tier ? tierLabel(tier) : "All levels", family ? `${family.title} recommendations first` : "All roles"].filter(Boolean).join(" · ")}</p>
      <p><Link href={learningHref({ family: family?.id, browse: "all" })}>Clear filters</Link> · <Link href="/learn">Choose a role or task</Link></p>
      <details className="learning-levels"><summary>Choosing a level for your learning</summary>{TIERS.map(t => <p key={t.id}><strong>{t.label}:</strong> {t.blurb}</p>)}<p>Levels describe the focus and complexity of the learning, rather than your job title or ability. Choose the approach that best supports your current question or responsibility.</p></details>
      {catalog.total ? <><p className="meta">Showing {(catalog.page - 1) * COURSE_PAGE_SIZE + 1}–{Math.min(catalog.page * COURSE_PAGE_SIZE, catalog.total)} of {catalog.total}</p><ul className="list">{catalog.courses.map(c => <li key={c.slug}><h3><Link href={`/r/${c.slug}`}>{c.title}</Link></h3><div>{c.tier ? <span className={`pill ${c.tier}`}>{tierLabel(c.tier)}</span> : null}{c.written_for && family ? <span className="pill">Written for {family.title}</span> : null}</div><p>{c.summary}</p></li>)}</ul>
      <nav className="learning-pagination" aria-label="Course result pages">{catalog.page > 1 ? <Link href={learningHref({ ...selected, page: String(catalog.page - 1) })}>Previous</Link> : <span />}<span>Page {catalog.page} of {catalog.pages}</span>{catalog.page < catalog.pages ? <Link href={learningHref({ ...selected, page: String(catalog.page + 1) })}>Next</Link> : <span />}</nav></> : <p>No courses match these filters. Try a broader term or clear the filters.</p>}
    </section> : !task ? <>{family ? <LearningPathways family={family.id} /> : <><LearningRoleFinder /><LearningPathways /></>}
      <section aria-labelledby="topics-title"><h2 id="topics-title">Browse by topic</h2><ul className="cards learning-cards">{areas.filter(a => counts.some(c => c.outcome_area_id === a.id && c.count)).map(a => <li className="card" key={a.id}><h3><Link href={learningHref({ outcome: a.id, family: family?.id })}>{a.title}</Link></h3><p>{a.description}</p><span className="meta">{counts.find(c => c.outcome_area_id === a.id)?.count} courses</span></li>)}</ul><p><Link href={learningHref({ family: family?.id, browse: "all" })}>Browse all courses</Link></p></section>
    </> : null}
  </div>;
}
