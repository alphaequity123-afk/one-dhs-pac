"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import walkthrough from "@/data/program-walkthrough-dsd.json";
import { formatTime, spokenTime } from "@/lib/media/player";
import { CaptionsBelow } from "@/components/captions-below";

/**
 * The One DSD program walkthrough (owner, 2026-12-07): Gary Banks introduces each part of the site in ten short
 * chapters. The video, its chapter list and the written version below all come from the same data, so a chapter's
 * talking points and "Go to" pages match what is said in the recording.
 */
export function ProgramWalkthrough() {
  const player = useRef<HTMLVideoElement>(null);
  const pendingSeek = useRef<number | null>(null);
  const [message, setMessage] = useState("");
  const media = walkthrough.media;
  async function playFrom(start: number, title: string) {
    const video = player.current;
    if (!video) return;
    try {
      if (video.readyState < 1) { pendingSeek.current = start; video.load(); }
      else { pendingSeek.current = null; video.currentTime = start; }
      await video.play(); setMessage(`Playing ${title}.`);
    }
    catch { setMessage(`Ready at ${title}. Use the video’s Play control to begin, or read the written walkthrough below.`); }
  }
  return <article className="program-walkthrough">
    <h2>After this walkthrough, you can:</h2>
    <ul>
      <li>Find where each part of One DSD People, Access and Culture lives.</li>
      <li>Pick a first tool that fits the work on your desk this week.</li>
      <li>Go straight to the guide, checklist or course each chapter names.</li>
    </ul>
    <p id="walkthrough-help">The walkthrough runs about four minutes in ten short chapters. Use the video controls to pause, adjust volume, hide or show captions, or view fullscreen. Every chapter is also written out below, with links to the pages it mentions.</p>
    <video ref={player} controls playsInline preload="none" width={1600} height={900} poster={`${media}/poster.png`}
      style={{ width: "100%", height: "auto", background: "#003865" }} aria-label="One DSD People, Access and Culture program walkthrough"
      aria-describedby="walkthrough-help"
      onLoadedMetadata={() => { if (player.current && pendingSeek.current !== null) { player.current.currentTime = pendingSeek.current; pendingSeek.current = null; } }}
      onError={() => setMessage("The video could not be loaded. You can read the written walkthrough below or try loading the page again.")}>
      <source src={`${media}/video.mp4`} type="video/mp4" />
      <track kind="captions" srcLang="en" label="English" src={`${media}/captions.vtt`} default />
      Your browser cannot play this video. Read the written walkthrough below.
    </video>
    <CaptionsBelow media={player} label="Program walkthrough" />
    <p role="status" aria-live="polite">{message}</p>
    <nav aria-label="Walkthrough chapters"><h2>Choose a chapter</h2><ol className="walkthrough-chapters">
      {walkthrough.chapters.map(c => <li key={c.number}><button type="button" className="tool" onClick={() => void playFrom(c.start, c.title)}
        aria-label={`Chapter ${c.number}, ${c.title}, starts at ${spokenTime(c.start)}`}>{c.title} ({formatTime(c.start)})</button></li>)}
    </ol></nav>
    <section aria-labelledby="walkthrough-written">
      <h2 id="walkthrough-written">The walkthrough, written out</h2>
      {walkthrough.chapters.map(c => <section key={c.number} aria-labelledby={`walkthrough-chapter-${c.number}`} className="walkthrough-chapter">
        <h3 id={`walkthrough-chapter-${c.number}`}>Chapter {c.number}: {c.title}</h3>
        <ul>{c.points.map(p => <li key={p.title}><strong>{p.title}.</strong> {p.detail}</li>)}</ul>
        <p>{c.narration}</p>
        <p className="walkthrough-goto"><strong>Go to:</strong> {c.links.map((l, i) => <span key={l.href + l.label}>{i ? " · " : ""}<Link href={l.href}>{l.label}</Link></span>)}</p>
        <button type="button" className="tool" onClick={() => void playFrom(c.start, c.title)} aria-label={`Play chapter ${c.number}, ${c.title}, from ${spokenTime(c.start)}`}>Play this chapter ({formatTime(c.start)})</button>
      </section>)}
    </section>
    <p><a href={`${media}/transcript.txt`} download>Download the transcript (plain text)</a> · <a href={`${media}/captions.vtt`} download>Download the English caption file (VTT)</a></p>
  </article>;
}
