import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import feature from "@/lib/leadership/collection/feature.json";
import FeaturePlayer from "./player";
import styles from "./feature.module.css";

type Props = { params: Promise<{ part: string }> };

const parts = {
  "1": {
    title: "Leadership styles in practice",
    purpose:
      "Who gets an acting assignment when the supervisor sees one shift more often than the other? Compare ten leadership styles through a staffing decision and follow what each approach makes visible.",
    reflect:
      "Which example would you count as evidence of leadership from someone who works outside your line of sight?",
  },
  "2": {
    title: "When leadership changes access",
    purpose:
      "Follow a disability services planning conversation through three responses to the same request. Look for the moment when recognizing a difference changes who can direct a decision.",
    reflect:
      "What would you change about a real decision, and what could the person affected tell you about whether it helped?",
  },
} as const;

export const dynamicParams = false;
export function generateStaticParams() {
  return [{ part: "1" }, { part: "2" }];
}
function selectPart(part: string) {
  if (part === "1" || part === "2") return part;
  notFound();
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const part = selectPart((await params).part);
  return { title: `${parts[part].title} · Leading Others, Part ${part}` };
}

export default async function FeatureLesson({ params }: Props) {
  const part = selectPart((await params).part);
  const lesson = parts[part];
  const chapters = feature.chapters.filter(
    (chapter) => chapter.part === Number(part),
  );
  const sources = feature.sources.filter(
    (source) =>
      source.scope.includes(`Part ${part}`) ||
      source.scope.startsWith("Source for the curriculum"),
  );
  const other = part === "1" ? "2" : "1";

  return (
    <article className={styles.page}>
      <nav className={styles.crumbs} aria-label="Breadcrumb">
        <Link href="/learn">Learn</Link>
        <span aria-hidden="true">/</span>
        <Link href="/learn/leadership">Leadership development</Link>
        <span aria-hidden="true">/</span>
        <Link href="/learn/leadership/leading-others">Leading Others</Link>
      </nav>
      <header className={styles.header}>
        <p className={styles.part}>Leading Others · Part {part} of 2</p>
        <h1>{lesson.title}</h1>
        <p>{lesson.purpose}</p>
      </header>
      <FeaturePlayer key={part} part={part} title={lesson.title} />
      <div className={styles.reading}>
        <section aria-labelledby="reflect">
          <h2 id="reflect">Consider in your work</h2>
          <p>{lesson.reflect}</p>
        </section>
        <details id="transcript" className={styles.details}>
          <summary>Read the transcript</summary>
          {chapters.map((chapter) => (
            <details className={styles.chapterText} key={chapter.id}>
              <summary>{chapter.title}</summary>
              {chapter.beats.map((beat) => (
                <p key={beat.point}>{beat.narration}</p>
              ))}
            </details>
          ))}
        </details>
        <details className={styles.details}>
          <summary>Sources and teaching notes</summary>
          <ul>
            {sources.map((source) => (
              <li key={source.url}>
                <a href={source.url}>{source.title}</a>
                <p>{source.scope}</p>
              </li>
            ))}
          </ul>
        </details>
        <nav className={styles.next} aria-label="More in Leading Others">
          <Link href={`/learn/leadership/leading-others/feature/${other}`}>
            {part === "1" ? "Continue to" : "Revisit"} Part {other} ·{" "}
            {parts[other].title}
          </Link>
          <Link href="/learn/leadership/leading-others">
            Explore the courses
          </Link>
        </nav>
      </div>
    </article>
  );
}
