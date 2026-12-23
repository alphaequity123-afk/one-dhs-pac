import Link from "next/link";
import { SLIDE_COURSES, slideCoursePath } from "@/lib/slides/catalog";

export const metadata = { title: "Slide courses" };

/** Every slide course, on both applications. The list comes from the course files (scripts/slides/list.mjs). */
export default function SlideCoursesPage() {
  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Learn</Link> › Slide courses</p>
    <h1>Slide courses</h1>
    <p className="reading">Go through each course slide by slide, at your own pace. The words of every slide are also there to read, and your place is kept in this browser.</p>
    <ul className="list">{SLIDE_COURSES.map(course => <li key={course.slug}>
      <h2><a href={slideCoursePath(course.slug)}>{course.title}</a></h2>
      <p>{course.summary}</p>
      <p className="meta">{course.lessons} parts · {course.slides} slides{course.minutes ? ` · about ${course.minutes} minutes` : ""}</p>
    </li>)}</ul>
    <p><Link href="/learn/self-directed">Practice for the Moments That Matter</Link>: 72 more slide courses.</p>
  </div>;
}
