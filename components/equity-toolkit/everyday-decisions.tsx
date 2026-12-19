'use client';
import { useWorkspaceStorage, type WorkspaceStorage } from "@/components/use-workspace-storage";
import { focusCourseItem, useCourseSection, useRecordingPosition } from "@/components/course-flow";
import Link from "next/link";

import { useEffect, useRef, useState, type ReactNode } from 'react';
import data from '@/data/equity-toolkit/everyday-decisions.json';
import { hasReadyMedia, validCompleted, workbookText, type Curriculum, type Resource } from '@/lib/equity-toolkit/everyday-decisions';
import './everyday-decisions.css';
import { sentenceGroups } from "@/lib/equity-toolkit/paragraphs";

const curriculum = data as unknown as Curriculum;
const base = '/learn/equity-toolkit/curriculum';
const progressKey = 'one-dsd-equity-everyday-learning-progress-v1'; // Same key as the original app, so progress carries over.

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ResourceList({ resources }: { resources: Resource[] }) {
  if (!resources.length) return null;
  return <ul>{resources.map(resource => <li key={`${resource.href}-${resource.title}`}>
    <a href={resource.href}>{resource.title}</a>{resource.description && <p>{resource.description}</p>}
  </li>)}</ul>;
}

/**
 * Moved from the original One DSD app on 2026-12-07. Lesson videos are still served by that app (/learning/...).
 * `downloads` is the page's "Download or share" panel; it follows the lesson video so the video sits right under the title. */
export default function EquityDecisionsCurriculum(props: { lessonId?: string; downloads?: ReactNode }) {
  const storage = useWorkspaceStorage("local");
  return <CurriculumPage key={storage.mode} {...props} storage={storage} />;
}

