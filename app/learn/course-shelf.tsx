"use client";
import { thumbnail } from "@/lib/learning/thumbnail";
import Link from "next/link";
import { useRef, useState } from "react";
import { tierLabel } from "../../lib/labels";
import type { LearningCourse } from "../../lib/learning/catalog";

const batch = 6;
type Preview = Pick<LearningCourse, "slug" | "title" | "summary" | "tier" | "written_for">;

export function CourseShelf({ courses, family, offset, total }: {
  courses: Preview[]; family?: string; offset: number; total: number;
}) {
  const [count, setCount] = useState(batch);
  const grid = useRef<HTMLDivElement>(null);
  const remaining = courses.length - count;
  function more() {
    const next = count;
    setCount(count + batch);
    requestAnimationFrame(() => grid.current?.querySelectorAll("a")[next]?.focus());
  }
  return <div>
    <div className="study-shelf" ref={grid}>
      {courses.map((course, i) =>
        <article className="study-option" key={course.slug} data-extra={i >= count || undefined}>
          <img className="study-photo" loading="lazy" decoding="async" width="160" height="110" alt="" src={thumbnail(course.slug, course.title)} />
          {course.tier || (family && course.written_for) ? <div className="study-level">
            {[tierLabel(course.tier), family && course.written_for ? "Written for " + family : ""].filter(Boolean).join(" · ")}
          </div> : null}
          <h3><Link href={`/r/${course.slug}`} prefetch={false}>{course.title}</Link></h3>
          {course.summary && <p>{course.summary}</p>}
          <span aria-hidden="true" className="study-open">Open course</span>
        </article>)}
    </div>
    <div className="study-progress">
      <span role="status">Showing {offset + 1}–{offset + Math.min(count, courses.length)} of {total}</span>
      {remaining > 0 && <button type="button" onClick={more}>Show {Math.min(batch, remaining)} more</button>}
    </div>
  </div>;
}
