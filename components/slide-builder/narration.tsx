"use client";

/**
 * The Narration tab, for the slide and for each of its panels: the script (the exact words of the recording, and the
 * slide's transcript), the recording, captions made from the script or imported from WebVTT or SRT, each caption cue
 * with keyboard controls to play it and set its start, the "checked against the recording" mark, and a note on
 * sounds other than speech.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { WORDS } from "@/lib/slides/builder-words";
import { clockTime, splitSentences, writeVtt, type Cue } from "@/lib/slides/captions";
import { captionsToCheck } from "@/lib/slides/checks";
import { mediaNames } from "@/lib/slides/draft";
import type { Added, SlideHost } from "@/lib/slides/host";
import type { MediaItem, Narration } from "@/lib/slides/schema";
import type { EditorApi } from "./context";
import { CheckField, NumberField, Problem, SelectField, TextField } from "./fields";

const N = WORDS.narration;
const tenths = (seconds: number) => `${clockTime(seconds)}.${Math.floor((seconds * 10) % 10)}`;
const round = (seconds: number) => Math.round(seconds * 1000) / 1000;

export function NarrationTab({ api }: { api: EditorApi }) {
  const { slide, change, narrationTarget: target, setNarrationTarget: setTarget } = api;
  const panel = slide.panels.find(entry => entry.id === target) ?? null;
  const narration = panel ? panel.narration : slide.narration;
  const at = { slide: slide.id, ...(panel ? { panel: panel.id } : {}) };
  return <div>
    <h3>{N.heading}</h3>
    <p className="sb-help">{N.lead}</p>
    {slide.panels.length ? <SelectField label={N.target} value={panel ? panel.id : ""}
      options={[{ value: "", label: N.slide }, ...slide.panels.map(entry => ({ value: entry.id, label: N.panel(entry.name) }))]}
      onChoose={id => { setTarget(id); return null; }} /> : null}
    {narration ? <NarrationFields key={`${slide.id}:${target}`} api={api} narration={narration} at={at} />
      : <>
        <p>{N.none}</p>
        <button type="button" className="sb-button is-primary" onClick={() => change({ do: "narration", ...at, script: WORDS.starter.script })}>{N.add}</button>
      </>}
    <ToCheck api={api} onOpen={panel => setTarget(panel ?? "")} />
  </div>;
}

/** Every narration in the course whose captions are not yet marked as checked, each opening its slide. */
function ToCheck({ api, onOpen }: { api: EditorApi; onOpen: (panel?: string) => void }) {
  const headingId = useId();
  const list = captionsToCheck(api.course);
  return <>
    <h4 id={headingId}>{N.toCheck}</h4>
    {list.length ? <>
      <p className="sb-help">{N.toCheckLead}</p>
      <ul className="sb-plain-list" aria-labelledby={headingId}>
        {list.map(item => <li key={`${item.slide}:${item.panel ?? ""}`}>
          <button type="button" className="sb-link-button" onClick={() => { api.openSlide(item.slide); onOpen(item.panel); }}>{item.words}</button>
        </li>)}
      </ul>
    </> : <p>{N.toCheckNone}</p>}
  </>;
}

type At = { slide: string; panel?: string };

