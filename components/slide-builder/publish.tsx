"use client";

/**
 * The Publish dialog. The check comes first: items that stop publishing keep the Publish button from working, and
 * nothing else does. Publishing keeps the saved course as the next numbered version, which never changes. Each version
 * then offers its web copy, its TrainLink file (SCORM 1.2) and "Show in One DSD", which puts it at
 * /learn/course/<short name>; the owner can stop showing it at any time.
 */
import { useCallback, useEffect, useId, useState } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { PACKAGE_WARNING_BYTES, type CheckItem } from "@/lib/slides/checks";
import { CheckList } from "./check";
import type { Saving } from "./editor";
import { Dialog } from "./fields";

const P = WORDS.publish;

type Version = { number: number; createdAt: string; title: string; slug: string; slides: number };

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export function PublishDialog({ open, onClose, courseId, items, measuring, bytes, saveFirst, onGo, announce }: {
  open: boolean; onClose: () => void; courseId: string; items: CheckItem[]; measuring: boolean; bytes: number;
  /** Saves any changes, then answers the revision the server has, or why it could not. */
  saveFirst: () => Promise<Saving>;
  onGo: (item: CheckItem) => void; announce: (text: string) => void;
}) {
  const base = `/manage/slide-builder/api/courses/${encodeURIComponent(courseId)}`;
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const [busy, setBusy] = useState<"saving" | "publishing" | null>(null);
  const [message, setMessage] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const statusId = useId(), versionsId = useId();
  const stops = items.filter(item => item.stops);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${base}/versions`, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(String(response.status));
      const body = await response.json() as { versions: Version[]; shown: number | null };
      setVersions(body.versions);
      setShown(body.shown);
    } catch { setVersions([]); }
  }, [base]);
  useEffect(() => { if (open) { setMessage(""); setProblems([]); void load(); } }, [open, load]);

  const say = (text: string) => { setMessage(text); announce(text); };

  const publish = async () => {
    if (busy || stops.length || measuring) return;
    setProblems([]);
    setBusy("saving");
    const saving = await saveFirst();
    if (!("revision" in saving)) { setBusy(null); say(saving.problem); return; }
    const revision = saving.revision;
    setBusy("publishing");
    try {
      const response = await fetch(`${base}/versions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ revision }) });
      const body = await response.json().catch(() => ({})) as { version?: Version; versions?: Version[]; problems?: string[]; renumbered?: number };
      if (!response.ok || !body.version) { setProblems(body.problems ?? []); say(response.status === 409 ? P.notSaved : P.failed); return; }
      setVersions(body.versions ?? []);
      say(body.renumbered ? `${P.published(body.version.number)} ${P.renumbered(body.renumbered)}` : P.published(body.version.number));
    } catch {
      say(P.failed);
    } finally {
      setBusy(null);
    }
  };

  const showVersion = async (number: number | null) => {
    const was = shown;
    try {
      const response = await fetch(`${base}/shown`, number === null
        ? { method: "DELETE" }
        : { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ version: number }) });
      const body = await response.json().catch(() => ({})) as { course?: { shownVersion: number | null }; problems?: string[] };
      if (!response.ok || !body.course) { say(body.problems?.[0] ?? P.failed); return; }
      setShown(body.course.shownVersion);
      say(number === null ? P.stopped : P.shownNow(number));
      // The button pressed goes away: focus goes to the one that undoes it.
      window.setTimeout(() => {
        const next = document.querySelector<HTMLElement>(number === null ? `[data-show="${was}"]` : "[data-stop-showing]");
        next?.focus();
      }, 30);
    } catch { say(P.failed); }
  };

  const shownVersion = versions?.find(version => version.number === shown);
  return <Dialog open={open} title={P.title} onClose={onClose} describedBy={statusId} live={false}>
    <div className="sb-publish">
      <p className="sb-help">{P.checkLead}</p>
      <p id={statusId} role="status" data-publish-status>{busy === "saving" ? P.saving : busy === "publishing" ? P.publishing
        : message || (measuring ? WORDS.check.measuring : stops.length ? P.blocked(stops.length) : `${P.ready} ${P.advice(items.length)}`)}</p>
      {problems.length ? <ul className="sb-problem">{problems.map(problem => <li key={problem}>{problem}</li>)}</ul> : null}
      {!measuring ? <CheckList items={items} onGo={item => { onClose(); onGo(item); }} adviceOpen={false} /> : null}
      {bytes > PACKAGE_WARNING_BYTES ? <p className="sb-warning" data-size-warning>{P.large(Math.round(bytes / 1e6))}</p> : null}
      <div className="sb-row">
        <button type="button" className="sb-button is-primary" data-publish aria-disabled={Boolean(busy || stops.length || measuring) || undefined}
          aria-describedby={statusId} onClick={() => { void publish(); }}>{P.button}</button>
        <button type="button" className="sb-button" onClick={onClose}>{P.close}</button>
      </div>

      <h3 id={versionsId}>{P.versions}</h3>
      <p>{shownVersion ? P.showing(shownVersion.number) : P.notShowing}</p>
      {shownVersion ? <p>{P.address}: <a href={`/learn/course/${shownVersion.slug}`} data-shown-link>{`/learn/course/${shownVersion.slug}`}</a></p> : null}
      {shownVersion ? <div className="sb-row"><button type="button" className="sb-button" data-stop-showing onClick={() => { void showVersion(null); }}>{P.stopShowing}</button></div> : null}
      {versions && !versions.length ? <p>{P.none}</p> : null}
      {versions?.length ? <>
        <p className="sb-help">{P.downloadHelp}</p>
        <ol className="sb-plain-list sb-versions" aria-labelledby={versionsId} reversed>
          {versions.map(version => <li key={version.number} data-version={version.number}>
            <p>{P.version(version.number, version.slides, when(version.createdAt))}</p>
            <div className="sb-row">
              <a className="sb-button" href={`${base}/versions/${version.number}/web.zip`} download data-download="web">{P.web(version.number)}</a>
              <a className="sb-button" href={`${base}/versions/${version.number}/scorm12.zip`} download data-download="scorm">{P.scorm(version.number)}</a>
              {shown !== version.number ? <button type="button" className="sb-button" data-show={version.number} onClick={() => { void showVersion(version.number); }}>{P.show(version.number)}</button> : null}
            </div>
          </li>)}
        </ol>
      </> : null}
    </div>
  </Dialog>;
}
