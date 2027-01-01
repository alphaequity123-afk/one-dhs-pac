import { clasMeanings } from "@/lib/learning/lesson-meanings";
import { unitId } from "@/lib/unit";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResourceDownloads } from "@/components/resource-downloads";
import { SyncedMediaPlayer } from "@/components/clas-curriculum/media-player";
import { KeyPointsPanel } from "@/components/clas-curriculum/key-points";
import { DecisionList, OrderingQuestion, RecallSection } from "@/components/clas-curriculum/practice";
import { GuidedPractice } from "@/components/clas-curriculum/guided-practice";
import { ImprovementPlan, WorkingNote } from "@/components/clas-curriculum/notes";
import { LessonTabs } from "@/components/clas-curriculum/tabs";
import { MarkComplete, TextDownload } from "@/components/clas-curriculum/actions";
import { BASE, lessonQuestion, workbookText } from "@/lib/clas-curriculum/curriculum";
import { CLAS, clasModule, cuesFor, practiceFor, recallFor } from "@/lib/clas-curriculum/data";
import { sentenceGroups } from "@/lib/equity-toolkit/paragraphs";
import "@/components/clas-curriculum/clas-curriculum.css";

/** Moved from the original One DSD app on 2026-12-21 (one-codebase plan, step 9); serves both sites. */
export function generateStaticParams() { return CLAS.modules.map(module => ({ lesson: module.id })); }

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }) {
  return { title: clasModule((await params).lesson)?.module.title ?? "CLAS learning" };
}

const SOURCES = [
  ["https://thinkculturalhealth.hhs.gov/clas/standards", "HHS Office of Minority Health: National Culturally and Linguistically Appropriate Services Standards"],
  ["https://thinkculturalhealth.hhs.gov/assets/pdfs/EnhancedNationalCLASStandards_Revised_June2025.pdf", "HHS National Culturally and Linguistically Appropriate Services Standards (June 2025 PDF)"],
  ["https://mn.gov/dhs/assets/language-disability-assistance_tcm1053-646948.pdf", "Minnesota DHS language and disability assistance — published policy reference"],
] as const;

/**
 * One CLAS lesson: the lesson video and its discussion, each with captions and a synced transcript, then the lesson in
 * tabs (recall and key points, example, practice, use at work, full text, sources). Everything is in the page as sent;
 * the tabs only choose which part shows.
 */
