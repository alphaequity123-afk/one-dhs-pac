import Link from "next/link";
import { ResourceDownloads } from "@/components/resource-downloads";
import { referenceHref } from "@/lib/reference-pages/links";
import { COLLABORATION_FOCUSES, COLLABORATION_LEVELS, collaborationCourses, collaborationHref, type CollaborationFilters } from "@/lib/learning/collaboration";
import "./reference-page.css";

function summary(text: string): string {
  if (text.length <= 235) return text;
  const cut = text.slice(0, 236);
  return `${cut.slice(0, cut.lastIndexOf(" ")).trimEnd()}…`;
}

const plural = (n: number) => `${n} ${n === 1 ? "course" : "courses"}`;

/** Teams and Cross-Collaboration, for one choice of focus and level (lib/learning/collaboration.ts). */
export function CollaborationPage({ filters }: { filters: CollaborationFilters }) {
  const all = collaborationCourses();
  const visible = collaborationCourses(filters);
  const selectedFocus = COLLABORATION_FOCUSES.find(focus => focus.id === filters.focus);
  const selectedLevel = COLLABORATION_LEVELS.find(level => level.id === filters.level);
  const CourseHeading = selectedFocus ? "h3" : "h4";
  return <div className="shell reference-page">
    <p className="crumbs"><Link href="/learn">Learn</Link></p>
    <header className="reference-header">
      <p className="eyebrow">Work better together</p>
      <h1>Teams and Cross-Collaboration</h1>
      <p>Good collaboration helps people contribute, understand one another, and carry shared work forward. Explore learning for your team, work across the Disability Services Division and the Aging and Disability Services Administration, and relationships with partners.</p>
      <p>Choose the situation that fits your work. Each course brings together explanation, examples, reflection, and practice you can return to when it is useful.</p>
      <details className="reference-downloads"><summary>Download or share this page</summary>
        <ResourceDownloads slug="collaboration" title="Teams and Cross-Collaboration" noun="page" download={`/api/downloads/page?path=${encodeURIComponent(collaborationHref(filters))}`} share={collaborationHref(filters)} />
      </details>
    </header>

    <nav className="reference-nav" aria-label="Choose your collaboration focus">
      <ul className="reference-cards">{COLLABORATION_FOCUSES.map(focus => {
        const count = all.filter(course => course.focus === focus.id && (!filters.level || course.level === filters.level)).length;
        return <li key={focus.id}><Link className="reference-card-link" prefetch={false} href={collaborationHref({ ...filters, focus: focus.id })} aria-current={filters.focus === focus.id ? "page" : undefined}>
          <span className="reference-part-title">{focus.title}</span>
          <span className="reference-part">{focus.description}</span>
          <span className="reference-part">Explore {plural(count)}</span>
        </Link></li>;
      })}</ul>
    </nav>

    <section aria-labelledby="choose-level-title">
      <h2 id="choose-level-title">Choose your depth</h2>
      {filters.focus ? <p><Link prefetch={false} href={collaborationHref({ level: filters.level })}>See all three paths</Link></p> : null}
      <p>Foundation builds understanding. Intermediate offers practice with situations. Advanced explores more complex shared responsibilities. These describe learning depth, not job rank. Directors, managers, supervisors, and staff can begin wherever the learning helps.</p>
      <nav className="reference-nav" aria-label="Learning level"><p>
        <Link prefetch={false} href={collaborationHref({ focus: filters.focus })} aria-current={!filters.level ? "page" : undefined}>All levels</Link>
        {COLLABORATION_LEVELS.map(level => <Link key={level.id} prefetch={false} href={collaborationHref({ ...filters, level: level.id })} aria-current={filters.level === level.id ? "page" : undefined}>{level.title}</Link>)}
      </p></nav>
    </section>

    <section id="courses" aria-labelledby="courses-title">
      <h2 id="courses-title">{selectedFocus?.title ?? "Explore the courses"}</h2>
      {selectedFocus ? <p>{selectedFocus.example}</p> : <p>Open a topic to explore its courses, or choose a path above to focus on a particular kind of work.</p>}
      <p role="status" className="meta">{plural(visible.length)}{selectedLevel ? ` · ${selectedLevel.title}` : " · All levels"}{selectedFocus ? ` · ${selectedFocus.title}` : " · All three paths"}</p>
      {!visible.length ? <div><h3>No courses are available in this selection.</h3><p>Choose another level or return to <Link prefetch={false} href={collaborationHref()}>all collaboration learning</Link>.</p></div> : null}
      {COLLABORATION_FOCUSES.filter(focus => !filters.focus || focus.id === filters.focus).map(focus => {
        const rows = visible.filter(course => course.focus === focus.id);
        if (!rows.length) return null;
        const categories = [...new Set(rows.map(course => course.category))];
        return <section key={focus.id} aria-label={`${focus.title}: course group`}>
          {!selectedFocus ? <><h3>{focus.title}</h3><p>{focus.description}</p></> : null}
          {categories.map(category => {
            const courses = rows.filter(course => course.category === category);
            return <details key={category} open={Boolean(filters.focus || filters.level)}>
              <summary><span>{category}</span><span className="reference-sep" aria-hidden="true"> · </span><span>{plural(courses.length)}</span></summary>
              <ul className="list">{courses.map(course => <li key={course.id}>
                <p className="meta">{COLLABORATION_LEVELS.find(level => level.id === course.level)!.title}</p>
                <CourseHeading><Link prefetch={false} href={referenceHref(`/courses/${course.id}`)}>{course.title}</Link></CourseHeading>
                <p>{summary(course.summary)}</p>
                <Link prefetch={false} href={referenceHref(`/courses/${course.id}`)} aria-label={`Explore ${course.title}`}>Explore course</Link>
              </li>)}</ul>
            </details>;
          })}
        </section>;
      })}
    </section>
    <details><summary>Keep exploring</summary><p><Link prefetch={false} href="/learn?browse=all#catalog">Browse all learning and resources</Link><Link prefetch={false} href="/library?theme=workforce">Find resources for team and workplace practice</Link></p></details>
    <details><summary>About participation and training credit</summary><p>Learning here is voluntary. Choose what supports your work and return when it is useful.</p><p>This program does not offer training credits. Optional learning here supports DHS responsibilities under the Equity Policy, including applicable equity-analysis requirements and assigned agency training. DHS asks staff to complete assigned training through the agency&apos;s designated process.</p></details>
  </div>;
}
