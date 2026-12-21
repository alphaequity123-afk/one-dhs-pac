import cases from "./brief-cases.json";
import { InPractice } from "./in-practice";

// Reuse the approved portraits already served by GuidedLesson.
const cast: Record<string, string> = { Brian: "C1", LaToya: "C2", Kelly: "C3", John: "C4", Noor: "C8" };

export function BriefPractice({ slug, title }: { slug: string; title: string }) {
  const key = slug.replace(/^community-/, "");
  if (!Object.prototype.hasOwnProperty.call(cases, key)) return null;
  const person = cases[key as keyof typeof cases];
  const portrait = person.face < 36 ? undefined : person.face === 36
    ? {backgroundImage: "url(/learning-pilots/denise.webp)", backgroundSize: "320% auto", backgroundPosition: "50% 0%"}
    : cast[person.name]
      ? { backgroundImage: `url(/images/learning-guides/${cast[person.name]}.upscaled-4k.webp)`, backgroundSize: "cover", backgroundPosition: "50% 10%" }
      : { backgroundImage: "none" };
  // A brief is learning material and a way to find a better question to bring to a decision (owner, 2026-12-21): the
  // conversation guide is where those questions are, so it is named that way.
  return <section className="brief-questions" aria-labelledby="brief-questions-title">
    <h2 id="brief-questions-title">Questions to bring to your work</h2>
    <p>Learn from the brief, find a question worth asking, then bring it to a decision or a conversation. The person
      you are working with is the one who can answer it. When a decision is in front of you, <a href="/work#start-decision">Start
      from a decision</a> suggests where in the Equity Analysis Toolkit many teams begin.</p>
    <InPractice key={slug} subject={title} person={person} portrait={portrait} />
  </section>;
}
