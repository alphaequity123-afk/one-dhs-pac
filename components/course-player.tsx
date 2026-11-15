"use client";
import { useEffect, useRef, useState } from "react";
import { chapterAt, formatTime, seekTo, spokenTime } from "@/lib/media/player";
import type { MediaPart } from "@/lib/media/manifest";

export type PlayerPart = MediaPart & { title: string };

/**
 * Video for one or more course parts, with chapters that seek the recording and a Listen only choice that plays the audio
 * from the same recording. Plain text controls only. Nothing about what a person watches is stored or sent anywhere.
 */
export function CoursePlayer({ parts }: { parts: PlayerPart[] }) {
  const [selected, setSelected] = useState(parts[0]?.part);
  const part = parts.find(p => p.part === selected) ?? parts[0];
  if (!part) return null;
  return <section className="player-block" aria-label="Course video">
    <PartPlayer key={part.part} part={part} />
    {/* The part choice sits below the video so the video itself stays directly under the title. */}
    {parts.length > 1 ? <div className="part-choice" role="group" aria-label="Choose a part">
      {parts.map(p => <button type="button" key={p.part} className="choice" aria-pressed={p.part === part.part} onClick={() => setSelected(p.part)}>
        Part {p.part}: {p.title}
      </button>)}
    </div> : null}
  </section>;
}

function PartPlayer({ part }: { part: PlayerPart }) {
  const [mode, setMode] = useState<"video" | "audio">("video");
  const [current, setCurrent] = useState(0);
  const media = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  // When switching between watching and listening, pick up where the other recording was.
  const carry = useRef<{ time: number; playing: boolean } | null>(null);
  const crossOrigin = /^https:/.test(part.captions) ? "anonymous" as const : undefined;

  useEffect(() => {
    const el = media.current;
    if (!el || mode !== "video") return;
    // Captions are on by default. The default attribute covers most browsers; this covers the rest.
    const show = () => { for (const track of Array.from(el.textTracks ?? [])) if (track.kind === "captions") { track.mode = "showing"; break; } };
    show();
    el.addEventListener("loadedmetadata", show, { once: true });
    return () => el.removeEventListener("loadedmetadata", show);
  }, [mode]);

  const switchTo = (next: "video" | "audio") => {
    if (next === mode) return;
    const el = media.current;
    carry.current = el ? { time: el.currentTime, playing: !el.paused } : null;
    setMode(next);
  };
  const resume = () => {
    const el = media.current, from = carry.current;
    carry.current = null;
    if (!el || !from) return;
    if (from.playing) seekTo(el, from.time); else el.currentTime = from.time;
  };
  const onTime = () => { const el = media.current; if (el) setCurrent(chapterAt(part.chapters, el.currentTime)); };
  const goTo = (index: number) => { setCurrent(index); seekTo(media.current, part.chapters[index].start); };

  return <div className="player">
    <div className="player-media">
      {mode === "video"
        ? <video ref={media} controls preload="metadata" playsInline poster={part.poster} crossOrigin={crossOrigin} onTimeUpdate={onTime} onSeeked={onTime} onLoadedMetadata={resume}>
            <source src={part.video} type="video/mp4" />
            <track kind="captions" src={part.captions} srcLang="en" label="English captions" default />
            Your browser cannot play this video. The transcript is on this page.
          </video>
        : <audio ref={media} controls preload="metadata" onTimeUpdate={onTime} onSeeked={onTime} onLoadedMetadata={resume}>
            <source src={part.audio} type="audio/mpeg" />
            Your browser cannot play this audio. The transcript is on this page.
          </audio>}
      <div className="listen-choice" role="group" aria-label="Watch or listen">
        <button type="button" className="choice" aria-pressed={mode === "video"} onClick={() => switchTo("video")}>Watch with captions</button>
        <button type="button" className="choice" aria-pressed={mode === "audio"} onClick={() => switchTo("audio")}>Listen only</button>
      </div>
    </div>
    <nav className="chapters" aria-label={`Chapters in part ${part.part}`}>
      <h2 className="chapters-title">Chapters</h2>
      <ol>
        {part.chapters.map((chapter, i) => <li key={`${chapter.start}-${chapter.title}`}>
          <button type="button" className={i === current ? "chapter is-current" : "chapter"} aria-current={i === current ? "true" : undefined} onClick={() => goTo(i)}>
            <span className="chapter-time" aria-hidden="true">{formatTime(chapter.start)}</span>
            <span className="chapter-title">{chapter.title}</span>
            <span className="skip">, starts at {spokenTime(chapter.start)}</span>
          </button>
        </li>)}
      </ol>
    </nav>
  </div>;
}