function NarrationFields({ api, narration, at }: { api: EditorApi; narration: Narration; at: At }) {
  const { course, change, typed, done, announce, host, media } = api;
  const audio = useRef<HTMLAudioElement>(null);
  const [audioProblem, setAudioProblem] = useState<string | null>(null);
  const audioProblemId = useId();
  const recordings = course.media.filter(item => item.kind === "audio"), names = useMemo(() => mediaNames(course), [course]);
  const recording = course.media.find(item => item.id === narration.media);
  const captions = course.media.find(item => item.id === narration.captions);
  const sentences = splitSentences(narration.script).length;
  const key = `${at.slide}:${at.panel ?? ""}`;

  return <>
    <TextField label={N.script} value={narration.script} multiline rows={6} required field="script" help={`${N.scriptHelp} ${N.sentences(sentences)}.`}
      onType={script => typed({ do: "narration", ...at, script }, `script:${key}`)} onDone={done} />

    <fieldset className="sb-group">
      <legend>{N.recording}</legend>
      <SelectField label={N.recording} value={recording?.id ?? ""} help={media.adding === "window" ? N.recordingHelpChoose : N.recordingHelp} field="recording"
        options={[{ value: "", label: N.noRecording }, ...recordings.map(item => ({ value: item.id, label: names.get(item.id)! }))]}
        onChoose={media => change({ do: "narration", ...at, media: media || null })} />
      {recording ? <>
        <p>{recording.seconds ? N.length(clockTime(recording.seconds)) : N.lengthUnknown}</p>
        {/* The owner's own check of the recording; learners hear it in the player with captions. */}
        <audio ref={audio} controls preload="metadata" src={media.address(recording.src ?? "")} aria-label={N.listen} className="sb-audio"
          aria-describedby={audioProblem ? audioProblemId : undefined}
          onError={() => { setAudioProblem(N.notLoaded); announce(N.notLoaded); }} onLoadedMetadata={() => setAudioProblem(null)} />
        <Problem id={audioProblemId} text={audioProblem} />
      </> : null}
      {media.adding ? <UploadRecording api={api} at={at} /> : null}
    </fieldset>

    <fieldset className="sb-group">
      <legend>{N.captions}</legend>
      {!captions ? <p>{N.noCaptions}</p> : null}
      <div className="sb-row">
        <button type="button" className="sb-button" data-field="captions" onClick={() => change({ do: "captions-from-script", ...at })}>{N.makeCaptions}</button>
      </div>
      <p className="sb-help">{N.makeHelp}</p>
      <ImportCaptions api={api} at={at} />
      {captions ? <CheckField label={N.checked} help={N.checkedHelp} checked={Boolean(narration.captionsChecked)} field="captions-checked"
        onToggle={checked => change({ do: "narration", ...at, captionsChecked: checked })} /> : null}
      {captions?.cues ? <>
        <div className="sb-row">
          <button type="button" className="sb-button" onClick={() => { void download(host, captions, captions.cues!, announce); }}>{N.exportCaptions}</button>
        </div>
        <CueList api={api} at={at} cues={captions.cues} audio={audio} hasRecording={Boolean(recording)} announce={announce} />
      </> : captions ? <p className="sb-help">{N.inFile}</p> : null}
    </fieldset>

    <TextField label={N.note} value={narration.note ?? ""} multiline rows={2} help={N.noteHelp}
      onType={note => typed({ do: "narration", ...at, note: note.trim() ? note : null }, `note:${key}`)} onDone={done} />
    <button type="button" className="sb-button" onClick={() => change({ do: "remove-narration", ...at })}>{N.remove}</button>
  </>;
}

/** Saves the captions as a WebVTT file on the owner's computer, through the host. */
async function download(host: SlideHost, item: MediaItem, cues: Cue[], announce: (text: string) => void) {
  const name = `${(item.title ?? "captions").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "captions"}.vtt`;
  const saved = await host.save(name, "text/vtt", () => writeVtt(cues));
  if (!saved.saved && saved.why === "failed") announce(WORDS.publish.fileNotSaved(saved.problem));
}

function ImportCaptions({ api, at }: { api: EditorApi; at: At }) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [problem, setProblem] = useState<string | null>(null);
  const bring = async () => {
    const file = input.current?.files?.[0];
    if (!file) { setProblem(WORDS.uploads.noFile); api.announce(WORDS.uploads.noFile); return; }
    const text = await file.text();
    const tried = api.change({ do: "import-captions", ...at, text });
    setProblem(tried);
    if (!tried && input.current) input.current.value = "";
  };
  return <div className="sb-field">
    <label htmlFor={id}>{N.importCaptions}</label>
    <input ref={input} id={id} type="file" accept=".vtt,.srt,text/vtt" aria-describedby={`${id}-help${problem ? ` ${id}-problem` : ""}`} />
    <p className="sb-help" id={`${id}-help`}>{N.importHelp}</p>
    <div className="sb-row"><button type="button" className="sb-button" onClick={() => { void bring(); }}>{N.importButton}</button></div>
    <Problem id={`${id}-problem`} text={problem} />
  </div>;
}

