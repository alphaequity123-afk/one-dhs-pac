"use client";
import { useRef, useState } from "react";
import introductionData from "@/data/program-introduction.json";
import { type ProgramIntroduction } from "@/lib/program-introduction/types";
import { formatTime, spokenTime } from "@/lib/media/player";
import { CaptionsBelow } from "@/components/captions-below";

const introduction = introductionData as ProgramIntroduction;

/**
 * Mounted only when a recording exists and every segment has a start time, so the chapter list and
 * the written segments below always agree with what is actually said.
 */
export function ProgramIntroductionPlayer() {
  const player = useRef<HTMLVideoElement>(null);
  const pendingSeek = useRef<number | null>(null);
  const [message, setMessage] = useState("");
  const media = introduction.media ?? "";

  async function playFrom(start: number, title: string) {
    const video = player.current;
    if (!video) return;
    try {
      if (video.readyState < 1) { pendingSeek.current = start; video.load(); }
      else { pendingSeek.current = null; video.currentTime = start; }
      await video.play();
      setMessage(`Playing ${title}.`);
    } catch {
      setMessage(`Ready at ${title}. Use the video’s Play control to begin, or read the written introduction below.`);
    }
  }

  return <>
    <video ref={player} controls playsInline preload="none" width={1600} height={900} poster={`${media}/poster.png`}
      style={{ width: "100%", height: "auto", background: "#003865" }}
      aria-label="An introduction to People, Access and Culture" aria-describedby="introduction-help"
      onLoadedMetadata={() => { if (player.current && pendingSeek.current !== null) { player.current.currentTime = pendingSeek.current; pendingSeek.current = null; } }}
      onError={() => setMessage("The video could not be loaded. You can read the written introduction below or try loading the page again.")}>
      <source src={`${media}/video.mp4`} type="video/mp4" />
      <track kind="captions" srcLang="en" label="English" src={`${media}/captions.vtt`} default />
      Your browser cannot play this video. Read the written introduction below.
    </video>
    <CaptionsBelow media={player} label="Introduction" />
    <p role="status" aria-live="polite">{message}</p>
    <nav aria-label="Introduction chapters"><h2>Jump to a segment</h2><ol className="introduction-chapters">
      {introduction.segments.map(s => <li key={s.number}><button type="button" className="tool" onClick={() => void playFrom(s.start ?? 0, s.title)}
        aria-label={`Segment ${s.number}, ${s.title}, starts at ${spokenTime(s.start ?? 0)}`}>{s.title} ({formatTime(s.start ?? 0)})</button></li>)}
    </ol></nav>
    <p><a href={`${media}/transcript.txt`} download>Download the transcript (plain text)</a> · <a href={`${media}/captions.vtt`} download>Download the English caption file (VTT)</a></p>
  </>;
}