export default async function ClasLessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const found = clasModule((await params).lesson);
  if (!found) notFound();
  const { module: lesson, index } = found;
  const practice = practiceFor(lesson.id);
  const recall = recallFor(lesson.id);
  const cues = cuesFor(lesson.id);
  const walkthrough = unitId()==="dsd" ? undefined : lesson.walkthrough;
  const total = CLAS.modules.length;
  const previous = CLAS.modules[index - 1], next = CLAS.modules[index + 1];
  const question = lessonQuestion(lesson);
  const ids = CLAS.modules.map(module => module.id);
  const path = `${BASE}/${lesson.id}`;
  const workbook = <TextDownload fileName="CLAS-personal-working-notes.txt" text={workbookText(CLAS)} label="Download the full working-notes companion" />;
  const showRecall = recall.length > 0 && index > 0;
  const hasKeyPoints = Boolean(practice && practice.keyPoints.length > 0);

  return <div className="clas-study">
    <header>
      <p className="clas-study-eyebrow">SELF-DIRECTED LEARNING</p>
      <h1>{lesson.title}</h1>
      <p>{clasMeanings[lesson.id]}</p>
      {practice?.outcome && <p className="clas-study-outcome">{practice.outcome}</p>}
      <p className="clas-study-lede">{lesson.deliverable}</p>
    </header>
    <p>Part {index + 1} of {total} · CLAS standards {lesson.standards.join(", ")}</p>
    <p className="clas-quick-links">
      <a className="clas-quick-link" href="#watch">Watch the lesson</a>
      {walkthrough && <a className="clas-quick-link" href="#discuss">Listen to the discussion</a>}
    </p>
    {/* The lesson video and its discussion come first, right under the title, so nobody has to scroll to find them. */}
    <div className="clas-media-panel" role="group" aria-label="Video explainer">
      <section aria-labelledby="watch"><h2 id="watch">Watch the lesson</h2>
        <SyncedMediaPlayer mediaId={`video:${lesson.id}`} kind="video" src={lesson.video} captions={lesson.captions} poster={`/learning/clas-curriculum/${lesson.id}/poster.png`} label={lesson.title}
          chapters={lesson.chapters} cues={cues.video} keyPoints={practice?.keyPoints} cardDescriptions={practice?.cardDescriptions} transcriptTitle="Transcript of the lesson video">
          <p><a href={lesson.video}>Open the video</a> · <a href={lesson.captions}>Download captions</a></p>
        </SyncedMediaPlayer>
      </section>
    </div>
    {walkthrough && <div className="clas-media-panel clas-media-panel--audio" role="group" aria-label="Podcast">
      <section aria-labelledby="discuss"><h2 id="discuss">Listen to the discussion</h2>
        <SyncedMediaPlayer mediaId={`walkthrough:${lesson.id}`} kind="audio" src={walkthrough.audio} captions={walkthrough.captions} label={`Walkthrough discussion, Part ${index + 1}: ${lesson.title}`}
          chapters={walkthrough.chapters} cues={cues.walkthrough} transcriptTitle="Transcript of the discussion">
          <p><a href={walkthrough.audio}>Open the audio</a>{walkthrough.captions && <> · <a href={walkthrough.captions}>Download captions</a></>}{walkthrough.transcript && <> · <a href={walkthrough.transcript}>Download the transcript</a></>}</p>
        </SyncedMediaPlayer>
      </section>
    </div>}
    <nav aria-label="CLAS learning">
      <Link prefetch={false} href="/learn/clas/collection">Shareable curriculum collection</Link>
      <Link prefetch={false} href="/learn/clas">National Culturally and Linguistically Appropriate Services Standards collection</Link>
      <a href={BASE}>Curriculum overview</a>
    </nav>
    {practice?.jobAid && <p><a href={`${path}/job-aid`}>Open the one-page job aid for this part</a> (printable, with a text download)</p>}
    <details className="clas-details"><summary>Download or share this lesson</summary>
      <ResourceDownloads slug={`clas-curriculum-${lesson.id}`} title={lesson.title} noun="lesson" download={`/api/downloads/page?path=${encodeURIComponent(path)}`} share={path} />
    </details>
    <LessonTabs label="Lesson sections" tabs={[
      ...(showRecall || hasKeyPoints ? [{ id: "tab-watch", label: showRecall ? "Recall and key points" : "Key points", content: <>
        {showRecall && <RecallSection questions={recall} previousTitle={previous.title} previousPart={index} />}
        {practice && hasKeyPoints && <KeyPointsPanel keyPoints={practice.keyPoints} chapters={lesson.chapters} />}
      </> }] : []),
      { id: "tab-discuss", label: "Example", content: <section>
        <h2>{lesson.example.title}</h2><p>{lesson.example.situation}</p>
        <details><summary>Work through the example</summary><p>{lesson.example.response}</p><p>{lesson.example.reason}</p></details>
      </section> },
      { id: "tab-practice", label: "Practice", content: <section aria-labelledby="practice">
        <h2 id="practice">Practice with guidance</h2>
        <p className="clas-guidance-intro">Guidance is ready for every answer, right or wrong, before you move on.</p>
        <p>Answer the question, then get guidance that works through your thinking step by step.</p>
        {question && <GuidedPractice key={lesson.id} item={{ lessonId: lesson.id, itemId: "01", question: question.question, options: question.options.map(({ text, feedback }) => ({ text, feedback })), correctIndex: question.options.findIndex(option => option.correct) }} />}
        {practice && <DecisionList decisions={practice.decisions} />}
        {practice?.ordering && <div className="clas-decisions"><h3>What would you check first?</h3><OrderingQuestion ordering={practice.ordering} /></div>}
      </section> },
      { id: "tab-use-at-work", label: "Use it at work", content: <>
        <section aria-labelledby="apply"><h2 id="apply">Bring it into your work</h2><p>{lesson.practice.reflection}</p>
          <WorkingNote moduleId={lesson.id} title={lesson.title} prompt={lesson.practice.reflection} allModuleIds={ids} />
          {workbook}
          <p><a href="/practice/clas">Open the existing CLAS planning worksheet</a></p>
          {!next && <ImprovementPlan curriculumTitle={CLAS.title} modules={CLAS.modules.map(module => ({ id: module.id, title: module.title, prompt: module.practice.reflection }))} />}
        </section>
        <section><h2>Your next step</h2>
          <MarkComplete id={lesson.id} ids={ids} />
          <nav aria-label="Lesson sequence">
            {previous && <a href={`${BASE}/${previous.id}`}>Previous: {previous.title}</a>}
            {next ? <a href={`${BASE}/${next.id}`}>Next: {next.title}</a> : <a href={BASE}>Return to the curriculum overview</a>}
          </nav>
        </section>
      </> },
      { id: "tab-full-lesson", label: "Full lesson text", content: <section aria-labelledby="transcript">
        <h2 id="transcript">Read the full lesson</h2>
        {lesson.sections.map(section => <section key={section.title}><h3>{section.title}</h3>{section.paragraphs.flatMap(text => sentenceGroups(String(text))).map((paragraph, n) => <p key={n}>{paragraph}</p>)}</section>)}
      </section> },
      { id: "tab-sources", label: "Sources", content: <section>
        <h2>Sources and further guidance</h2>
        <ul>{SOURCES.map(([href, text]) => <li key={href}><a href={href} target="_blank" rel="noreferrer">{text}</a></li>)}</ul>
        <p>Use the current procedures applicable to your role and program when taking action.</p>
      </section> },
    ]} />
  </div>;
}
