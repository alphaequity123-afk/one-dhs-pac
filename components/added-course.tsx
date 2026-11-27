import { resourceReferences, type ResourceReference } from "@/lib/kb/resource-references";
import { ResourceSources } from "@/components/resource-sources";
import Link from "next/link";
import type { ReactNode } from "react";
import type { AddedCourse, AddedPart } from "@/lib/kb/added-courses";
import { mediaFor, readyParts, type MediaManifest } from "@/lib/media/manifest";
import { CoursePlayer, type PlayerPart } from "@/components/course-player";
import { GuidedLesson } from "@/components/guided-lesson";
import { transcriptFor } from "@/lib/media/transcripts";

/** The parts to put in the player: those whose media are ready, with their titles. */
export function playerParts(course: AddedCourse, manifest: MediaManifest | undefined, part: AddedPart | null): PlayerPart[] {
  return readyParts(manifest, part?.slug).flatMap(media => {
    const match = course.parts.find(p => p.slug === media.lesson_slug);
    return match ? [{ ...media, title: match.title }] : [];
  });
}

/**
 * A course written after the export, or one of its parts. The video sits directly under the title so it is in view
 * without scrolling; everything else on the page works without the media.
 */
export function AddedCourseView({ course, part, title, summary, header, after, references = resourceReferences({}, course.sources), manifest = mediaFor(course.slug) }: {
  course: AddedCourse; part: AddedPart | null; title?: string; summary?: string; header?: ReactNode; after?: ReactNode; manifest?: MediaManifest; references?: ResourceReference[];
}) {
  const media = playerParts(course, manifest, part);
  const parts = part ? [part] : course.parts;
  // Title and summary come from the database when given, so an owner's edit shows; the file is the fallback.
  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Courses</Link>{part ? <> › <Link href={`/r/${course.slug}`}>{course.title}</Link></> : null}</p>
    <h1>{title || (part ? `Part ${part.number}. ${part.title}` : course.title)}</h1>
    {media.length ? <CoursePlayer parts={media} /> : null}
    <p className="reading lede-text">{summary || (part ? part.summary : course.summary)}</p>
    {header}
    <ResourceSources id="sources" references={references} />
    {parts.map(p => <section key={p.slug} id={`part-${p.number}`} className="course-part" aria-labelledby={`part-${p.number}-title`}>
      {part
        ? <h2 id={`part-${p.number}-title`}>Lesson overview</h2>
        : <h2 id={`part-${p.number}-title`}><Link href={`/r/${p.slug}`}>Part {p.number}. {p.title}</Link></h2>}
      <p className="meta">About {p.duration_minutes} minutes{p.sections.some(s => s.teaching) ? " including practice" : ""}, {p.sections.length} chapters</p>
      <h3>Key points</h3>
      <ul className="key-points">{p.key_points.map(k => <li key={k}>{k}</li>)}</ul>
      {p.sections.some(s => s.teaching) ? part ? <GuidedLesson part={p} /> : <p><Link className="button secondary" href={`/r/${p.slug}`}>Explore the guided lesson</Link></p> : null}
      <details className="transcript">
        <summary>Transcript of part {p.number}</summary>
        <div className="reading">{(transcriptFor(media.find(m => m.lesson_slug === p.slug)) ?? p.sections).map(s => <div key={s.heading}>
          <h3>{s.heading}</h3>
          {s.paragraphs.map((text, i) => <p key={i}>{text}</p>)}
          {s.teaching ? <>
            <h4>Questions to ask</h4><ul>{s.teaching.ask.map(text => <li key={text}>{text}</li>)}</ul>
            <h4>Actions to take</h4><ul>{s.teaching.actions.map(text => <li key={text}>{text}</li>)}</ul>
            {s.teaching.practice ? <><h4>Practice situation</h4><p>{s.teaching.practice.situation}</p><p>{s.teaching.practice.question}</p><p>{s.teaching.practice.feedback}</p></> : null}
          </> : null}
        </div>)}</div>
      </details>
    </section>)}
    {after}
    {part
      ? <p>{course.parts.filter(p => p.slug !== part.slug).map(p => <span key={p.slug}><Link href={`/r/${p.slug}`}>Part {p.number}. {p.title}</Link>. </span>)}<Link href={`/r/${course.slug}#sources`}>Sources</Link> are on the course page.</p>
      : null}
  </div>;
}
