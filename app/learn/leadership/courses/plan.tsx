"use client";
import { useCourseHeading } from "@/components/course-flow";
import { useId } from "react";

/** A short planning space for the learner's own next step. */
export default function Plan({ prompts }: { prompts: string[] }) {
  const id = useId();
  const remember = useCourseHeading(6, id, "Plan your next step");
  return (
    <section className="lo-band" aria-labelledby={id} onFocus={remember}>
      <h2 id={id}>Plan your next step</h2>
      <p className="lo-fine">Use a fictional example or leave out personal and case details. Copy any notes you want to keep before you leave this page.</p>
      {prompts.map((p, i) => (
        <label key={i} className="lo-plan-field">
          <span>{p}</span>
          <textarea rows={2} />
        </label>
      ))}
    </section>
  );
}
