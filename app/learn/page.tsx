import { HubConsultativeStrip } from "@/components/hub-consultative-strip";
import { PageBand } from "@/components/page-band";
import Link from "next/link";
import { databaseConfigured } from "@/lib/db";
import { outcomeAreas } from "@/lib/kb/resources";
import { TIERS, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";
import { LearningRoleFinder } from "@/components/learning-role-finder";
import { LeadershipSearchResults } from "@/components/leadership-search-results";
import { LearningPathways } from "@/components/learning-pathways";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { LEARNING_PATHS, learningHref, practiceHref, pathwayAskHref } from "@/lib/learning/paths";
import { learningCatalog, learningCounts, pathwayCourses, COURSE_PAGE_SIZE } from "@/lib/learning/catalog";
import { currentUnit } from "@/lib/unit";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const task = LEARNING_PATHS.find(p => p.id === params.task);
  const family = JOB_FAMILIES.find(f => f.id === params.family);
  return { title: task ? `${task.title} — Learn` : family ? `${family.title} — Learn` : "Learn" };
}
export const dynamic = "force-dynamic";
type Query = Record<string, string | string[] | undefined>;

export default async function LearnPage({ searchParams }: { searchParams: Promise<Query> }) {
  if (!databaseConfigured()) return <><Unavailable what="The course catalog" /><div className="shell"><Link href="/learn/leadership">Open the leadership development program</Link></div></>;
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
  const heading = task?.title || (browsing ? area?.title || "Browse courses" : family?.title || "Learning for the work you do");
  return <div className="shell learning-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link>{family ? <> › <Link href={learningHref({ family: family.id })}>{family.title}</Link></> : null}{task ? ` › ${task.title}` : browsing ? " › Courses" : ""}</nav>
    {!family && !task && !browsing ? <PageBand title={heading} lead="Start with a question that matters to you, at your own pace." image="/images/water/01.webp"><p className="reading">Find courses and guided learning pathways relevant to your responsibilities, the decisions you make, and the people your work affects. Explore by role, focus on a specific task, or browse a topic you want to understand more deeply.</p></PageBand> : <h1>{heading}</h1>}
    {!family && !task && !browsing ? <p><Link href="/learn/tools">Find tools for your work</Link></p> : null}
    {value("browse") === "all" && !q && !family && !area && !tier ? <p><Link href="/learn/leadership/courses">Explore the leadership courses</Link> to practice workplace and service decisions by job family.</p> : null}
    {invalid ? <p role="status">That selection is no longer available. Choose a role, task or topic below.</p> : null}
    {!family && !task && !browsing ? <>
      <nav className="learning-doors" aria-label="Ways to find learning"><a className="button" href="#roles">Find my role</a><a className="button secondary" href="#tasks">Explore learning pathways</a><Link href="/learn?browse=all">Browse all courses</Link><Link href="/learn/leadership/development/community-connection">Community Connection</Link><Link href="/learn/leadership/development/communication">Intercultural communication and community values</Link><Link href="/learn/leadership">{`${currentUnit().short} Leadership`}</Link></nav></> : null}
    {family && !task && !browsing ? <><p className="reading">Explore learning for {family.title.toLowerCase()}.</p><p className="meta">{family.typical_roles}</p><p>Choose a task or responsibility to find a suggested learning pathway. Each pathway connects relevant courses with an opportunity to apply the ideas. You can also browse all courses or explore another role.</p><p><Link href="/learn#roles">Explore another role</Link> · <Link href={`/work?family=${family.id}`}>Tools and resources for this work</Link></p></> : null}
    {family && !task && !browsing ? <p><Link href="/learn/leadership">Explore leadership development for any role</Link></p> : null}
    {task ? <section className="learning-path" aria-label="Suggested learning sequence">
      <p className="reading">{task.summary}</p><p className="meta">Follow the suggested sequence or begin with the step that fits your experience and current needs. Each course contributes to the task, with a guided practice to help you apply the learning.</p>
      <ol className="learning-steps">{task.steps.map((step, index) => {
        const course = steps.find(c => c.slug === step.slug);
        return <li key={step.slug}><span className="meta">Step {index + 1}</span><h2>{course ? <Link href={`/r/${course.slug}?path=${task.id}${family ? `&family=${family.id}` : ""}`}>{course.title}</Link> : "Course currently unavailable"}</h2><p>{step.purpose}</p>{course?.tier ? <span className={`pill ${course.tier}`}>{tierLabel(course.tier)}</span> : null}</li>;
      })}<li><span className="meta">Apply the learning</span><h2><a href={practiceHref(task, family?.id)}>{task.practice.title}</a></h2><p>{task.practice.purpose}</p></li></ol>
      <p><Link href={pathwayAskHref(task, family?.id)}>Ask about this pathway</Link></p>
      <p><Link href={learningHref({ family: family?.id }) + "#tasks"}>Choose another task</Link> · <Link href={learningHref({ family: family?.id, browse: "all" })}>Browse courses</Link></p>
    </section> : null}
    {!task ? <form action="/learn" method="get" className="learning-search" role="search" aria-label="Search courses">
      {family ? <input type="hidden" name="family" value={family.id} /> : null}<input type="hidden" name="browse" value="all" />
      <div><label htmlFor="course-search">Search courses</label><input id="course-search" name="q" type="search" defaultValue={q} placeholder="Try interpreters, data or hiring" maxLength={200} /></div>
      {browsing ? <><div><label htmlFor="course-topic">Topic</label><select id="course-topic" name="outcome" defaultValue={area?.id || ""}><option value="">All topics</option>{areas.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select></div>
      <div><label htmlFor="course-level">Level</label><select id="course-level" name="tier" defaultValue={tier || ""}><option value="">All levels</option>{TIERS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div></> : null}
      <button className="button" type="submit">{browsing ? "Apply filters" : "Search courses"}</button>
    </form> : null}
    {q && !area && !tier ? <LeadershipSearchResults query={q} /> : null}
    {catalog ? <section aria-labelledby="results-title">
      <h2 id="results-title">{catalog.total} {catalog.total === 1 ? "course" : "courses"}{q ? ` matching “${q}”` : ""}</h2>
      <p className="meta">{[area?.title, tier ? tierLabel(tier) : "All levels", family ? `${family.title} recommendations first` : "All roles"].filter(Boolean).join(" · ")}</p>
      <p><Link href={learningHref({ family: family?.id, browse: "all" })}>Clear filters</Link> · <Link href="/learn">Choose a role or task</Link></p>
      <details className="learning-levels"><summary>Choosing a level for your learning</summary><p>Foundational courses introduce key concepts and context. Intermediate courses focus on applying those ideas in practice. Advanced courses examine complex decisions and organizational responsibilities. Choose the level that fits what you want to learn; it does not depend on your job title.</p></details>
      {catalog.total ? <><p className="meta">Showing {(catalog.page - 1) * COURSE_PAGE_SIZE + 1}–{Math.min(catalog.page * COURSE_PAGE_SIZE, catalog.total)} of {catalog.total}</p><ul className="list">{catalog.courses.map(c => <li key={c.slug}><h3><Link href={`/r/${c.slug}`}>{c.title}</Link></h3><div>{c.tier ? <span className={`pill ${c.tier}`}>{tierLabel(c.tier)}</span> : null}{c.written_for && family ? <span className="pill">Written for {family.title}</span> : null}</div><p>{c.summary}</p></li>)}</ul>
      <nav className="learning-pagination" aria-label="Course result pages">{catalog.page > 1 ? <Link href={learningHref({ ...selected, page: String(catalog.page - 1) })}>Previous</Link> : <span />}<span>Page {catalog.page} of {catalog.pages}</span>{catalog.page < catalog.pages ? <Link href={learningHref({ ...selected, page: String(catalog.page + 1) })}>Next</Link> : <span />}</nav></> : <p>No courses match these filters. Try a broader term or clear the filters.</p>}
    </section> : !task ? <>{family ? <LearningPathways family={family.id} /> : <><LearningRoleFinder /><LearningPathways /></>}
      <section aria-labelledby="topics-title"><h2 id="topics-title">Browse courses by topic</h2><p>Explore the full collection by subject or level. You can follow a pathway or choose an individual course that addresses your current needs.</p><ul className="cards learning-cards">{areas.filter(a => counts.some(c => c.outcome_area_id === a.id && c.count)).map(a => <li className="card" key={a.id}><h3><Link href={learningHref({ outcome: a.id, family: family?.id })}>{a.title}</Link></h3><p>{a.description}</p><span className="meta">{counts.find(c => c.outcome_area_id === a.id)?.count} courses</span></li>)}</ul><p><Link href={learningHref({ family: family?.id, browse: "all" })}>Browse all courses</Link></p></section>
    </> : null}
      <HubConsultativeStrip
      eyebrow="Practice what you read"
      title="Pair self-directed courses with guided practice tracks"
      guidance="Courses build strong foundations, and real culture change happens when you test those ideas inside everyday human services moments. Use the guided tracks and 12 Minnesota scenarios to bridge reading into Tuesday-morning habits."
      actions={[
        { label: "Four-Level Practice Tracks", href: "/practice-tracks", note: "Move voluntarily from noticing assumptions to steadier conversations, fairer routines, and culture stewardship." },
        { label: "12 Intercultural Practice Scenarios", href: "/practice-tracks#scenarios", note: "Test four plausible interpretations of realistic Minnesota situations with zero scores or tracking." },
        { label: "Intercultural Encounter Prep Sheet", href: "/work-packets?packet=intercultural-encounter", note: "Spend five minutes checking assumptions, power dynamics, and clarifying questions before a key meeting." },
      ]}
      guardrailNote="Cultural Humility Floor: Society-level patterns are hypotheses to check with curiosity, never labels for individuals."
    />
</div>;
}
