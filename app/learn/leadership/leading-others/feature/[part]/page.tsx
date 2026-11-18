import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import feature from "@/lib/leadership/collection/feature.json";
import films from "@/lib/leadership/collection/films.json";
import FeaturePlayer from "./player";
import styles from "./feature.module.css";

type Props = { params: Promise<{ part: string }> };
type Film = {
  part: string;
  title: string;
  purpose: string;
  reflect: string;
  media: string;
  transcript: { chapter: string; lines: { speaker: string; text: string }[] }[];
  sources?: { title: string; url: string; scope: string }[];
};

/* Films 1 to 3 cover thirteen leadership styles and what each does to staff development.
   Film 4 follows a disability services planning conversation. */
const series: Film[] = [
  ...films.map((f) => ({ ...f, part: String(f.part) })),
  {
    part: "4",
    title: "When leadership changes access",
    purpose:
      "Follow a disability services planning conversation through three responses to the same request. Look for the moment when recognizing a difference changes who can direct a decision.",
    reflect:
      "What would you change about a real decision, and what could the person affected tell you about whether it helped?",
    media: "/media/leading-others-part-2/v2",
    transcript: feature.chapters
      .filter((c) => c.part === 2)
      .map((c) => ({
        chapter: c.title,
        lines: c.beats.map((b) => ({ speaker: "Narrator", text: b.narration })),
      })),
    sources: feature.sources.filter(
      (s) =>
        s.scope.includes("Part 2") ||
        s.scope.startsWith("Source for the curriculum"),
    ),
  },
];

export const dynamicParams = false;
export function generateStaticParams() {
  return series.map((f) => ({ part: f.part }));
}
function select(part: string) {
  const film = series.find((f) => f.part === part);
  if (!film) notFound();
  return film;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const film = select((await params).part);
  return { title: `${film.title} · Leading Others, Film ${film.part}` };
}

export default async function FeatureLesson({ params }: Props) {
  const film = select((await params).part);
  const index = series.indexOf(film);
  const next = series[(index + 1) % series.length];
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
        <p className={styles.part}>
          Leading Others · Film {film.part} of {series.length}
        </p>
        <h1>{film.title}</h1>
        <p>{film.purpose}</p>
      </header>
      <FeaturePlayer key={film.part} media={film.media} title={film.title} />
      <div className={styles.reading}>
        <section aria-labelledby="reflect">
          <h2 id="reflect">Consider in your work</h2>
          <p>{film.reflect}</p>
        </section>
        <details id="transcript" className={styles.details}>
          <summary>Read the transcript</summary>
          {film.transcript.map((chapter) => (
            <details className={styles.chapterText} key={chapter.chapter}>
              <summary>{chapter.chapter}</summary>
              {chapter.lines.map((line, i) => (
                <p key={i}>
                  {line.speaker !== "Narrator" && <strong>{line.speaker}: </strong>}
                  {line.text}
                </p>
              ))}
            </details>
          ))}
        </details>
        {film.sources && film.sources.length > 0 && (
          <details className={styles.details}>
            <summary>Sources and teaching notes</summary>
            <ul>
              {film.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url}>{source.title}</a>
                  <p>{source.scope}</p>
                </li>
              ))}
            </ul>
          </details>
        )}
        <nav className={styles.next} aria-label="More in Leading Others">
          <Link href={`/learn/leadership/leading-others/feature/${next.part}`}>
            {next.part === "1" ? "Back to" : "Continue to"} Film {next.part} ·{" "}
            {next.title}
          </Link>
          <Link href="/learn/leadership/leading-others">Explore the courses</Link>
        </nav>
      </div>
    </article>
  );
}
