import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import films from "@/lib/leadership/collection/films.json";
import FeaturePlayer from "./player";
import styles from "./feature.module.css";
import { currentUnit } from "@/lib/unit";

type Props = { params: Promise<{ part: string }> };
type Film = {
  part: string;
  title: string;
  purpose: string;
  reflect: string;
  media: string;
  chapters: string[];
  transcript: { chapter: string; lines: { speaker: string; text: string }[] }[];
  sources?: { title: string; url: string; scope: string }[];
};

/* The leadership series: an opening film, six core leadership choices, six team dynamics and a closing film on
   choosing an approach. Each film tells one story with a person served at its center. Films are named by
   subject, never numbered. */
const series: Film[] = films;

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
  return { title: `${film.title} · Leadership styles` };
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
        <Link href="/learn/leadership">{`${currentUnit().short} Leadership`}</Link>
        <span aria-hidden="true">/</span>
        <Link href="/learn/leadership/courses">Leadership courses</Link>
      </nav>
      <header className={styles.header}>
        <p className={styles.part}>Leadership styles</p>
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
                  {line.text.startsWith("[") ? <em>{line.text.slice(1, -1)}</em> : line.text}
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
        <nav className={styles.next} aria-label="More leadership films">
          <Link href={`/learn/leadership/courses/feature/${next.part}`}>
            {index === series.length - 1 ? "Back to the opening film" : "Continue with"}: {next.title}
          </Link>
          <Link href="/learn/leadership/courses">Explore the courses</Link>
        </nav>
      </div>
    </article>
  );
}
