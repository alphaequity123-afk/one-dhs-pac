import { FeaturedLearning, PracticeChoices, CourseResults } from "@/components/focused-learning";
import { matchingPractices } from "@/lib/learning/focus";
import { CatalogChoices } from "@/components/catalog-choices";
import { catalogChoices } from "@/lib/learning/course-organization";
import { PageBand } from "@/components/page-band";
import Link from "next/link";
import { MovedNote, movedKind } from "@/components/moved-note";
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

export type Query = Record<string, string | string[] | undefined>;

export async function DhsLearn({ searchParams }: { searchParams: Promise<Query> }) {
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
  const landing = !family && !task && !browsing;
  const invalid = Boolean(value("family") && !family || value("task") && !task || value("tier") && !tier || value("outcome") && !area);
  const selected = { family: family?.id, q, tier, outcome: area?.id, browse: "all" };
  const catalog = browsing ? await learningCatalog({ q, tier, outcome: area?.id, family: family?.id, page: /^\d{1,6}$/.test(value("page")) ? Number(value("page")) : 1 }) : null;
  const choices = catalog && !area && !tier ? catalogChoices(q, "dhs") : null;
  const extra = choices && matchingPractices(q).length > 0;
  const steps = task ? await pathwayCourses(task.steps.map(s => s.slug)) : [];
  const heading = task?.title || (browsing ? area?.title || "Browse courses" : family?.title || "Learning for the work you do");
  return <div className="shell learning-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link>{family ? <> › <Link href={learningHref({ family: family.id })}>{family.title}</Link></> : null}{task ? ` › ${task.title}` : browsing ? " › Courses" : ""}</nav>
    {browsing && !q ? <p className="learning-disability-link"><a href="/disability-courses/index.html">Disability in practice · 32 courses</a></p> : null}
    {landing ? <PageBand title={heading} lead="Choose a course or search for a situation you’re working through." image="/images/water/01.webp" /> : <h1>{heading}</h1>}
    {landing ? <FeaturedLearning dsd={false} /> : null}
    {landing ? <p className="reading"><a href="/disability-courses/index.html">Disability in practice · 32 courses</a> — Try a decision about hiring, communication, access or service delivery and check the outcome.</p> : null}
    {!landing && !browsing ? <p><Link href="/culture-navigator">Practice a situation with Culture Navigator</Link></p> : null}
    {invalid ? <p role="status">That selection is no longer available. Choose a role, task or topic below.</p> : null}
    <MovedNote kind={movedKind(params.moved)} searched={Boolean(q)} />
    {!family && !task && !browsing ? <>
      <nav className="learning-doors" aria-label="Ways to find learning"><a href="#roles">By role</a><a href="#tasks">By task</a><a href="#topics-title">By topic</a><Link href="/learn?browse=all">Browse all courses</Link></nav></> : null}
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
      <h2 id="results-title">{catalog.groups ? `${catalog.total - catalog.groups} courses and ${catalog.groups} collections` : !catalog.total && (choices?.hasResults || extra) ? "Learning resources" : <>{catalog.total} {catalog.total === 1 ? "course" : "courses"}</>}{q ? ` matching “${q}”` : ""}</h2>
      <p className="meta">{[area?.title, tier ? tierLabel(tier) : "All levels", family ? `${family.title} recommendations first` : "All roles"].filter(Boolean).join(" · ")}</p>
      <p><Link href={learningHref({ family: family?.id, browse: "all" })}>Clear filters</Link> · <Link href="/learn">Choose a role or task</Link></p>
      <details className="learning-levels"><summary>Choosing a level for your learning</summary><p>Foundational courses introduce key concepts and context. Intermediate courses focus on applying those ideas in practice. Advanced courses examine complex decisions and organizational responsibilities. Choose the level that fits what you want to learn; it does not depend on your job title.</p></details>
      {extra && <PracticeChoices query={q} />}
      {!catalog.total && choices?.hasResults && !extra && <p>No courses match these filters. You may find a related resource below.</p>}
      {choices && <CatalogChoices choices={choices} searching={Boolean(q)} />}
      {catalog.total ? <><p className="meta">Showing {(catalog.page - 1) * COURSE_PAGE_SIZE + 1}–{Math.min(catalog.page * COURSE_PAGE_SIZE, catalog.total)} of {catalog.total}</p><CourseResults courses={catalog.courses} family={family?.title} searching={Boolean(q)} />
      <nav className="learning-pagination" aria-label="Course result pages">{catalog.page > 1 ? <Link href={learningHref({ ...selected, page: String(catalog.page - 1) })}>Previous</Link> : <span />}<span>Page {catalog.page} of {catalog.pages}</span>{catalog.page < catalog.pages ? <Link href={learningHref({ ...selected, page: String(catalog.page + 1) })}>Next</Link> : <span />}</nav></> : choices?.hasResults || extra ? null : <p>No courses match these filters. Try a broader term or clear the filters.</p>}
    </section> : !task ? <>{family ? <LearningPathways family={family.id} /> : <><details className="focus-choices"><summary>Find learning by role</summary><LearningRoleFinder /></details><details className="focus-choices"><summary>Explore by task</summary><LearningPathways /></details></>}
      <details className="focus-choices" open={!!family}><summary>Browse by topic</summary><section aria-labelledby="topics-title"><h2 id="topics-title">Browse courses by topic</h2><p>Explore the full collection by subject or level. You can follow a pathway or choose an individual course that addresses your current needs.</p><ul className="cards learning-cards">{areas.filter(a => counts.some(c => c.outcome_area_id === a.id && c.count)).map(a => <li className="card" key={a.id}><h3><Link href={learningHref({ outcome: a.id, family: family?.id })}>{a.title}</Link></h3><p>{a.description}</p><span className="meta">{counts.find(c => c.outcome_area_id === a.id)?.count} courses</span></li>)}</ul><p><Link href={learningHref({ family: family?.id, browse: "all" })}>Browse all courses</Link></p></section></details>
    </> : null}
    {landing && <>
      <PracticeChoices />
      <details className="focus-choices">
        <summary>Tools and further learning</summary>
        <p><Link href="/culture-navigator">Practice a situation with Culture Navigator</Link></p>
        <p><Link href="/learn/leadership/courses">Leadership courses by job family</Link></p>
      <p><Link href="/understanding-into-action">Understanding into Action: seven principles for everyday work</Link></p>
      <p><Link href="/learn/tools">Find tools for your work</Link></p>
      <p>Narrated courses: <Link href="/learn/cultural-humility">Cultural Humility</Link>, <Link href="/learn/clas/course">National CLAS Standards</Link> and <Link href="/learn/ethnocultural-empathy">Ethnocultural Empathy</Link></p>
        <p><Link href="/learn/leadership/development/community-connection">Community Connection</Link> · <Link href="/learn/leadership/development/communication">Intercultural communication and community values</Link> · <Link href="/learn/racism-and-antiracism">Racism and anti-racism in practice</Link></p>
      </details>
    </>}
  </div>;
}
