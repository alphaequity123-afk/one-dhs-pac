import { practiceByGoal } from "@/lib/elearning/goal-practice";
import { bridges } from "@/lib/elearning/goal-bridges";
import { DsdNarration } from "@/components/dsd-narration";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/elearning/lesson-player";
import { EQUITY_IN_PRACTICE_COURSE as course } from "@/lib/elearning/guided-equity";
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
  const guided = i > 0 && i <= 6;
  const practice = practiceByGoal[lesson];
  const [,,tool,href] = bridges[i] ?? bridges[0];
  const procurement = guided && lesson==="contracts-and-procurement";
  const prev = course.modules[i - 1];
  const next = course.modules[i + 1];
  const player = <LessonPlayer storageKey={`${procurement?"review:":""}elearning:${course.id}:${m.id}`} topics={m.topics} note={course.note}
        finish={{ text: next ? `You’ve finished this lesson. ${i === 0 ? "Next, take the goal modules your team chose for its Three-Goal Work Plan, or continue in order." : "Continue to the next goal, or return to the course overview to choose another."}` : "You’ve finished the last goal module. Return to the course overview to revisit any lesson.",
          next: next ? { label: `Next: ${next.label}, ${next.title}`, href: `${course.basePath}/${next.id}` } : undefined }} />;
  return <div className="pi-course">
    <Link className="pi-back" href={course.basePath}>{course.title}</Link>
    <article>
      <p className="pi-meta">{m.label} · {m.minutes} minutes</p>
        <h1>{m.title}</h1>
      {guided && practice ? <>
        <section id="meaning"><h2>1. What this goal means</h2><p className="pi-lede">{practice.meaning}</p></section>
        <section id="example"><h2>2. {practice.example}</h2>
          <p>{practice.story}</p>
          <DsdNarration key={lesson} index={i}/>
        </section>
        <section id="apply"><h2>3. How can I apply this in my work?</h2>
          <p><strong>In everyday work</strong> · {practice.staff}</p>
          <p><strong>When leading a team</strong> · {practice.lead}</p>
          <p><Link href={"/learn/leadership/goals/"+lesson+"?discussion=1"}>Hear a leader discussion about {m.title} (about a minute)</Link></p>
          <p><strong>What to check afterward</strong> · {practice.check}</p>
          <p><Link href={href}>{tool}</Link> · <Link href={"/learn/equity-toolkit/goals#equity-goal-"+i}>Full goal guidance</Link></p>
          <details className="pi-details"><summary>Learning objectives and further resources</summary>
            <ul className="pi-objectives">{m.objectives.map(o=><li key={o}>{o}</li>)}</ul>
            <Link href={"/program-introduction#equity-goal-"+i}>Related learning and work plan</Link>
          </details>
        </section>
      </> : <><p className="pi-lede">{m.summary}</p><h2>What you’ll be able to do</h2><ul className="pi-objectives">{m.objectives.map(o=><li key={o}>{o}</li>)}</ul></>}
      {guided ? <details className="pi-details"><summary>{procurement ? "Practice with a regional contract" : "Practice with another example"}</summary>{player}</details> : player}
      <nav className="pi-lesson-nav" aria-label="Lesson navigation">
        {prev ? <Link href={`${course.basePath}/${prev.id}`}>Previous lesson</Link> : <Link href={course.basePath}>Course overview</Link>}
        {prev ? <Link href={course.basePath}>Course overview</Link> : null}
        {next ? <Link href={`${course.basePath}/${next.id}`}>Next lesson</Link> : null}
      </nav>
    </article>
  </div>;
}
