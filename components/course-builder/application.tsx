"use client";

/**
 * What belongs to Course Builder as an application on a person's own computer, rather than to a course: where courses
 * are kept, moving them to another folder, and About. The words and the choices are here; the folder itself is reached
 * through the host (lib/courses/builder/host.ts).
 */
import type { MovePlan } from "@/lib/courses/builder/host";
import { Panel } from "./dialogs";

export type Folder = { path: string; usual: boolean };
export type About = { name: string; version: string; parts: string[] };

const count = (n: number) => n === 1 ? "1 course" : `${n} courses`;

/** Where courses are kept. Moving them is asked about first, and says what was done after. */
export function WherePanel({ open, where, plan, status, canMove, onOpenFolder, onChoose, onMove, onUse, onForget, onClose }: {
  open: boolean; where: Folder | null; plan: MovePlan | null; status: string; canMove: boolean;
  onOpenFolder: () => void; onChoose: () => void; onMove: () => void; onUse: () => void; onForget: () => void; onClose: () => void;
}) {
  return <Panel open={open} title="Where courses are kept" id="cb-where-title" onClose={onClose} status={status} first="#cb-where-title">
    <p>Your courses are ordinary files in this folder on your computer{where?.usual ? ", inside your Documents folder" : ""}:</p>
    <p className="cb-path" id="cb-where-path">{where?.path ?? "…"}</p>
    <p className="cb-help">Each course has a folder of its own under Courses, with its kept versions and the photographs, recordings and documents you added. What you publish goes under Published. Nothing is sent anywhere.</p>
    <div className="cb-row">
      <button type="button" className="cb-small" onClick={onOpenFolder}>Open the courses folder</button>
      {canMove && !plan ? <button type="button" className="cb-small" onClick={onChoose}>Move the courses to another place</button> : null}
    </div>
    {!canMove ? <p className="cb-help">To move the courses to another place, close the open course first.</p> : null}
    {plan ? <section aria-labelledby="cb-move-title">
      <h3 id="cb-move-title">{plan.problem ? "That folder cannot be used" : plan.there ? "That folder already holds courses" : "Move the courses?"}</h3>
      <dl className="cb-move">
        <dt>Kept now in</dt><dd className="cb-path">{plan.from}</dd>
        <dt>The folder you chose</dt><dd className="cb-path">{plan.to}</dd>
      </dl>
      {plan.problem ? <p>{plan.problem}</p> : plan.there
        ? <p>It holds {count(plan.there)}. Course Builder can keep courses there from now on, showing those courses. Nothing is moved: {plan.courses ? `your ${count(plan.courses)} kept now` : "the folder used now"} will stay where {plan.courses === 1 ? "it is" : "they are"}, and you can come back to {plan.courses === 1 ? "it" : "them"} by choosing that folder again.</p>
        : <p>{plan.courses ? `Your ${count(plan.courses)}, with ${plan.courses === 1 ? "its" : "their"} versions and files, and everything you have published,` : "Everything in the courses folder"} will be copied to the folder you chose. Each file is checked after it is copied. Only then are the old copies removed. If anything goes wrong, your courses stay where they are.</p>}
      <div className="cb-row">
        {!plan.problem && !plan.there ? <button type="button" className="cb-small cb-strong" onClick={onMove}>Move the courses there</button> : null}
        {!plan.problem && plan.there ? <button type="button" className="cb-small cb-strong" onClick={onUse}>Keep courses in that folder</button> : null}
        <button type="button" className="cb-small" onClick={onChoose}>Choose a different folder</button>
        <button type="button" className="cb-small" onClick={onForget}>Leave the courses where they are</button>
      </div>
    </section> : null}
  </Panel>;
}

/** About: the application's name and version. */
export function AboutPanel({ about, onClose }: { about: About | null; onClose: () => void }) {
  return <Panel open={Boolean(about)} title={`About ${about?.name ?? "Course Builder"}`} id="cb-about-title" onClose={onClose} first="#cb-about-title">
    <p><strong>{about?.name}</strong>, version {about?.version}</p>
    <p>Write a course on your own computer, and publish it as a web copy and a TrainLink file (SCORM 1.2). Courses are kept as files in your courses folder. Course Builder works without an internet connection and sends nothing anywhere.</p>
    {about?.parts.length ? <p className="cb-help">Built with {about.parts.join(", ")}.</p> : null}
  </Panel>;
}
