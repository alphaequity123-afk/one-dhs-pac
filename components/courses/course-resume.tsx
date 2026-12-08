"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { lessonStorageKey, resumeStorageKey } from "@/components/courses/pack-lesson";

/** Start or continue a course, with the number of lessons marked complete. Read only from this browser. */
export function CourseResume({ courseId, lessons }: { courseId: string; lessons: Array<{ id: string; title: string }> }) {
  const [resume, setResume] = useState<string>();
  const [completed, setCompleted] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const id = localStorage.getItem(resumeStorageKey(courseId));
        if (id && lessons.some(lesson => lesson.id === id)) setResume(id);
        setCompleted(lessons.filter(lesson => { try { return JSON.parse(localStorage.getItem(lessonStorageKey(courseId, lesson.id)) ?? "{}").completed === true; } catch { return false; } }).length);
      } catch { /* storage unavailable: start from the first lesson */ }
    });
    return () => { active = false; };
  }, [courseId, lessons]);
  return <div className="course-resume">
    <Link className="button" href={`/courses/${courseId}/${resume ?? lessons[0].id}`}>{resume ? "Continue learning" : "Start learning"}</Link>
    {completed ? <p>{completed} of {lessons.length} lessons complete</p> : null}
  </div>;
}
