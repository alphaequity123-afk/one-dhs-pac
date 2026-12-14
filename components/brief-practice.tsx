import cases from "./brief-cases.json";
import { InPractice } from "./in-practice";

export function BriefPractice({ slug, title }: { slug: string; title: string }) {
  const key = slug.replace(/^community-/, "");
  if (!Object.prototype.hasOwnProperty.call(cases, key)) return null;
  const person = cases[key as keyof typeof cases];
  const portrait = person.face < 36 ? undefined : person.face === 36
    ? {backgroundImage: "url(/learning-pilots/denise.webp)", backgroundSize: "320% auto", backgroundPosition: "50% 0%"}
    : { backgroundImage: "none" };
  return <InPractice key={slug} subject={title} person={person} portrait={portrait} />;
}
