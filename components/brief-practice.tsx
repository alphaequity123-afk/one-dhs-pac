import cases from "./brief-cases.json";
import { InPractice } from "./in-practice";

// Photographs only. A person who had one of the retired standing figures is shown by an initial (owner, 2026-12-23).

export function BriefPractice({ slug, title }: { slug: string; title: string }) {
  const key = slug.replace(/^community-/, "");
  if (!Object.prototype.hasOwnProperty.call(cases, key)) return null;
  const person = cases[key as keyof typeof cases];
  const portrait = person.face < 36 ? undefined : person.face === 36
    ? {backgroundImage: "url(/learning-pilots/denise.webp)", backgroundSize: "320% auto", backgroundPosition: "50% 0%"}
    : { backgroundImage: "none" };
  // A brief is learning material and a way to find a better question to bring to a decision (owner, 2026-12-21): the
  // conversation guide is where those questions are, so it is named that way. Heading only: no lead-in (owner, 2026-12-21).
  return <section className="brief-questions" aria-labelledby="brief-questions-title">
    <h2 id="brief-questions-title">Questions to bring to your work</h2>
    <InPractice key={slug} subject={title} person={person} portrait={portrait} />
  </section>;
}
