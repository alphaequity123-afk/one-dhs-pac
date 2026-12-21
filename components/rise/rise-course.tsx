"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { WhereThisFits } from "@/components/where-this-fits";
import Link from "next/link";
import "./rise.css";
import type { RiseBlock, RiseSource } from "@/lib/rise/types";
import { courseSummary, lessonParts, lessonState, openParts, withLessonDone, withPartOpen, withVisit, LESSON_STATE_WORDS, type RiseProgress } from "@/lib/rise/progress";
import { useRiseProgress } from "./use-progress";
import { Block, useClosed } from "./blocks";
import { RiseSources } from "./static-blocks";
import type { RichLinks } from "./rich";
import type { RiseNavCourse } from "@/lib/rise/page";

/**
 * Rise-style course pages in the program's own look (owner direction 2026-12-20). A course has a cover with its
 * lesson list; a lesson is one scrolling page of blocks, with continue gates that open the next part.
 * Completion is said in words. Nothing about a learner leaves the browser.
 */
export type { RiseNavCourse, RiseNavLesson } from "@/lib/rise/page";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const tracked = (course: RiseNavCourse) => course.lessons.filter(lesson => lesson.tracked).map(lesson => lesson.id);
const minutes = (count: number) => `${count} ${count === 1 ? "minute" : "minutes"}`;

function LessonList({ course, progress, current, detail = false }: { course: RiseNavCourse; progress: RiseProgress; current?: string; detail?: boolean }) {
  return <ol className="rise-lessons">{course.lessons.map((lesson, index) => <li key={lesson.id}>
    <Link href={lesson.href} aria-current={lesson.id === current ? "page" : undefined}>
      <span className="rise-lessons-title"><span className="rise-lessons-n">{index + 1}.</span> {lesson.title}</span>
      <span className="rise-state" data-state={lesson.tracked ? lessonState(progress, lesson.id) : "reading"}>{lesson.tracked ? LESSON_STATE_WORDS[lessonState(progress, lesson.id)] : "Reading"}</span>
    </Link>
    {detail && lesson.summary ? <p className="rise-lessons-sum">{lesson.summary}</p> : null}
    {detail && lesson.interactiveHref ? <p className="rise-lessons-sum"><Link href={lesson.interactiveHref}>Open the interactive lesson</Link></p> : null}
  </li>)}</ol>;
}

function progressWords(done: number, total: number, percent: number) {
  return `${done} of ${total} ${total === 1 ? "lesson" : "lessons"} done (${percent}%)`;
}

/* ---------- Course cover: the lesson list, where the learner is, and one button to start or carry on ---------- */
export function RiseCourseOverview({ course }: { course: RiseNavCourse }) {
  const { progress } = useRiseProgress(course.slug);
  const ids = tracked(course);
  const summary = courseSummary(progress, ids);
  const next = course.lessons.find(lesson => lesson.id === summary.resume) ?? course.lessons[0];
  const total = course.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0);
  if (!next) return null;
  const action = summary.state === "started" ? "Resume course" : summary.state === "finished" ? "Review course" : "Start course";
  return <section className="rise rise-cover" aria-labelledby="rise-lessons-h">
    <div className="rise-cover-top">
      <div>
        <h2 id="rise-lessons-h">Lessons</h2>
        <p className="rise-meta">{course.lessons.length} {course.lessons.length === 1 ? "lesson" : "lessons"}{total ? `, about ${minutes(total)}` : ""}</p>
        <p className="rise-progress" role="status">{summary.state === "finished" ? `Course done. ${progressWords(summary.done, summary.total, summary.percent)}.` : summary.state === "started" ? `${progressWords(summary.done, summary.total, summary.percent)}.` : "Not started."}</p>
      </div>
      <p className="rise-cover-action"><Link className="rise-pill" href={next.href}>{action}</Link>{summary.state === "started" ? <span className="rise-meta">Next: {next.title}</span> : null}</p>
    </div>
    <nav aria-label="Lessons in this course"><LessonList course={course} progress={progress} detail /></nav>
    <p className="rise-meta rise-private">Your place in this course is kept in this browser only. No one else can see it.</p>
  </section>;
}

/* ---------- Lesson ---------- */
/** One part of a lesson. A part behind a continue gate is closed, yet "find in page" can still reach it; progress then follows. */
function Part({ index, closed, found, children }: { index: number; closed: boolean; found: () => void; children: ReactNode }) {
  const ref = useClosed<HTMLDivElement>(closed, found);
  return <div ref={ref} className={`rise-part${closed ? " rise-closed" : ""}`} id={`rise-part-${index}`}>{children}</div>;
}

