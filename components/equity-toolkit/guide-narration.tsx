"use client";

import { useEffect, useRef, useState, type Dispatch } from "react";
import dialogue from "../../lib/equity-toolkit/reminder-dialogue.json";
import kellyTiming from "../../lib/equity-toolkit/kelly-timing.json";
import { currentCue, type Cue, type GuideEvent, type GuideState } from "../../lib/equity-toolkit/reminder-guide";
import styles from "./reminder-guide.module.css";

const mediaPath = "/learning-media/toolkit-reminders/v1/";
const timings: Record<Cue, number[]> = { ...kellyTiming, gary: [0, 2.35, 4.48, 7.59] };

const transcriptLabels: Record<Cue, string> = {
  intro: "The proposed change", gary: "Whose voice matters?", choice: "The second response", result: "What changes",
  evidence: "Check the evidence", evidenceA: "Delivery records", evidenceB: "Staff input", evidenceC: "Records and conversations",
  compare: "Compare two approaches", optionA: "Texts only", optionB: "Mail only", optionC: "Offer a choice",
  apply: "One household preference", reflection: "Example response", finish: "Apply it at work",
};

export function GuideTranscript() {
  return <details className={styles.transcript}>
    <summary>Full transcript, including all responses</summary>
    {(Object.keys(transcriptLabels) as Cue[]).map(id => <div key={id}>
      <h4>{transcriptLabels[id]}</h4>
      <p><strong>{id === "gary" ? "Gary Banks" : "Kelly"}</strong> · {dialogue[id].join(" ")}</p>
    </div>)}
  </details>;
}

export function GuideNarration({ state, send }: { state: GuideState; send: Dispatch<GuideEvent> }) {
  const player = useRef<HTMLVideoElement>(null);
  const cue = currentCue(state);
  const { playback, step, frame } = state;
  const isGary = cue === "gary";
  const playing = playback === "playing";
  const paused = playback === "paused";
  const textOnly = playback === "ready" || playback === "error";
  const [caption, setCaption] = useState<{ cue: Cue; index: number }>();
  const active = playing || paused ? (caption?.cue === cue ? caption.index : 0) : -1;

  // Reuse a single inline player across speakers. No media is requested until
  // the user opts in. Each play attempt owns its listeners and can be cancelled.
  useEffect(() => {
    const media = player.current;
    if (!media) return;
    if (!playing) {
      media.pause();
      if (!paused && media.hasAttribute("src")) {
        media.removeAttribute("src");
        media.load();
      }
      return;
    }
    let cancelled = false;
    const fail = () => { if (!cancelled) send({ type: "error", cue }); };
    const ended = () => { if (media.ended) send({ type: "ended", cue }); };
    const sync = () => {
      const index = timings[cue].reduce((n, start, i) => media.currentTime >= start ? i : n, 0);
      setCaption(previous => previous?.cue === cue && previous.index === index ? previous : { cue, index });
    };
    const pause = () => send({ type: "pause" });
    const container = media.closest("details");
    const checkVisibility = () => {
      if (document.hidden || (container && !container.open)) pause();
    };
    const src = mediaPath + cue + (cue === "gary" ? ".mp4" : ".mp3");
    if (media.getAttribute("src") !== src) media.src = src;
    media.addEventListener("timeupdate", sync);
    media.addEventListener("ended", ended);
    media.addEventListener("error", fail);
    document.addEventListener("visibilitychange", checkVisibility);
    window.addEventListener("pagehide", pause);
    container?.addEventListener("toggle", checkVisibility);
    media.play().catch(fail);
    return () => {
      cancelled = true;
      media.removeEventListener("timeupdate", sync);
      media.removeEventListener("ended", ended);
      media.removeEventListener("error", fail);
      document.removeEventListener("visibilitychange", checkVisibility);
      window.removeEventListener("pagehide", pause);
      container?.removeEventListener("toggle", checkVisibility);
      media.pause();
    };
  }, [cue, playing, paused, send]);

  const label = playing ? "Pause" : paused ? "Resume" : playback === "error" ? "Retry audio"
    : playback === "ended" ? "Replay audio" : cue === "intro" ? "Play demonstration" : "Play narration";

  return <>
    <div className={styles.speaker} data-speaker={isGary ? "gary" : "kelly"}>
      <video ref={player} playsInline preload="none" disablePictureInPicture
        poster={isGary ? mediaPath + "gary.jpg" : undefined} aria-label="Gary Banks, equity consultant, AI avatar"
        hidden={!isGary}>
        {isGary && <track kind="captions" srcLang="en" label="English" src={mediaPath + "gary.vtt"} />}
      </video>
      {!isGary && <img src="/images/learning-guides/C3.upscaled-4k.webp" alt="" width="84" height="96" />}
      <div className={styles.identity}>
        <strong>{isGary ? "Gary Banks" : "Kelly"}</strong>
        <span>{isGary ? "Equity consultant · AI avatar" : "Your instructor"}</span>
      </div>
    </div>
    <div className={styles.controls}>
      <button className={styles.primary} type="button" onClick={() => send({ type: playing ? "pause" : "play" })}>{label}</button>
      {!textOnly && <button type="button" onClick={() => send({ type: "silent" })}>Text only</button>}
    </div>
    {playback === "error" && <p role="alert">Playback stopped. Read the lines below to continue or retry audio.</p>}
    <p className={styles.captions} aria-live="off">
      {dialogue[cue].map((line, i) => <span key={i} data-active={active === i || undefined}>{line} </span>)}
    </p>
    {step === 0 && <div className={styles.controls}>
      {frame > 0 && <button type="button" onClick={() => send({ type:"back" })}>Back</button>}
      {frame < 3 ? <button type="button" onClick={() => send({ type:"advance" })}>Next step</button>
        : <button type="button" onClick={() => send({ type:"replay" })}>Replay demonstration</button>}
    </div>}
  </>;
}
