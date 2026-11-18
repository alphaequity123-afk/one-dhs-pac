import Image from "next/image";
import Link from "next/link";
import { courses, families, root } from "@/lib/leadership/collection";
import { deepCourses } from "@/lib/leadership/deep";
import films from "@/lib/leadership/collection/films.json";
import Directory from "./directory";

export const metadata = { title: "Leadership courses" };

export default function LeadershipCourses() {
  const list = deepCourses.length ? deepCourses : courses;
  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/learn">Learn</Link> ›{" "}
        <Link href="/learn/leadership">Leadership development</Link> › Leadership
        courses
      </nav>
      <div className="leadership-hero lo-hero">
        <div>
          <h1>Leadership courses</h1>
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
          Three films replay one workplace moment under thirteen leadership
          styles and show what each one builds in staff, and what it costs
          them. A fourth follows a disability services planning conversation.
        </p>
        <div className="leadership-library">
          {films.map((f) => (
            <article className="leadership-card" key={f.part}>
              <h3>
                <Link href={root + "/feature/" + f.part}>
                  Film {f.part} · {f.title}
                </Link>
              </h3>
              <p>
                {f.chapters
                  .filter((c) => c.startsWith("Style"))
                  .map((c) => c.split("·")[1]?.trim())
                  .join(", ")}{" "}
                · about {f.minutes} minutes
              </p>
            </article>
          ))}
          <article className="leadership-card">
            <h3>
              <Link href={root + "/feature/4"}>
                Film 4 · When leadership changes access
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
          The {list.length} courses open in any order. Each one draws on
          checked research and a case you work through. Choose a decision you
          face or explore a responsibility you want to grow into.
        </p>
        <Directory
          courses={list.map(({ id, title, series, theme, roles }) => ({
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