export function RiseLessonView({ course, lessonId, blocks, sources = [], links, format = "interactive" }: {
  course: RiseNavCourse; lessonId: string; blocks: RiseBlock[]; sources?: RiseSource[]; links?: RichLinks; format?: "interactive" | "reading";
}) {
  const { progress, update, ready } = useRiseProgress(course.slug);
  const parts = useMemo(() => lessonParts(blocks), [blocks]);
  const index = course.lessons.findIndex(lesson => lesson.id === lessonId);
  const lesson = course.lessons[index];
  const previous = course.lessons[index - 1];
  const next = course.lessons[index + 1];
  const shown = openParts(progress, lessonId, parts.length);
  const allOpen = shown >= parts.length;
  const summary = courseSummary(progress, tracked(course));
  const done = lessonState(progress, lessonId) === "done";
  const root = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDetailsElement>(null);
  const reveal = useRef<number | null>(null);
  const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Opening the lesson makes it the place to resume. On a phone the lesson list starts closed, above the lesson.
  useEffect(() => { update(current => withVisit(current, lessonId)); }, [update, lessonId]);
  useEffect(() => { if (list.current && window.matchMedia("(max-width: 900px)").matches) list.current.open = false; }, []);

  // Coming back to a lesson part-way through: open to where the learner was and bring that part into view.
  const resumed = useRef(false);
  useBrowserLayoutEffect(() => {
    if (!ready || resumed.current) return;
    resumed.current = true;
    if (shown > 1 && !done && window.scrollY < 120) root.current?.querySelector<HTMLElement>(`#rise-part-${shown - 1}`)?.scrollIntoView({ block: "start" });
  }, [ready, shown, done]);

  // After a continue gate: focus moves to the first heading of the part it opened.
  useEffect(() => {
    if (reveal.current === null) return;
    const part = root.current?.querySelector<HTMLElement>(`#rise-part-${reveal.current}`);
    reveal.current = null;
    if (!part) return;
    const target = part.querySelector<HTMLElement>("h2, h3, h4") ?? part;
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" });
  }, [shown]);

  // The lesson is done when its end comes into view with every part open. No score is involved.
  useEffect(() => {
    const node = end.current;
    if (!ready || !allOpen || done || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) update(current => withLessonDone(current, lessonId, parts.length)); });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ready, allOpen, done, update, lessonId, parts.length]);

  const open = (part: number) => { reveal.current = part; update(current => withPartOpen(current, lessonId, part)); };
  const finish = () => update(current => withLessonDone(current, lessonId, parts.length));
  const endRef = useClosed<HTMLDivElement>(!allOpen, () => update(current => withPartOpen(current, lessonId, parts.length - 1)));

  return <div className="rise rise-shell" ref={root} data-format={format}>
    {/* Without scripts nothing can open a gate, so the whole lesson is shown. */}
    <noscript><style>{".rise-closed{display:block!important}.rise-continue{display:none!important}"}</style></noscript>
    <nav className="rise-side" aria-label="Lessons in this course">
      <p className="rise-side-course"><Link href={course.href}>{course.title}</Link></p>
      <p className="rise-side-prog">{progressWords(summary.done, summary.total, summary.percent)}</p>
      <div className="rise-side-bar" aria-hidden="true"><i style={{ width: `${summary.percent}%` }} /></div>
      <details className="rise-side-list" ref={list} open>
        <summary>Lesson list</summary>
        <LessonList course={course} progress={progress} current={lessonId} />
      </details>
    </nav>
    <div className="rise-main">
      <p className="rise-count">Lesson {index + 1} of {course.lessons.length}{lesson?.minutes ? `, about ${minutes(lesson.minutes)}` : ""}{format === "reading" ? ", reading" : ""}</p>
      {parts.map((part, p) => <Part key={p} index={p} closed={p >= shown} found={() => update(current => withPartOpen(current, lessonId, p))}>
        {part.map((block, i) => <Block key={`${p}-${i}`} block={block} links={links} format={format} />)}
      </Part>)}
      {!allOpen ? <div className="rise-continue">
        <p className="rise-meta">Part {shown} of {parts.length}</p>
        <button type="button" onClick={() => open(shown)}>Continue</button>
      </div> : null}
      <div className={`rise-end${allOpen ? "" : " rise-closed"}`} id="rise-end" ref={endRef}>
        <RiseSources sources={sources} />
        <div ref={end} className="rise-end-mark" />
        <p className="rise-done" role="status">{done ? "Lesson done. Your place is kept in this browser only." : ""}</p>
        {next ? null : <WhereThisFits place="course-end" />}
        <nav className="rise-next" aria-label="Previous and next lesson">
          <p className="rise-next-count">Lesson {index + 1} of {course.lessons.length}</p>
          <div className="rise-next-links">
            {previous ? <Link className="rise-prev" href={previous.href}><span className="rise-label">Previous lesson</span>{previous.title}</Link> : <Link className="rise-prev" href={course.href}><span className="rise-label">Course</span>{course.title}</Link>}
            {next ? <Link className="rise-fwd" href={next.href} onClick={finish}><span className="rise-label">Next: lesson {index + 2}</span>{next.title}</Link>
              : <Link className="rise-fwd" href={course.href} onClick={finish}><span className="rise-label">End of the course</span>Back to the course page</Link>}
          </div>
        </nav>
      </div>
    </div>
  </div>;
}
