import pathways from "@/lib/learning/dsd-pathways.json";
import review from "@/lib/learning/dsd-review.json";
import { PageBand } from "@/components/page-band";
import Link from "next/link";
import { MovedNote, movedKind } from "@/components/moved-note";
import { DsdPracticeLinks } from "@/components/dsd-practice-links";
import { guides } from "@/lib/dsd-practice/guides";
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

export type Query = Record<string, string | string[] | undefined>;

export async function DsdLearn({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const value = (key: string) => typeof params[key] === "string" ? params[key] as string : "";
  const family = JOB_FAMILIES.find(f => f.id === value("family"));
  const task = LEARNING_PATHS.find(p => p.id === value("task"));
  if (!databaseConfigured()) return <div className="shell">
    <h1>{task?.title ?? family?.title ?? "Learn"}</h1>
    {task ? <><p>{task.summary}</p><ol>{task.steps.map(step => <li key={step.slug}>{step.purpose}</li>)}</ol>
      <Link href={task.practice.href}>{task.practice.title}</Link></> :
      value("view") === "role" && !family ? <LearningRoleFinder /> : <LearningPathways family={family?.id} />}
    <Unavailable what="The course catalog" />
    <Link href="/learn/leadership">Open the leadership development program</Link>
  </div>;
  const tier = TIERS.find(t => t.id === value("tier"))?.id;
  const [areas, counts] = await Promise.all([outcomeAreas(), learningCounts()]);
  const area = areas.find(a => a.id === value("outcome"));
  const q = value("q").trim().slice(0, 200);
  const browsing = Boolean(q || tier || area || value("browse") === "all");
  const landing = !family && !task && !browsing;
  const view = value("view") === "role" ? "role" : value("view") === "topic" ? "topic" : "task";
  const invalid = Boolean(value("family") && !family || value("task") && !task || value("tier") && !tier || value("outcome") && !area);
  const selected = { family: family?.id, q, tier, outcome: area?.id, browse: "all" };
  const grouped = new Map<string, typeof pathways>();
  for(const item of [...pathways].reverse()){
    if(q && !(item.group+" "+item.title).toLowerCase().includes(q.toLowerCase())) continue;
    if(!grouped.has(item.group)) grouped.set(item.group,[]);
    grouped.get(item.group)!.unshift(item);
  }
  const readings = review.filter(x=>x.action==="Read only" && (!q || (x.title+" "+x.topic).toLowerCase().includes(q.toLowerCase())));
  const catalog = browsing ? await learningCatalog({ q, tier, outcome: area?.id, family: family?.id, page: /^\d{1,6}$/.test(value("page")) ? Number(value("page")) : 1 }) : null;
  const steps = task ? await pathwayCourses(task.steps.map(s => s.slug)) : [];
  const heading = task?.title || (browsing ? area?.title || "Browse courses" : family?.title || "Learning that supports choice and belonging");
  return <div className={`shell learning-page${landing ? " learn-landing" : ""}`}>
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link>{family ? <> › <Link href={learningHref({ family: family.id })}>{family.title}</Link></> : null}{task ? ` › ${task.title}` : browsing ? " › Courses" : ""}</nav>
    {!family && !task && !browsing ? <PageBand title={heading} lead="Start with a question that matters to you, at your own pace." image="/images/water/01.webp"><p className="reading">A conversation about employment, a service change or a colleague’s request for support can raise questions worth exploring. These pathways connect disability rights, culture and access with situations DSD staff and leaders encounter. Begin with a question that matters to you, and take the learning at your own pace.</p></PageBand> : <h1>{heading}</h1>}
    {!family && !task && !browsing ? <p><Link href="/understanding-into-action">Understanding into Action: seven principles for everyday work</Link></p> : null}
    {!family && !task && !browsing ? <p><Link href="/one-dsd/workplace">Explore One DSD Workplace</Link><Link href="/learn/tools">Find tools for your work</Link><Link href="/learn/racism-and-antiracism">Racism and anti-racism in practice</Link></p> : null}
    {!family && !task && !browsing ? <p><Link href="/learn/leadership/development/community-connection">Community Connection</Link><Link href="/learn/leadership/development/communication">Explore intercultural communication and community values</Link></p> : null}
    {/* These lines are rows of pill links: no separators or loose text between them, which showed as stray dots and a dangling sentence. */}
    <p><Link href="/culture-navigator">Culture Navigator and Simulator: prepare for a situation and practice an approach</Link></p>
    {!landing ? <DsdPracticeLinks query={q || undefined} context={task?.title} compact={!task} /> : null}
    {value("browse") === "all" && !q && !family && !area && !tier ? <p><Link href="/learn/leadership/courses">Explore the leadership courses</Link> to practice workplace and service decisions by job family.</p> : null}
    {invalid ? <p role="status">That selection is no longer available. Choose a role, task or topic below.</p> : null}
    <MovedNote kind={movedKind(params.moved)} searched={Boolean(q)} />
    {family && !task && !browsing ? <><p className="reading">Explore learning for {family.title.toLowerCase()}.</p><p className="meta">{family.typical_roles}</p><p>Choose a task or responsibility to find a suggested learning pathway. Each pathway connects relevant courses with an opportunity to apply the ideas. You can also browse all courses or explore another role.</p><p><Link href="/learn?view=role#roles">Explore another role</Link><Link href={`/work?family=${family.id}`}>Tools and resources for this work</Link></p></> : null}
    {family && !task && !browsing ? <p><Link href="/learn/leadership">Explore leadership development for any role</Link></p> : null}
    {task ? <section className="learning-path" aria-label="Suggested learning sequence">
      <p className="reading">{task.summary}</p><p className="meta">You can follow the sequence or begin where you need support. The readings offer context; the practice gives you room to consider a response before taking it into a conversation or decision.</p>
      <ol className="learning-steps">{task.steps.map((step, index) => {
        const course = steps.find(c => c.slug === step.slug);
        return <li key={step.slug}><span className="meta">Step {index + 1}</span><h2>{course ? <Link href={`/r/${course.slug}?path=${task.id}${family ? `&family=${family.id}` : ""}`}>{course.title}</Link> : "Course currently unavailable"}</h2><p>{step.purpose}</p>{course?.tier ? <span className={`pill ${course.tier}`}>{tierLabel(course.tier)}</span> : null}</li>;
      })}<li><span className="meta">Apply the learning</span><h2><a href={practiceHref(task, family?.id)}>{task.practice.title}</a></h2><p>{task.practice.purpose}</p></li></ol>
      <p><Link href={pathwayAskHref(task, family?.id)}>Ask about this pathway</Link></p>
      <p><Link href={family ? learningHref({ family: family.id }) + "#tasks" : "/learn?view=task#tasks"}>Choose another task</Link> · <Link href={learningHref({ family: family?.id, browse: "all" })}>Browse courses</Link></p>
    </section> : null}
    {!task ? <form action="/learn" method="get" className="learning-search" role="search" aria-label="Search courses">
      {family ? <input type="hidden" name="family" value={family.id} /> : null}<input type="hidden" name="browse" value="all" />
      <div><label htmlFor="course-search">Search courses</label><input id="course-search" name="q" type="search" defaultValue={q} placeholder="Try interpreters, data or hiring" maxLength={200} /></div>
      {browsing ? <><div><label htmlFor="course-topic">Topic</label><select id="course-topic" name="outcome" defaultValue={area?.id || ""}><option value="">All topics</option>{areas.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select></div>
      <div><label htmlFor="course-level">Level</label><select id="course-level" name="tier" defaultValue={tier || ""}><option value="">All levels</option>{TIERS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div></> : null}
      <button className="button" type="submit">{browsing ? "Apply filters" : "Search courses"}</button>
    </form> : null}
    {landing ? <nav className="learn-explore" aria-label="Explore learning">
      <Link href="/learn?view=task" aria-current={value("view") === "task" ? "page" : undefined}><strong>By task</strong><span>Start with a responsibility or decision.</span></Link>
      <Link href="/learn?view=role" aria-current={value("view") === "role" ? "page" : undefined}><strong>By role</strong><span>Explore the responsibilities you hold.</span></Link>
      <Link href="/learn?view=topic" aria-current={value("view") === "topic" ? "page" : undefined}><strong>By topic</strong><span>Explore a subject that interests you.</span></Link>
    </nav> : null}
    {landing ? <nav className="learn-practice-row" aria-labelledby="learn-practice-title"><h2 id="learn-practice-title">Disability services in practice</h2>
      <ul>{guides.slice(0, 3).map(g => <li key={g.id}><Link href={`/practice/disability/${g.id}`}>{g.title}</Link></li>)}<li><Link href="/practice/disability">All practice guides</Link></li></ul>
    </nav> : null}
    {q && !area && !tier ? <LeadershipSearchResults query={q} /> : null}
    {catalog ? <section aria-labelledby="results-title">
      <h2 id="results-title">{catalog.total} {catalog.total === 1 ? "course" : "courses"}{q ? ` matching “${q}”` : ""}</h2>
      <p className="meta">{[area?.title, tier ? tierLabel(tier) : "All levels", family ? `${family.title} recommendations first` : "All roles"].filter(Boolean).join(" · ")}</p>
      <p><Link href={learningHref({ family: family?.id, browse: "all" })}>Clear filters</Link> · <Link href="/learn">Choose a role or task</Link></p>
      <details className="learning-levels"><summary>Choosing a level for your learning</summary><p>Foundational courses introduce key concepts and context. Intermediate courses focus on applying those ideas in practice. Advanced courses examine complex decisions and organizational responsibilities. Choose the level that fits what you want to learn; it does not depend on your job title.</p></details>
      {!area && !tier && grouped.size>0 ? <details className="transcript" open={!!q}><summary>Learning pathways and role examples</summary>
        {Array.from(grouped,([group,items])=><details key={group}><summary>{group}</summary>{group==="Leadership styles and equity" ? <p><Link href="/learn/leadership?full=1#style-courses">Compare leadership styles</Link> when deciding who has a say in a change to disability supports. Check whose requests were acted on across disability, race and gender.</p> : null}<ul>{items.map(item=><li key={item.slug}><Link prefetch={false} href={item.href}>{item.title}</Link></li>)}</ul></details>)}
      </details> : null}
      {!family && !area && !tier && readings.length>0 ? <details className="transcript"><summary>Supporting readings ({readings.length})</summary><ul>{readings.map(x=><li key={x.slug}><Link href={"/r/"+x.slug}>{x.title}</Link></li>)}</ul></details> : null}
      {catalog.total ? <><p className="meta">Showing {(catalog.page - 1) * COURSE_PAGE_SIZE + 1}–{Math.min(catalog.page * COURSE_PAGE_SIZE, catalog.total)} of {catalog.total}</p><ul className="list">{catalog.courses.map(c => <li key={c.slug}><h3><Link href={`/r/${c.slug}`}>{c.title}</Link></h3><div>{c.tier ? <span className={`pill ${c.tier}`}>{tierLabel(c.tier)}</span> : null}{c.written_for && family ? <span className="pill">Written for {family.title}</span> : null}</div><p>{c.summary}</p></li>)}</ul>
      <nav className="learning-pagination" aria-label="Course result pages">{catalog.page > 1 ? <Link href={learningHref({ ...selected, page: String(catalog.page - 1) })}>Previous</Link> : <span />}<span>Page {catalog.page} of {catalog.pages}</span>{catalog.page < catalog.pages ? <Link href={learningHref({ ...selected, page: String(catalog.page + 1) })}>Next</Link> : <span />}</nav></> : <p>No courses match these filters. Try a broader term or clear the filters.</p>}
    </section> : !task ? <>{family ? <LearningPathways family={family.id} /> : <>{view === "role" ? <LearningRoleFinder /> : value("view") === "task" ? <LearningPathways /> : null}</>}
      {family || view === "topic" ? <section className="learn-topics" aria-labelledby="topics-title"><h2 id="topics-title">Browse courses by topic</h2><p>Explore the full collection by subject or level. You can follow a pathway or choose an individual course that addresses your current needs.</p><ul className="cards learning-cards">{areas.filter(a => counts.some(c => c.outcome_area_id === a.id && c.count)).map(a => <li className="card" key={a.id}><h3><Link href={learningHref({ outcome: a.id, family: family?.id })}>{a.title}</Link></h3><p>{a.description}</p><span className="meta">{counts.find(c => c.outcome_area_id === a.id)?.count} courses</span></li>)}</ul><p><Link href={learningHref({ family: family?.id, browse: "all" })}>Browse all courses</Link></p></section> : null}
    </> : null}
    {landing ? <>
      {/* Owner decision 2026-11-22: Learn is the one home for courses; the old course hubs open this section. */}
      <section className="learn-find" id="find-courses" aria-labelledby="find-courses-title">
        <h2 id="find-courses-title">Find courses</h2>
        <h3>Collections</h3>
        <ul className="learn-find-list"><li><Link href="/learn/collections/start-here">Start here: equity at DSD</Link></li><li><Link href="/learn/collections/race-bias-respect">Race, bias and everyday respect</Link></li><li><Link href="/learn/collections/disability-access">Disability and access</Link></li><li><Link href="/learn/collections/services-choice-system">Services, choice and the DSD system</Link></li><li><Link href="/learn/collections/culture-language">Culture, language and communication</Link></li><li><Link href="/learn/collections/minnesota-communities">Minnesota Communities</Link></li><li><Link href="/learn/collections/working-together">Working together, career and well-being</Link></li><li><Link href="/learn/collections/policy-data-decisions">Policy, data and public decisions</Link></li></ul>
        <h3>Learning paths</h3>
        <ul className="learn-find-list"><li><Link href="/learn/paths/access-and-communication">Make access work in practice</Link></li><li><Link href="/learn/paths/perspectives-and-culture">Understand a different perspective</Link></li><li><Link href="/learn/paths/workplace-culture">Make participation meaningful</Link></li><li><Link href="/learn/paths/decisions-and-systems">Change a decision or process</Link></li><li><Link href="/learn/paths/learning-and-leadership">Help learning become everyday practice</Link></li></ul>
        <h3>Course series</h3>
        <ul className="learn-find-list"><li><Link href="/learn/self-directed">Practice for the Moments That Matter</Link></li><li><Link href="/learn/equity-toolkit/course">DHS Equity Analysis Toolkit</Link></li><li><Link href="/learn/cultural-humility">Cultural Humility</Link></li><li><Link href="/learn/clas/course">National CLAS Standards course</Link></li><li><Link href="/learn/ethnocultural-empathy">Ethnocultural Empathy course</Link></li><li><Link href="/minnesota-communities/american">American culture</Link> and <Link href="/minnesota-communities/minnesota">Minnesotan culture</Link></li><li><Link href="/learn/emotions-and-values">Emotions, Values, and Everyday Practice</Link></li><li><Link href="/learn/clas">National Culturally and Linguistically Appropriate Services Standards</Link></li><li><Link href="/learn/cultural-intelligence">Cultural Intelligence collection</Link></li></ul>
        <p className="learn-browse-all"><Link href="/learn?browse=all">Browse all courses</Link></p>
      </section>
    </> : null}
  </div>;
}
