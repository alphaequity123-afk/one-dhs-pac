import Link from "next/link";

/**
 * The four parts that introduce One DSD, in the owner's order (December 29, 2026): the introduction to the
 * program, the walk through the program, the way we work ("What Brings Us Here"), and the community briefs.
 * Shown on the introduction and on the walk through, so a person can see where they are and what comes next.
 */
export const INTRODUCTION_PATH = [
  { id: "introduction", title: "An introduction to the program", href: "/program-introduction", line: "Why the program exists, who it is for and what it gives you." },
  { id: "walkthrough", title: "A walk through the program", href: "/program-introduction/walkthrough", line: "The front page in twelve stops: what each part is, and when you might want it." },
  { id: "way-we-work", title: "What Brings Us Here", href: "/r/what-brings-us-here", line: "The way we work, told through one request at a neighborhood library." },
  { id: "community-briefs", title: "The community briefs", href: "/minnesota-communities#directory", line: "Minnesotans, their histories and what matters to them, one community at a time." },
] as const;
export type IntroductionPart = (typeof INTRODUCTION_PATH)[number]["id"];

export function IntroductionPath({ current }: { current: IntroductionPart }) {
  return <section className="introduction-note introduction-path" aria-labelledby="introduction-path-title">
    <h2 id="introduction-path-title">Getting to know the program</h2>
    <p>Four parts, in order. Take them one at a time, or open the one you need.</p>
    <ol>{INTRODUCTION_PATH.map(part => <li key={part.id} aria-current={part.id === current ? "step" : undefined}>
      {part.id === current ? <><strong>{part.title}</strong> <span className="introduction-path-here">You are here.</span></> : <Link href={part.href}>{part.title}</Link>}
      <span className="introduction-path-line">{part.line}</span>
    </li>)}</ol>
  </section>;
}

/** The part after this one, for a single "Next" line at the foot of a page. */
export function nextIntroductionPart(current: IntroductionPart) {
  return INTRODUCTION_PATH[INTRODUCTION_PATH.findIndex(part => part.id === current) + 1];
}
