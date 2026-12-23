"use client";

/**
 * Which application a slide course is for, in Course details: One DSD or One DHS. The header of every published copy
 * and the address its links to the application open follow the choice (lib/slides/applications.ts). It is the choice
 * Course Builder offers for a page course, in the same words.
 */
import { useId, useState } from "react";
import { APPLICATIONS, applicationOf, type Application } from "@/lib/slides/applications";
import { WORDS } from "@/lib/slides/builder-words";
import type { EditorApi } from "./context";
import { Problem } from "./fields";

export function CourseApplication({ api }: { api: Pick<EditorApi, "course" | "change"> }) {
  const name = useId();
  const [problem, setProblem] = useState<string | null>(null);
  const chosen = applicationOf(api.course);
  return <fieldset className="sb-group" data-field="course-application" aria-describedby={problem ? `${name}-problem` : undefined}>
    <legend>{WORDS.course.application}</legend>
    {(Object.keys(APPLICATIONS) as Application[]).map(option => {
      const id = `${name}-${option}`;
      return <div className="sb-check" key={option}>
        <input type="radio" id={id} name={name} value={option} checked={chosen === option} aria-describedby={`${id}-help`}
          onChange={() => setProblem(api.change({ do: "course-details", application: option }))} />
        <label htmlFor={id}>{APPLICATIONS[option].name}</label>
        <p className="sb-help" id={`${id}-help`}>{WORDS.course.applicationHelp(APPLICATIONS[option])}</p>
      </div>;
    })}
    <Problem id={`${name}-problem`} text={problem} />
  </fieldset>;
}
