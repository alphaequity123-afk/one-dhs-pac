import { interculturalMeanings } from "@/lib/learning/lesson-meanings";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResourceDownloads } from "@/components/resource-downloads";
import { MarkComplete } from "@/components/clas-curriculum/actions";
import { Communities } from "@/components/intercultural-curriculum/communities";
import { InterculturalLessonVideo } from "@/components/intercultural-curriculum/lesson-media";
import { InterculturalDecision, InterculturalNote } from "@/components/intercultural-curriculum/practice";
import { BASE, companionText, PROGRESS_KEY } from "@/lib/intercultural-curriculum/curriculum";
import { communitiesFor, INTERCULTURAL, interculturalModule, lessonMedia, resourcesFor, transcriptFor } from "@/lib/intercultural-curriculum/data";
import { sentenceGroups } from "@/lib/equity-toolkit/paragraphs";
import "@/components/intercultural-curriculum/intercultural-curriculum.css";

export function generateStaticParams() { return INTERCULTURAL.modules.map(module => ({ lesson: module.id })); }

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }) {
  return { title: interculturalModule((await params).lesson)?.module.title ?? "Intercultural learning" };
}

/** One intercultural lesson, moved from the original One DSD app on 2026-12-21 (one-codebase plan, step 9). */
export default async function InterculturalLessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const found = interculturalModule((await params).lesson);
  if (!found) notFound();
  const { module: lesson, index } = found;
  const modules = INTERCULTURAL.modules;
  const ids = modules.map(module => module.id);
  const previous = modules[index - 1], next = modules[index + 1];
  const media = lessonMedia(lesson.id);
  const resources = resourcesFor(lesson.id);
  const path = `${BASE}/${lesson.id}`;
  return <div className="intercultural-study">
    <nav aria-label="Intercultural learning"><Link prefetch={false} href="/learn/intercultural">Intercultural learning</Link><a href={BASE}>Curriculum overview</a></nav>
    <header><p className="intercultural-eyebrow">SELF-DIRECTED LEARNING</p><h1>{lesson.title}</h1><p>{interculturalMeanings[lesson.id]}</p></header>
    <p>Part {index + 1} of {modules.length}</p>
    {media && <InterculturalLessonVideo id={lesson.id} title={lesson.title} media={media} transcript={transcriptFor(lesson.id)} />}
    <details><summary>Download or share this lesson</summary>
      <ResourceDownloads slug={`intercultural-curriculum-${lesson.id}`} title={lesson.title} noun="lesson" download={`/api/downloads/page?path=${encodeURIComponent(path)}`} share={path} />
    </details>
    <section><h2>Read and reflect</h2>{lesson.sections.map((section, n) => <section key={`${n}-${section.title}`}><h3>{section.title}</h3>{section.paragraphs.flatMap(text => sentenceGroups(String(text))).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</section>)}</section>
    <InterculturalDecision key={lesson.id} id={lesson.id} question={lesson.practice.question} options={lesson.practice.options} />
    <InterculturalNote key={`note-${lesson.id}`} id={lesson.id} title={lesson.title} reflection={lesson.practice.reflection} artifact={lesson.practice.artifact} companion={companionText(modules)} />
    <Communities items={communitiesFor(lesson.id)} />
    {resources.length > 0 && <details><summary><h2>Continue learning</h2></summary><ul>{resources.map(item => <li key={item.href}><a href={item.href}>{item.title}</a>{item.note && <p>{item.note}</p>}</li>)}</ul></details>}
    <details><summary><h2>Your next step</h2></summary>
      <MarkComplete id={lesson.id} ids={ids} storageKey={PROGRESS_KEY} />
      <p>Progress is kept in this browser and can be cleared with browser data.</p>
      <nav aria-label="Lesson sequence">
        {previous && <a href={`${BASE}/${previous.id}`}>Previous: {previous.title}</a>}
        {next ? <a href={`${BASE}/${next.id}`}>Next: {next.title}</a> : <a href={BASE}>Return to the curriculum overview</a>}
      </nav>
    </details>
  </div>;
}