function UploadRecording({ api, at }: { api: EditorApi; at: At }) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The uploaded file, until it is in the course media and the narration can use it.
  const [pending, setPending] = useState("");
  const { course, change, media } = api;
  const choosing = media.adding === "window";
  useEffect(() => {
    if (!pending) return;
    const item = course.media.find(entry => entry.src === pending);
    if (!item) return;
    setPending("");
    change({ do: "narration", ...at, media: item.id });
  }, [pending, course, change, at]);
  /** Adds a recording of the owner's own: the one chosen in the field, or one chosen in the host's own window. */
  const send = async () => {
    const file = choosing ? null : input.current?.files?.[0] ?? null;
    if (!choosing && !file) { setProblem(WORDS.uploads.noFile); api.announce(WORDS.uploads.noFile); return; }
    setBusy(true); setProblem(null);
    try {
      let result: Added;
      try { result = await media.add(file, ["audio"]); } catch { result = { ok: false, why: "refused", problems: [WORDS.uploads.failed] }; }
      if (!result.ok) {
        if (result.why === "canceled") return;
        const text = result.problems.join(" ") || WORDS.uploads.failed;
        setProblem(text); api.announce(text);
        return;
      }
      const item = result.item;
      if (item.kind !== "audio") { setProblem(WORDS.uploads.refusedType); api.announce(WORDS.uploads.refusedType); return; }
      const tried = course.media.some(entry => entry.src === item.src) ? null : change({ do: "add-media", item });
      if (tried) { setProblem(tried); return; }
      setPending(item.src ?? "");
      if (input.current) input.current.value = "";
    } finally {
      setBusy(false);
    }
  };
  if (choosing) {
    // The host opens the system's own window: the page never holds the recording or learns where it was.
    return <div className="sb-field">
      <div className="sb-row"><button type="button" className="sb-button" data-choose-recording="" aria-disabled={busy || undefined} aria-describedby={problem ? `${id}-problem` : undefined}
        onClick={() => { if (!busy) void send(); }}>{busy ? N.choosing : N.choose}</button></div>
      <Problem id={`${id}-problem`} text={problem} />
    </div>;
  }
  return <div className="sb-field">
    <label htmlFor={id}>{N.upload}</label>
    <input ref={input} id={id} type="file" accept=".mp3,.m4a,audio/mpeg,audio/mp4" aria-describedby={problem ? `${id}-problem` : undefined} />
    <div className="sb-row"><button type="button" className="sb-button" aria-disabled={busy || undefined} onClick={() => { if (!busy) void send(); }}>{busy ? WORDS.media.uploading : N.uploadButton}</button></div>
    <Problem id={`${id}-problem`} text={problem} />
  </div>;
}

/**
 * The caption cues as a list of groups. Each cue's start and end are number fields; "Play cue" plays the recording
 * from the cue's start to its end; "Set start to now" takes the recording's current time; the two nudges move the
 * start by a tenth of a second. Everything works with the keyboard.
 */
function CueList({ api, at, cues, audio, hasRecording, announce }: {
  api: EditorApi; at: At; cues: Cue[]; audio: React.RefObject<HTMLAudioElement | null>; hasRecording: boolean; announce: (text: string) => void;
}) {
  const { change, typed, done } = api;
  const headingId = useId(), helpId = useId();
  const stopAt = useRef<number | null>(null);
  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    const stop = () => { if (stopAt.current !== null && player.currentTime >= stopAt.current) { player.pause(); stopAt.current = null; } };
    player.addEventListener("timeupdate", stop);
    return () => player.removeEventListener("timeupdate", stop);
  }, [audio, hasRecording]);
  const play = (cue: Cue) => {
    const player = audio.current;
    if (!player) { announce(N.needsRecording); return; }
    player.currentTime = cue.start;
    stopAt.current = cue.end;
    void player.play().catch(() => announce(WORDS.uploads.failed));
  };
  const key = `${at.slide}:${at.panel ?? ""}`;
  return <>
    <h4 id={headingId}>{N.cues}</h4>
    {!hasRecording ? <p className="sb-help" id={helpId}>{N.needsRecording}</p> : null}
    <ol className="sb-cues" aria-labelledby={headingId}>
      {cues.map((cue, index) => <li key={index}>
        <fieldset className="sb-group sb-cue">
          <legend>{N.cue(index + 1, tenths(cue.start), tenths(cue.end))}</legend>
          <div className="sb-grid4">
            <NumberField decimal label={N.start} value={cue.start} onCommit={start => change({ do: "edit-cue", ...at, index, start })} />
            <NumberField decimal label={N.end} value={cue.end} onCommit={end => change({ do: "edit-cue", ...at, index, end })} />
          </div>
          <TextField label={N.words} value={cue.text} multiline rows={2} onType={text => typed({ do: "edit-cue", ...at, index, text }, `cue:${key}:${index}`)} onDone={done} />
          <div className="sb-row">
            <button type="button" className="sb-button sb-small" aria-disabled={!hasRecording || undefined} aria-describedby={!hasRecording ? helpId : undefined}
              onClick={() => (hasRecording ? play(cue) : announce(N.needsRecording))}>{N.play}</button>
            <button type="button" className="sb-button sb-small" aria-disabled={!hasRecording || undefined} aria-describedby={!hasRecording ? helpId : undefined}
              onClick={() => (hasRecording && audio.current ? change({ do: "edit-cue", ...at, index, start: round(audio.current.currentTime) }) : announce(N.needsRecording))}>{N.setStart}</button>
            <button type="button" className="sb-button sb-small" onClick={() => change({ do: "edit-cue", ...at, index, start: round(Math.max(0, cue.start - 0.1)) })}>{N.earlier}</button>
            <button type="button" className="sb-button sb-small" onClick={() => change({ do: "edit-cue", ...at, index, start: round(cue.start + 0.1) })}>{N.later}</button>
          </div>
        </fieldset>
      </li>)}
    </ol>
  </>;
}
