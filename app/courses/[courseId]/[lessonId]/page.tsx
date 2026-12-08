import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { PackLesson } from "@/components/courses/pack-lesson";
import { RiseLessonView } from "@/components/courses/rise-course";
import { COURSE_CREDIT_NOTICE, courseHref, courseRedirectHref, courseUnitLabel, portedCourse, riseLessons } from "@/lib/courses/catalog";
import { currentUnit } from "@/lib/unit";
import "../../courses.css";
import "../../rise.css";

type Params = { params: Promise<{ courseId: string; lessonId: string }> };
const plain = (html: string) => html.replace(/<[^>]*>/g, "");

function find(courseId: string, lessonId: string) {
  const found = portedCourse(courseId);
  if (!found) return undefined;
  if (found.kind === "rise") { const lesson = riseLessons(found.course).find(item => item.id === lessonId); return lesson ? { found, title: lesson.title } : undefined; }
  const lesson = found.course.lessons.find(item => item.id === lessonId);
  return lesson ? { found, title: plain(lesson.title) } : undefined;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { courseId, lessonId } = await params;
  const hit = find(courseId, lessonId);
  return hit ? { title: `${hit.title} · ${hit.found.course.title}` } : {};
}

/**
 * One lesson of a course from the original One DSD app (zone retirement phase 2 part B, 2026-12-07), in this
 * application's layout on both sites. Lessons of courses already published here open their resource page.
 */
export default async function LessonPage({ params }: Params) {
  const { courseId, lessonId } = await params;
  const elsewhere = courseRedirectHref(courseId, lessonId);
  if (elsewhere) redirect(elsewhere);
  const hit = find(courseId, lessonId);
  if (!hit) notFound();
  const { found } = hit;
  const fromDsd = courseUnitLabel(found.course.fromDsd, currentUnit().id);
  if (found.kind === "rise") return <div className="course-page course-page--rise">
    {fromDsd ? <p className="shell"><span className="pill">{fromDsd}</span></p> : null}
    <RiseLessonView course={found.course} lessonId={lessonId} />
  </div>;
  const course = found.course;
  const index = course.lessons.findIndex(item => item.id === lessonId);
  return <div className="shell course-page">
    <p className="crumbs"><Link href="/learn">Learn</Link> › <Link href={courseHref(course.id)}>{course.title}</Link></p>
    {fromDsd ? <p><span className="pill">{fromDsd}</span></p> : null}
    <div className="course-lesson-layout">
      <PackLesson courseId={course.id} courseTitle={course.title} lesson={course.lessons[index]} number={index + 1} count={course.lessons.length}
        previous={index > 0 ? courseHref(course.id, course.lessons[index - 1].id) : undefined}
        next={index < course.lessons.length - 1 ? courseHref(course.id, course.lessons[index + 1].id) : undefined} />
      <details className="course-more course-lesson-list"><summary>Lessons in this course</summary>
        <nav aria-label="Course lessons"><ol>{course.lessons.map(item => <li key={item.id}><Link href={courseHref(course.id, item.id)} aria-current={item.id === lessonId ? "page" : undefined}>{plain(item.title)}</Link></li>)}</ol></nav>
      </details>
    </div>
    <p className="course-credit">{COURSE_CREDIT_NOTICE}</p>
  </div>;
}
