import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/elearning/lesson-player";
import { EQUITY_IN_PRACTICE_COURSE as course } from "@/lib/elearning/equity-in-practice";
import "@/components/elearning/elearning.css";

export function generateStaticParams() {
  return course.modules.map(m => ({ lesson: m.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  const m = course.modules.find(x => x.id === lesson);
  return { title: m ? `${m.label}: ${m.title} · ${course.title}` : course.title };
}

/** One lesson: its outcomes, then the topics one at a time, then links to the course and the next lesson. */
export default async function EquityInPracticeLesson({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  const i = course.modules.findIndex(x => x.id === lesson);
  if (i < 0) notFound();
  const m = course.modules[i];
  const prev = course.modules[i - 1];
  const next = course.modules[i + 1];
  return <div className="pi-course">
    <Link className="pi-back" href={course.basePath}>{course.title}</Link>
    <article>
      <p className="pi-meta">{m.label} · {m.minutes} minutes</p>
      <span className="pi-rule" aria-hidden="true" />
      <h1>{m.title}</h1>
      <p className="pi-lede">{m.summary}</p>
      <h2>What you’ll be able to do</h2>
      <ul className="pi-objectives">{m.objectives.map(o => <li key={o}>{o}</li>)}</ul>
      <LessonPlayer storageKey={`elearning:${course.id}:${m.id}`} topics={m.topics} note={course.note}
        finish={{ text: next ? `You’ve finished this lesson. ${i === 0 ? "Next, take the goal modules your team chose for its Three-Goal Work Plan, or continue in order." : "Continue to the next goal, or return to the course overview to choose another."}` : "You’ve finished the last goal module. Return to the course overview to revisit any lesson.",
          next: next ? { label: `Next: ${next.label}, ${next.title}`, href: `${course.basePath}/${next.id}` } : undefined }} />
      <nav className="pi-lesson-nav" aria-label="Lesson navigation">
        {prev ? <Link href={`${course.basePath}/${prev.id}`}>Previous lesson</Link> : <Link href={course.basePath}>Course overview</Link>}
        {prev ? <Link href={course.basePath}>Course overview</Link> : null}
        {next ? <Link href={`${course.basePath}/${next.id}`}>Next lesson</Link> : null}
      </nav>
    </article>
  </div>;
}
