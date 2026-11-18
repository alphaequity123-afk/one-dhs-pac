import Image from "next/image";
import Link from "next/link";
import { courses, families, root } from "@/lib/leadership/collection";
import Directory from "./directory";

export const metadata = { title: "Leading Others" };

export default function LeadingOthers() {
  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/learn">Learn</Link> ›{" "}
        <Link href="/learn/leadership">Leadership development</Link> › Leading
        Others
      </nav>
      <div className="leadership-hero lo-hero">
        <div>
          <h1>Leading Others</h1>
          <p>
            An acting assignment opens on your team. You know whose work gets
            seen at the morning meeting. What evidence would help you compare
            two people who work different shifts?
          </p>
          <p>
            Practice decisions like this wherever you lead, from your first
            project to a change that affects several programs.
          </p>
          <a className="button" href="#courses">
            Find a course
          </a>
        </div>
        <Image
          src="/images/home/people-access-culture-hero.webp"
          alt="Colleagues around a conference table considering a decision."
          width={3840}
          height={1748}
          priority
          sizes="(max-width:720px) 94vw, 540px"
        />
      </div>
      <section aria-labelledby="feature-title" className="lo-band">
        <h2 id="feature-title">Leadership styles in practice</h2>
        <p>
          Two short films follow an acting assignment and a disability services
          conversation. Watch how a change in who gets heard can change the
          decision a leader makes.
        </p>
        <div className="leadership-library">
          <article className="leadership-card">
            <h3>
              <Link href={root + "/feature/1"}>
                Part 1 · How leaders use authority
              </Link>
            </h3>
            <p>
              Compare ten approaches as a supervisor decides whose work counts
              as evidence.
            </p>
          </article>
          <article className="leadership-card">
            <h3>
              <Link href={root + "/feature/2"}>
                Part 2 · How a decision changes access
              </Link>
            </h3>
            <p>
              Follow what happens when staff recognize a difference and change
              how a decision is made.
            </p>
          </article>
        </div>
      </section>
      <section aria-labelledby="courses" className="lo-band">
        <h2 id="courses">Choose a course</h2>
        <p>
          The 73 courses are voluntary and open in any order. Choose a decision
          you face or explore a responsibility you want to grow into.
        </p>
        <Directory
          courses={courses.map(({ id, title, series, theme, roles }) => ({
            id,
            title,
            series,
            theme,
            roles,
          }))}
          families={families}
        />
      </section>
    </>
  );
}
