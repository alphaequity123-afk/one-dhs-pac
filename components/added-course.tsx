import { TeachingNote } from "./teaching-note";
import { resourceTeaching, type Teaching } from "@/lib/learning/teaching";
import { InPractice } from "@/components/in-practice";
import { resourceReferences, type ResourceReference } from "@/lib/kb/resource-references";
import { ResourceSources } from "@/components/resource-sources";
import Link from "next/link";
import { WhereThisFits } from "@/components/where-this-fits";
import type { ReactNode } from "react";
import type { AddedCourse, AddedPart } from "@/lib/kb/added-courses";
import { mediaFor, readyParts, type MediaManifest } from "@/lib/media/manifest";
import type { PlayerPart } from "@/components/course-player";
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
 * Teach from the original sections. Keep discussion transcripts available without a video player.
 */
export function AddedCourseView({ course, part, title, summary, header, after, guide, references = resourceReferences({}, course.sources), manifest = mediaFor(course.slug) }: {
  course: AddedCourse; part: AddedPart | null; guide?: Teaching; title?: string; summary?: string; header?: ReactNode; after?: ReactNode; manifest?: MediaManifest; references?: ResourceReference[];
}) {
  const media = playerParts(course, manifest, part);
  const parts = part ? [part] : course.parts;
  const lesson=guide ?? resourceTeaching({slug:part?.slug ?? course.slug,parent_slug:course.slug,kind:part?"lesson":"course"});
  const practice=<InPractice key={part?.slug ?? course.slug} subject={title || part?.title || course.title} context={course.title} objective={part?.key_points[0] || course.summary} lesson={lesson}/>;
  // Title and summary come from the database when given, so an owner's edit shows; the file is the fallback.
  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Courses</Link>{part ? <> › <Link href={`/r/${course.slug}`}>{course.title}</Link></> : null}</p>
    <h1>{title || (part ? `Part ${part.number}. ${part.title}` : course.title)}</h1>
    <p className="reading lede-text">{summary || (part ? part.summary : course.summary)}</p>
    {lesson ? <TeachingNote guide={lesson} compact={!!part}>{practice}</TeachingNote> : practice}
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
      <details className="transcript" open={!!part && !p.sections.some(s => s.teaching)}>
        <summary>Read part {p.number}</summary>
        <div className="reading">{(transcriptFor(media.find(m => m.lesson_slug === p.slug)) ?? p.sections).map(s => <div key={s.heading}>
          <h3>{s.heading}</h3>
          {s.paragraphs.map((text, i) => <p key={i}>{text}</p>)}
          {s.teaching ? <>
            {s.teaching.practice ? <><h4>Practice situation</h4><p>{s.teaching.practice.situation}</p><p>{s.teaching.practice.question}</p><p>{s.teaching.practice.feedback}</p></> : null}
            <h4>Questions to ask</h4><ul>{s.teaching.ask.map(text => <li key={text}>{text}</li>)}</ul>
            <h4>Actions to take</h4><ul>{s.teaching.actions.map(text => <li key={text}>{text}</li>)}</ul>
          </> : null}
        </div>)}</div>
      </details>
    </section>)}
    {after}
    {!part || part.number === course.parts.at(-1)?.number ? <WhereThisFits place="course-end" /> : null}
    {part
      ? <p>{course.parts.filter(p => p.slug !== part.slug).map(p => <span key={p.slug}><Link href={`/r/${p.slug}`}>Part {p.number}. {p.title}</Link>. </span>)}<Link href={`/r/${course.slug}#sources`}>Sources</Link> are on the course page.</p>
      : null}
  </div>;
}
