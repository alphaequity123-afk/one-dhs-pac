import Link from "next/link";
import data from "@/data/support/course-choice.json";
import styles from "./next-steps.module.css";

/** On a course that has a near neighbor, one line on which of the two to choose (data/support/course-choice.json). */
export function CourseChoice({ slug }: { slug: string }) {
  const pairs = data.pairs.filter(pair => pair.some(course => course.slug === slug));
  if (!pairs.length) return null;
  const courses = [...new Map(pairs.flat().map(course => [course.slug, course])).values()];
  return <section className={styles.step} aria-labelledby="course-choice-title">
    <h2 id="course-choice-title">Choosing between similar courses</h2>
    <ul>{courses.map(course => <li key={course.slug}>
      {course.slug === slug ? <strong>{course.title}</strong> : <Link href={`/r/${course.slug}`}>{course.title}</Link>}
      {course.slug === slug ? " (this course)" : null}: {course.choose}.
    </li>)}</ul>
  </section>;
}
