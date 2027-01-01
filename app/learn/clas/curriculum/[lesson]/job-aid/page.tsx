import { TeachingNote } from "@/components/teaching-note";
import { clasMeanings, clasOutcomeQuestions } from "@/lib/learning/lesson-meanings";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResourceDownloads } from "@/components/resource-downloads";
import { JobAidSheet } from "@/components/clas-curriculum/job-aid";
import { JobAidActions } from "@/components/clas-curriculum/actions";
import { BASE, jobAidText } from "@/lib/clas-curriculum/curriculum";
import { CLAS, clasModule, practiceFor } from "@/lib/clas-curriculum/data";
import "@/components/clas-curriculum/clas-curriculum.css";

export function generateStaticParams() { return CLAS.modules.map(module => ({ lesson: module.id })); }

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }) {
  const found = clasModule((await params).lesson);
  return { title: found ? `Job aid: ${found.module.title}` : "CLAS job aid" };
}

/** One printable page per CLAS lesson, moved from the original One DSD app on 2026-12-21 (one-codebase plan, step 9). */
export default async function ClasJobAidPage({ params }: { params: Promise<{ lesson: string }> }) {
  const found = clasModule((await params).lesson);
  if (!found) notFound();
  const { module, index } = found;
  const aid = practiceFor(module.id)?.jobAid ?? null;
  const lessonPath = `${BASE}/${module.id}`;
  return <div className="clas-study clas-study--job-aid">
    <nav aria-label="CLAS learning" className="clas-job-aid-nav">
      <Link prefetch={false} href="/learn/clas">National Culturally and Linguistically Appropriate Services Standards collection</Link>
      <a href={BASE}>Curriculum overview</a>
      <a href={lessonPath}>Part {index + 1}: {module.title}</a>
    </nav>
    {aid
      ? <>
        <div className="no-print">
          <TeachingNote compact guide={{
            meaning: clasMeanings[module.id], example: module.example.situation,
            apply: module.example.response, check: clasOutcomeQuestions[module.id],
          }} />
        </div>
        <details className="clas-details"><summary>Download or share this lesson and its job aid</summary>
          <ResourceDownloads slug={`clas-curriculum-${module.id}-job-aid`} title={`Job aid: ${module.title}`} noun="job aid" download={`/api/downloads/page?path=${encodeURIComponent(`${lessonPath}/job-aid`)}`} share={`${lessonPath}/job-aid`} />
        </details>
        <JobAidActions fileName={`CLAS-part-${module.id}-job-aid.txt`} text={jobAidText(module.title, aid)} />
        <JobAidSheet aid={aid} lessonTitle={module.title} part={index + 1} standards={module.standards} />
      </>
      : <section aria-labelledby="job-aid-missing"><h1 id="job-aid-missing">Job aid for Part {index + 1} is not available yet</h1>
        <p>The one-page job aid for “{module.title}” has not been published. The lesson page has the full text, the practice decisions and your working note.</p>
        <p><a href={lessonPath}>Open Part {index + 1}: {module.title}</a></p>
      </section>}
  </div>;
}
