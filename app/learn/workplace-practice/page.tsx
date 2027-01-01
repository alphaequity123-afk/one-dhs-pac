import Link from "next/link";
import styles from "./workplace.module.css";

export const metadata = {
  title: "Workplace practice",
  description: "Try an everyday workplace decision and find ideas for hiring, belonging and speaking up at DHS.",
};

const routes = [
  ["Hiring and belonging", "Make a new colleague’s first few weeks easier to navigate.", "/learn/hiring-and-belonging"],
  ["Psychological safety", "Practice responding when a colleague raises a concern.", "/trainings/psychological-safety"],
  ["The employee life cycle", "Look for who gets a chance to grow, from hiring through promotion.", "/r/employee-life-cycle-as-a-system"],
  ["More workplace examples", "Try a situation from the Disability Services Division.", "/one-dsd/workplace/practice"],
];

export default function WorkplacePractice() {
  return <div className={`shell ${styles.page}`}>
    <p className="crumbs"><Link href="/">One DHS</Link> / <Link href="/learn">Learn</Link></p>
    <div className={styles.welcome}>
      <div>
        <h1>Workplace practice</h1>
        <p><Link href="/access-and-support#equal">Equal Opportunity and Access</Link> · <Link href="/access-and-support#conflict">Help with conflict</Link></p>
        <p>Think of someone who made room for you to try something new at work. What did they do that made it easier to say yes?</p>
        <a href="#opportunity">Try a decision with a colleague</a>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/essentials/group.avif" srcSet="/essentials/group.avif 888w, /essentials/group-1776.avif 1776w, /essentials/group-2560.avif 2560w, /essentials/group-3840.avif 3840w" sizes="(max-width: 52rem) 92vw, 50vw" alt="Five colleagues talking around a table in a sunlit meeting room." />
    </div>
    <section id="opportunity" className={styles.try}>
      <h2>Who gets the invitation?</h2>
      <p>Two people can join a project to improve how Minnesotans apply for services. At the end of a staff meeting, the first two people to volunteer get the spots. A colleague who was training a new employee hears about it the next morning.</p>
      <p>What would you change while there’s still time to shape the project?</p>
      <details>
        <summary>If you’re a colleague</summary>
        <p>Try asking, “Could everyone see what’s involved before the group is set? I’d like to hear from people who work with applications every day.” Offer to share the project description with staff who missed the meeting.</p>
      </details>
      <details>
        <summary>If you’re choosing the team</summary>
        <p>Thank the volunteers. Explain why you’re reopening the invitation and share the time commitment, the skills needed and how you’ll choose. Give everyone time to respond. Arrange coverage so someone with scheduled duties can participate.</p>
      </details>
      <details>
        <summary>How could you tell whether that helped?</summary>
        <p>Ask who heard about the opening in time and who could actually get away from their regular duties. After the first project meeting, find out which application problem the team learned about and what it plans to test with Minnesotans.</p>
      </details>
    </section>
    <section className={styles.next}>
      <h2>What would you like to work on?</h2>
      <ul>{routes.map(([title, summary, url]) => <li key={url}><Link href={url}>{title}</Link><p>{summary}</p></li>)}</ul>
    </section>
  </div>;
}

