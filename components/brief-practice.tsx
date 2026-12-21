import {questionPairs} from "./brief-questions";
import cases from "./brief-cases.json";
import { InPractice } from "./in-practice";

// Reuse the approved portraits already served by GuidedLesson.
const cast: Record<string, string> = { Brian: "C1", LaToya: "C2", Kelly: "C3", John: "C4", Noor: "C8" };

export function hasBriefPractice(slug: string) {
  return Object.hasOwn(cases, slug.replace(/^community-/, ""));
}

export function BriefPractice({ slug, title }: { slug: string; title: string }) {
  const key = slug.replace(/^community-/, "");
  if (!hasBriefPractice(slug)) return null;
  const person = cases[key as keyof typeof cases];
  const portrait = person.face < 36 ? undefined : person.face === 36
    ? {backgroundImage: "url(/learning-pilots/denise.webp)", backgroundSize: "320% auto", backgroundPosition: "50% 0%"}
    : cast[person.name]
      ? { backgroundImage: `url(/images/learning-guides/${cast[person.name]}.upscaled-4k.webp)`, backgroundSize: "cover", backgroundPosition: "50% 10%" }
      : { backgroundImage: "none" };
  return <InPractice key={slug} subject={title} person={person} pair={questionPairs[key as keyof typeof cases]} government={key==="tribal-nations"||key==="alaska-native"} portrait={portrait} />;
}
