import Link from "next/link";
import { EVERYDAY_PRACTICE } from "@/lib/workplace/everyday-practice";
import { PracticeMoment } from "@/components/practice-moment";
import { WORKPLACE_PRACTICE_SKILL, WORKPLACE_PRACTICES, workplacePracticeFor } from "@/lib/workplace-practice/practices";
export const metadata = { title: "Equity in everyday workplace practice" };
export default function EverydayWorkplace() {
  return <div className="shell workplace-page">
    <nav aria-label="Breadcrumb"><Link href="/one-dsd/workplace">One DSD Workplace</Link> › Everyday practice</nav>
    <h1>Bring an equity-centered mindset to the work in front of you</h1>
    <p className="reading">Start with a situation you are facing. You do not need to wait for a course or a consultant to examine an assumption, ask a useful question or propose a more usable approach. Keep the responsibilities and decisions that belong to others clear.</p>
    <p className="reading">A shared purpose does not mean everyone experiences a practice in the same way. Notice the difference, seek its meaning with the people affected, adapt where appropriate, and learn from what happens. These are work supports, not a test of a person's cultural orientation.</p>
    <p className="reading"><Link href="/practice/disability/leadership#council-practice">Explore disability access in hiring, supervision and retention</Link></p>
    <nav aria-label="Choose a work situation"><ul>{EVERYDAY_PRACTICE.map(s => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}{WORKPLACE_PRACTICES.filter(m => !EVERYDAY_PRACTICE.some(s => s.id === m.id)).map(m => <li key={m.id}><a href={`#${m.id}`}>{m.subject}</a></li>)}</ul></nav>
    {EVERYDAY_PRACTICE.map(s => <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} style={{ marginBlock: "2rem", maxWidth: "75ch" }}>
      <h2 id={`${s.id}-title`}>{s.title}</h2><p>{s.moment}</p><p><strong>An assumption to examine:</strong> {s.assumption}</p>
      <dl><dt><strong>Notice</strong></dt><dd>{s.notice}</dd><dt><strong>Ask and understand</strong></dt><dd>{s.ask}</dd><dt><strong>Adapt the practice</strong></dt><dd>{s.adapt}</dd><dt><strong>Review the effect</strong></dt><dd>{s.review}</dd></dl>
      <details><summary>When you lead or coordinate the work</summary><p>{s.leader}</p></details>
      {workplacePracticeFor(s.id) ? <PracticeMoment moment={workplacePracticeFor(s.id)!} skill={WORKPLACE_PRACTICE_SKILL} /> : null}
      <p><Link href={`/ask?q=${encodeURIComponent(`Help me ${s.title.toLowerCase()} using a fictional example. Consider different perspectives, practical adaptations and how to learn whether they help. Do not assume my authority or anyone's needs from identity.`)}`}>Work through this with Ask</Link> · <Link href={`/r/${s.resource}`}>Explore the connected resource</Link></p>
      {s.id === "community-connection" ? <p><Link href="/minnesota-communities">Prepare with community resources</Link> · <Link href="/library/areas/communities-partnerships">Explore community and partnership references</Link></p> : null}
    </section>)}
    <section aria-labelledby="workforce-development" style={{ marginBlock: "2.5rem" }}>
      <h2 id="workforce-development">Developing people, fairly</h2>
      <p className="reading" style={{ maxWidth: "75ch" }}>Three decisions that shape a career more than any course does: what happens when someone asks for an adjustment, who gets the work that gets noticed, and what &ldquo;not ready yet&rdquo; is standing on. Each is a situation to work through rather than a policy to read.</p>
      {["accommodation", "assignments", "promotion"].map(id => {
        const moment = workplacePracticeFor(id);
        return moment ? <section key={id} id={id} aria-labelledby={`${id}-title`} style={{ marginBlock: "2rem", maxWidth: "75ch" }}>
          <h3 id={`${id}-title`}>{moment.subject}</h3>
          <PracticeMoment moment={moment} skill={WORKPLACE_PRACTICE_SKILL} />
        </section> : null;
      })}
    </section>
    <section style={{ maxWidth: "75ch" }}><h2>A short reflection you can use privately</h2><p>What did I observe? What meaning did I assume? What did I learn from another perspective? What can I adjust within my responsibility? How will I learn whether it helped?</p><p>You may reflect without entering or submitting notes. Use fictional or appropriately cleared examples in Ask; leave out identifying personnel or client details.</p><h2>What progress can look like</h2><p>Look for changes in how questions are received, whose perspectives influence a choice, which barriers are addressed, and whether people can use the resulting process. Participation and course completion describe activity. They do not establish a cultural orientation or prove that the application caused a change.</p></section>
    <section><h2>Learning foundations</h2><p>This program-authored guide connects the <a href="https://www.idiinventory.com/idc">Intercultural Development Continuum</a>'s attention to cultural differences with everyday work. The <a href="https://www.cdc.gov/training-development/php/qts/index.html">CDC training quality guidance</a> informs relevant practice, feedback and follow-through. This is an educational application, not a validated assessment or a CDC-certified training.</p></section>
  </div>;
}