function CurriculumPage({ lessonId, downloads, storage }: { lessonId?: string; downloads?: ReactNode; storage: WorkspaceStorage }) {
  const [completed, setCompleted] = useState<string[]>([]);
  const [answer, setAnswer] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [storageMessage, setStorageMessage] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const index = curriculum.modules.findIndex(module => module.id === lessonId);
  const lesson = curriculum.modules[index];
  const recording = useRecordingPosition(1, video, "Lesson video");
  const sections = ["practice", "apply", "transcript"] as const;
  const labels = ["Try a decision", "Bring it into your work", "Read the full lesson"];
  const save = useCourseSection(2, pos => {
    if (!lesson || pos.length !== 1 || !Number.isInteger(pos[0]) || !sections[pos[0]]) return;
    focusCourseItem(document.getElementById(sections[pos[0]]), "start");
    save(pos, labels[pos[0]]);
  });

  useEffect(() => {
    try {
      // Progress is browser-only and must be restored after server hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCompleted(validCompleted(JSON.parse(storage.getItem(progressKey) || '[]'), curriculum.modules));
    } catch {
      setStorageMessage('You can still use every lesson. This browser won’t keep your place when you leave.');
    }
  }, [storage]);

  function complete() {
    if (!lesson) return;
    const next = [...new Set([...completed, lesson.id])];
    setCompleted(next);
    try {
      storage.setItem(progressKey, JSON.stringify(next));
      setStorageMessage(storage.shared ? 'Marked complete for this visit. Your progress won’t be saved when you leave.' : 'Marked complete on this browser.');
    } catch {
      setStorageMessage('You’ve finished this part. This browser can keep your place only for this visit.');
    }
  }
  const downloadCompanion = () => download('equity-decisions-working-notes.txt', workbookText(curriculum));

  return <div className="equity-decisions-study">
    <nav aria-label="Equity learning">
      <Link prefetch={false} href="/learn/equity-toolkit">Equity Analysis Toolkit</Link>
      {lesson && <a href={base}>Learning overview</a>}
    </nav>
    <header>
      <h1>{lesson ? lesson.title : curriculum.title}</h1>
      <p className="equity-decisions-lede">{lesson ? lesson.deliverable : 'Follow one decision from the first question through a practical next step and a plan to learn what happened.'}</p>
    </header>
    {!lesson ? <>
      <section aria-labelledby="start">
        <h2 id="start">Which decision would you like to think through?</h2>
        <p>Bring a question from your work or try the example in the lesson. You can listen, read along and consider what you’d do next.</p>
        <p>Taking part is voluntary. You can work privately without sharing personal experiences. Please leave names, case details and confidential information out of your notes.</p>
        <p>The learning supports your work. Follow applicable policy and review requirements, and consult the people or areas responsible when a decision needs their approval. A quick check does not replace a full analysis when one is required.</p>
        <a className="equity-decisions-primary" href={`${base}/01`}>Start the learning</a>{' '}
        <button type="button" onClick={downloadCompanion}>Download the companion working notes</button>
      </section>
      <ol className="equity-decisions-path">{curriculum.modules.map(module => <li key={module.id}>
        <a href={`${base}/${module.id}`}><span>Part {Number(module.id)}</span><h2>{module.title}</h2></a>
        <p>{module.deliverable}</p>
        {hasReadyMedia(module) && <p>Video: about {Math.ceil(module.durationSeconds! / 60)} minutes, plus time for your own practice.</p>}
        {completed.includes(module.id) && <p>{storage.shared ? "Marked complete for this visit." : "Marked complete on this browser."}</p>}
      </li>)}</ol>
      <section><h2>Use this learning with the tools</h2>
        <p>Start with the decision and use the resources that fit your work. Check current requirements and carry open questions to the person or area responsible.</p>
        <ResourceList resources={curriculum.sources || []}/>
      </section>
    </> : <>
      <p>Part {index + 1} of {curriculum.modules.length}{hasReadyMedia(lesson) ? ` · Video: about ${Math.ceil(lesson.durationSeconds! / 60)} minutes` : ''}</p>
      {hasReadyMedia(lesson) && <div className="media-panel"><section aria-labelledby="watch">
        <h2 id="watch">Watch and work through the lesson</h2>
        <video ref={video} {...recording} onPlay={event => document.querySelectorAll<HTMLMediaElement>('audio,video').forEach(other => { if (other !== event.currentTarget) other.pause(); })} controls preload="metadata" playsInline poster={lesson.poster} aria-label={lesson.title}>
          <source src={lesson.video} type="video/mp4"/>
          <track kind="captions" src={lesson.captions} srcLang="en" label="English" default/>
          Your browser cannot play this video. The full transcript is below.
        </video>
        <a href="#transcript">Read the full lesson</a> · <a href={lesson.video}>Open the video</a> · <a href={lesson.captions}>Download captions</a>
        <details><summary>Go to a chapter</summary><ol>{lesson.chapters!.map(chapter => <li key={chapter.title}>
          <button type="button" onClick={() => { if (video.current) { video.current.currentTime = chapter.start; video.current.focus(); } }}>{chapter.title}</button>
        </li>)}</ol></details>
      </section></div>}
      {downloads}
      <section><h2>{lesson.example.title}</h2><p>{lesson.example.situation}</p>
        <details><summary>Work through the example</summary><p>{lesson.example.response}</p><p>{lesson.example.reason}</p></details>
      </section>
      <section aria-labelledby="practice" onFocus={() => save([0], labels[0])}><h2 id="practice" tabIndex={-1}>Try a decision</h2>
        <fieldset><legend>{lesson.practice.question}</legend>{lesson.practice.options.map((option, number) => <label key={number}>
          <input type="radio" name="decision" checked={answer === number} onChange={() => setAnswer(number)}/><span>{option.text}</span>
        </label>)}</fieldset>
        <div className="equity-decisions-feedback" aria-live="polite">{answer !== null && <>
          <p>{lesson.practice.options[answer].feedback}</p><p>You can try another response and see what might change.</p>
        </>}</div>
      </section>
      <section aria-labelledby="apply" onFocus={() => save([1], labels[1])}><h2 id="apply" tabIndex={-1}>Bring it into your work</h2>
        {lesson.practice.artifact && <p>{lesson.practice.artifact}</p>}
        <p>{lesson.practice.reflection}</p>
        <label htmlFor="reflection">What would you like to remember?</label>
        <textarea id="reflection" rows={6} value={notes} onChange={event => setNotes(event.target.value)} aria-describedby="note-privacy"/>
        <p id="note-privacy">This note is not sent or automatically saved. Download it if you want to keep a copy. Do not include names, case details, health or personnel information, or other confidential information.</p>
        <button type="button" onClick={() => download(`equity-decisions-part-${lesson.id}-notes.txt`, `${lesson.title}\n\n${lesson.practice.reflection}\n\n${notes}`)}>Download my note</button>{' '}
        <button type="button" onClick={downloadCompanion}>Download the full working-notes companion</button>
      </section>
      {lesson.resources && lesson.resources.length > 0 && <details className="course-more-item"><summary><h2>Resources for this part</h2></summary><ResourceList resources={lesson.resources}/></details>}
      <section aria-labelledby="transcript" onFocus={() => save([2], labels[2])}><h2 id="transcript" tabIndex={-1}>Read the full lesson</h2>{lesson.sections.map(section => <section key={section.title}>
        <h3>{section.title}</h3>{section.paragraphs.flatMap(text=>sentenceGroups(String(text))).map((paragraph,number)=><p key={number}>{paragraph}</p>)}
      </section>)}</section>
      <details className="course-more-item"><summary><h2>Your next step</h2></summary>
        <button type="button" onClick={complete}>{completed.includes(lesson.id) ? 'Marked complete' : 'Mark this lesson complete'}</button>
        <p role="status">{storageMessage}</p><nav aria-label="Lesson sequence">
          {index > 0 && <a href={`${base}/${curriculum.modules[index - 1].id}`}>Previous: {curriculum.modules[index - 1].title}</a>}
          {index < curriculum.modules.length - 1 ? <a href={`${base}/${curriculum.modules[index + 1].id}`}>Next: {curriculum.modules[index + 1].title}</a> : <a href={base}>Return to the learning overview</a>}
        </nav>
      </details>
      {curriculum.sources && curriculum.sources.length > 0 && <details className="course-more-item"><summary><h2>Sources and further guidance</h2></summary><ResourceList resources={curriculum.sources}/></details>}
    </>}
  </div>;
}
