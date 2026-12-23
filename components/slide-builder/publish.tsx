"use client";

/**
 * The Publish dialog. The check comes first: items that stop publishing keep the Publish button from working, and
 * nothing else does. Publishing keeps the saved course as the next numbered version, which never changes. Each version
 * then offers what the host has for it (lib/slides/host.ts): its web copy and its TrainLink file (SCORM 1.2), as links
 * to download or as files the host saves, and, on the website, "Show in One DSD", which puts it at an address
 * learners open; the owner can stop showing it at any time. Where the host writes a version's files into a folder on
 * the person's computer as it publishes, the dialog says which files, where they are and what each is for.
 */
import { useCallback, useEffect, useId, useState } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { PACKAGE_WARNING_BYTES, type CheckItem } from "@/lib/slides/checks";
import type { PackageKind, Published, PublishedFolder, PublishedVersion as Version, SlidePublishing } from "@/lib/slides/host";
import { CheckList } from "./check";
import { Dialog } from "./fields";
import type { Saving } from "./saver";

const P = WORDS.publish;

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export function PublishDialog({ open, onClose, publishing, items, measuring, bytes, saveFirst, onGo, announce }: {
  open: boolean; onClose: () => void;
  /** The open course's published versions, from the host. */
  publishing: SlidePublishing;
  items: CheckItem[]; measuring: boolean; bytes: number;
  /** Keeps any changes, then answers that the course is kept, or why it is not. */
  saveFirst: () => Promise<Saving>;
  onGo: (item: CheckItem) => void; announce: (text: string) => void;
}) {
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [unread, setUnread] = useState(false);
  // Where the version published just now was written, and anything to know about its files.
  const [written, setWritten] = useState<{ number: number; folder?: PublishedFolder; notes: string[] } | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const [busy, setBusy] = useState<"saving" | "publishing" | null>(null);
  const [message, setMessage] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const statusId = useId(), versionsId = useId();
  const stops = items.filter(item => item.stops);

  const load = useCallback(async () => {
    try {
      const body = await publishing.versions();
      setVersions(body.versions);
      setShown(body.shown);
      setUnread(false);
    } catch { setVersions(null); setUnread(true); }
  }, [publishing]);
  useEffect(() => { if (open) { setMessage(""); setProblems([]); setWritten(null); void load(); } }, [open, load]);

  const say = (text: string) => { setMessage(text); announce(text); };

  const publish = async () => {
    if (busy || stops.length || measuring) return;
    setProblems([]);
    setWritten(null);
    setBusy("saving");
    const saving = await saveFirst();
    if (!("kept" in saving)) { setBusy(null); say(saving.problem); return; }
    setBusy("publishing");
    try {
      let body: Published;
      try { body = await publishing.publish(); } catch { body = { ok: false, why: "failed", problems: [] }; }
      if (!body.ok) {
        setProblems(body.problems);
        if (body.why === "not-written") { setVersions(body.versions); setUnread(false); say(P.notWritten(body.version.number)); return; }
        // Where reasons come with it, the same try would be refused again: they say what there is to do.
        say(body.why === "not-kept" ? P.notSaved : body.problems.length ? P.refused : P.failed);
        return;
      }
      setVersions(body.versions);
      setUnread(false);
      if (body.folder || body.notes?.length) setWritten({ number: body.version.number, folder: body.folder, notes: body.notes ?? [] });
      say(body.renumbered ? `${P.published(body.version.number)} ${P.renumbered(body.renumbered)}` : P.published(body.version.number));
    } finally {
      setBusy(null);
    }
  };

  const openFolder = async (folder: PublishedFolder) => {
    try {
      const done = await folder.open();
      if (!done.ok) say(done.problem);
    } catch { say(P.folderNotOpened); }
  };

  const showing = publishing.showing;
  const showVersion = async (number: number | null) => {
    if (!showing) return;
    const was = shown;
    try {
      const body = await showing.set(number);
      if (!body.ok) { say(body.problem); return; }
      setShown(body.shown);
      say(number === null ? P.stopped : P.shownNow(number));
      // The button pressed goes away: focus goes to the one that undoes it.
      window.setTimeout(() => {
        const next = document.querySelector<HTMLElement>(number === null ? `[data-show="${was}"]` : "[data-stop-showing]");
        next?.focus();
      }, 30);
    } catch { say(P.failed); }
  };

  // A version's packages: links to download where the host serves them at addresses, buttons where the host saves them.
  const packages = publishing.packages;
  const fileName = (version: Version, kind: PackageKind) => `${version.slug}-${kind}.zip`;
  const savePackage = async (version: Version, kind: PackageKind) => {
    if (!packages || !("save" in packages)) return;
    try {
      const saved = await packages.save(version.number, kind);
      if (saved.saved) say(P.fileSaved(fileName(version, kind)));
      else if (saved.why === "failed") say(P.fileNotSaved(saved.problem));
    } catch { say(P.failed); }
  };
  const packageLink = (version: Version, kind: PackageKind, words: string) => !packages ? null
    : "address" in packages ? <a className="sb-button" href={packages.address(version.number, kind)} download data-download={kind === "web" ? "web" : "scorm"}>{words}</a>
    : <button type="button" className="sb-button" data-download={kind === "web" ? "web" : "scorm"} onClick={() => { void savePackage(version, kind); }}>{words}</button>;

  const shownVersion = showing ? versions?.find(version => version.number === shown) : undefined;
  return <Dialog open={open} title={P.title} onClose={onClose} describedBy={statusId} live={false}>
    <div className="sb-publish">
      <p className="sb-help">{P.checkLead}</p>
      <div id={statusId} role="status">
        <p data-publish-status>{busy === "saving" ? P.saving : busy === "publishing" ? P.publishing
          : message || (measuring ? WORDS.check.measuring : stops.length ? P.blocked(stops.length) : `${P.ready} ${P.advice(items.length)}`)}</p>
        {problems.length ? <ul className="sb-problem">{problems.map((problem, index) => <li key={index}>{problem}</li>)}</ul> : null}
      </div>
      {written ? <div className="sb-written" data-published-folder="">
        {written.folder ? <>
          <p>{P.folder(written.number)}</p>
          <p className="sb-where">{written.folder.where}</p>
          <ul className="sb-plain-list">{written.folder.files.map((file, index) => <li key={index}><strong>{file.name}</strong> {file.use}</li>)}</ul>
        </> : null}
        {written.notes.map((note, index) => <p key={index}>{note}</p>)}
        {written.folder ? <div className="sb-row"><button type="button" className="sb-button" data-open-folder="" onClick={() => { void openFolder(written.folder!); }}>{P.openFolder}</button></div> : null}
      </div> : null}
      {!measuring ? <CheckList items={items} onGo={item => { onClose(); onGo(item); }} adviceOpen={false} /> : null}
      {bytes > PACKAGE_WARNING_BYTES ? <p className="sb-warning" data-size-warning>{P.large(Math.round(bytes / 1e6))}</p> : null}
      <div className="sb-row">
        <button type="button" className="sb-button is-primary" data-publish aria-disabled={Boolean(busy || stops.length || measuring) || undefined}
          aria-describedby={statusId} onClick={() => { void publish(); }}>{P.button}</button>
        <button type="button" className="sb-button" onClick={onClose}>{P.close}</button>
      </div>

      <h3 id={versionsId}>{P.versions}</h3>
      {showing ? <p>{shownVersion ? P.showing(shownVersion.number) : P.notShowing}</p> : null}
      {showing && shownVersion ? <p>{P.address}: <a href={showing.address(shownVersion.slug)} data-shown-link>{showing.address(shownVersion.slug)}</a></p> : null}
      {showing && shownVersion ? <div className="sb-row"><button type="button" className="sb-button" data-stop-showing onClick={() => { void showVersion(null); }}>{P.stopShowing}</button></div> : null}
      {unread ? <p className="sb-problem">{P.versionsFailed}</p> : versions && !versions.length ? <p>{P.none}</p> : null}
      {versions?.length ? <>
        {packages ? <p className="sb-help">{P.downloadHelp}</p> : null}
        <ol className="sb-plain-list sb-versions" aria-labelledby={versionsId} reversed>
          {versions.map(version => <li key={version.number} data-version={version.number}>
            <p>{P.version(version.number, version.slides, when(version.createdAt))}</p>
            {packages || (showing && shown !== version.number) ? <div className="sb-row">
              {packageLink(version, "web", P.web(version.number))}
              {packageLink(version, "scorm12", P.scorm(version.number))}
              {showing && shown !== version.number ? <button type="button" className="sb-button" data-show={version.number} onClick={() => { void showVersion(version.number); }}>{P.show(version.number)}</button> : null}
            </div> : null}
          </li>)}
        </ol>
      </> : null}
    </div>
  </Dialog>;
}
