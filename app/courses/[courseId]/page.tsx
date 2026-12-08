import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { CourseAudio, CourseImage } from "@/components/courses/course-media";
import { CourseResume } from "@/components/courses/course-resume";
import { RiseCourseOverview } from "@/components/courses/rise-course";
import { COURSE_CREDIT_NOTICE, courseHref, courseRedirectHref, courseUnitLabel, portedCourse } from "@/lib/courses/catalog";
import { sentenceGroups } from "@/lib/equity-toolkit/paragraphs";
import { currentUnit } from "@/lib/unit";
import "../courses.css";
import "../rise.css";

type Params = { params: Promise<{ courseId: string }> };

const label = (fromDsd?: boolean) => courseUnitLabel(fromDsd, currentUnit().id);
const plain = (html: string) => html.replace(/<[^>]*>/g, "");

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const found = portedCourse((await params).courseId);
  return found ? { title: found.course.title, description: found.course.summary } : {};
}

/**
 * A course from the original One DSD app (zone retirement phase 2 part B, 2026-12-07), in this application's layout on
 * both sites. Courses already published here in full open their resource page; the rest are rendered from
 * data/courses (lib/courses/catalog.ts). Not moved: owner editing, downloads and sharing of the course, related
 * readings and the course read-aloud.
 */
export default async function CoursePage({ params }: Params) {
  const { courseId } = await params;
  const elsewhere = courseRedirectHref(courseId);
  if (elsewhere) redirect(elsewhere);
  const found = portedCourse(courseId);
  if (!found) notFound();
  if (found.kind === "rise") return <div className="course-page course-page--rise"><RiseCourseOverview course={found.course} label={label(found.course.fromDsd)} /></div>;
  const course = found.course;
  const fromDsd = label(course.fromDsd);
  const podcast = !!course.intro?.podcast;
  return <div className="shell course-page">
    <p className="crumbs"><Link href="/learn">Learn</Link> › {course.title}</p>
    <header className="course-hero">
      <div>
        <p className="eyebrow">{course.seriesLabel}</p>
        {fromDsd ? <p><span className="pill">{fromDsd}</span></p> : null}
        <h1>{course.title}</h1>
        <p className="lede-text">{course.summary}</p>
        <p className="course-duration">{course.duration ? `${course.duration} · ` : ""}{course.lessons.length} lessons · Voluntary learning</p>
        <CourseResume courseId={course.id} lessons={course.lessons.map(({ id, title }) => ({ id, title: plain(title) }))} />
        {course.introduction ? <p><Link href={course.introduction.href}>{course.introduction.label}</Link></p> : null}
      </div>
      <div className="course-cover"><CourseImage src={course.cover.src} alt={course.cover.alt} loading="eager" /></div>
    </header>
    {course.intro ? <section className="course-intro" aria-labelledby="course-intro-title">
      <h2 id="course-intro-title">{podcast ? "Listen to the podcast" : "Listen to the introduction"}</h2>
      {course.intro.audio ? <CourseAudio src={course.intro.audio} title={course.title} /> : null}
      {course.intro.transcript ? <details><summary>{podcast ? "Read the conversation" : "Read the introduction"}</summary>{course.intro.transcript.split(/\r?\n\r?\n/).flatMap(text => sentenceGroups(text)).map((text, i) => <p key={i}>{text}</p>)}</details> : null}
    </section> : null}
    {course.learning ? <section className="course-outcomes" aria-labelledby="course-outcomes-title">
      <h2 id="course-outcomes-title">Put this learning to use</h2>
      <p>{course.learning.appliedNextStep}</p>
      <div className="course-columns">
        <div><h3>What you&apos;ll be able to do</h3><ul>{course.learning.objectives.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
        <div><h3>What you&apos;ll practice and prepare</h3><ul>{course.learning.evidence.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
      </div>
    </section> : null}
    {course.scope ? <p className="notice">{course.scope}</p> : null}
    <section aria-labelledby="course-outline-title">
      <h2 id="course-outline-title">Course outline</h2>
      <ol className="course-outline">{course.lessons.map(lesson => <li key={lesson.id}>
        <h3><Link href={courseHref(course.id, lesson.id)}>{plain(lesson.title)}</Link></h3>
        <p>{plain(lesson.summary)}</p>
        {lesson.minutes > 0 ? <p className="course-duration">{lesson.minutes} minutes</p> : null}
      </li>)}</ol>
    </section>
    <details className="course-more"><summary>{course.jobAid.title}</summary>
      <p>{course.jobAid.subtitle}</p>
      {course.jobAid.quote ? <blockquote>{course.jobAid.quote}</blockquote> : null}
      {course.jobAid.use ? <><p>{course.jobAid.use.purpose}</p><ul>{course.jobAid.use.remember.map((item, i) => <li key={i}>{item}</li>)}</ul><p>{course.jobAid.use.doNext}</p></> : null}
      {course.jobAid.sections.map((section, i) => <div key={i}><h3>{section.heading}</h3><ul>{section.items.map((item, n) => <li key={n}>{item}</li>)}</ul></div>)}
    </details>
    {course.sources.length ? <details className="course-more"><summary>Sources and further reading</summary>
      <ul>{course.sources.map((source, i) => <li key={i}>{source.href ? <a href={source.href} rel="noreferrer">{source.title}</a> : <span>{source.title}</span>}<p>{source.note}</p></li>)}</ul>
    </details> : null}
    <p className="course-credit">{COURSE_CREDIT_NOTICE}</p>
  </div>;
}
