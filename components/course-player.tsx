"use client";
import { resumeRecording, useCourseSection } from "@/components/course-flow";
import { useEffect, useId, useRef, useState } from "react";
import { chapterAt, formatTime, seekTo, spokenTime } from "@/lib/media/player";
import type { MediaPart } from "@/lib/media/manifest";
import { CaptionsBelow } from "@/components/captions-below";

export type PlayerPart = MediaPart & { title: string };

/**
 * Video for one or more course parts, with chapters that seek the recording and a Listen choice that plays the audio
 * from the same recording. A saved place can reopen the selected recording without starting it.
 */
export function CoursePlayer({ parts, section = 1 }: { parts: PlayerPart[]; section?: number }) {
  const [selected, setSelected] = useState({ part: parts[0]?.part, audio: false, second: 0, restore: 0 });
  const part = parts.find(p => p.part === selected.part) ?? parts[0];
  const save = useCourseSection(section, pos => {
    const [number, mode, second] = pos;
    const found = parts.find(p => p.part === number);
    if (!found || pos.length !== 3 || (mode !== 0 && mode !== 1) || !Number.isInteger(second) || second < 0 || second > 86400) return;
    setSelected(old => ({ part: number, audio: mode === 1, second, restore: old.restore + 1 }));
    remember(found, mode === 1, second);
  });
  function remember(item: PlayerPart, audio: boolean, second: number) {
    const chapter = item.chapters[chapterAt(item.chapters, second)];
    const label = section > 1 ? "About this version" : `Part ${item.part} · ${chapter?.title ?? item.title}`;
    save([item.part, audio ? 1 : 0, second], `${formatTime(second)} · ${label}`);
  }
  if (!part) return null;
  return <section className="player-block" aria-label={`${part.title}: course media`}>
    <PartPlayer key={`${part.part}-${selected.restore}`} part={part} audio={selected.audio}
      start={selected.restore ? selected.second : null} remember={(audio, second) => remember(part, audio, second)} />
    {/* The part choice sits below the video so the video itself stays directly under the title. */}
    {parts.length > 1 ? <div className="part-choice" role="group" aria-label={`${part.title}: choose a course part`}>
      {parts.map(p => <button type="button" key={p.part} className="choice" aria-pressed={p.part === part.part} onClick={() => {
        if (part.part === p.part) return;
        setSelected({ part: p.part, audio: false, second: 0, restore: 0 });
        remember(p, false, 0);
      }}>
        Part {p.part}: {p.title}
      </button>)}
    </div> : null}
  </section>;
}

function PartPlayer({ part, audio, start, remember }: {
  part: PlayerPart; audio: boolean; start: number | null; remember: (audio: boolean, second: number) => void;
}) {
  const [mode, setMode] = useState<"video" | "audio">(audio ? "audio" : "video");
  const [current, setCurrent] = useState(chapterAt(part.chapters, start ?? 0));
  const [message, setMessage] = useState("");
  const helpId = useId();
  const media = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const pendingChapter = useRef<number | null>(null);
  const previous = useRef(start ?? -1);
  useEffect(() => {
    if (start !== null && media.current) resumeRecording(media.current, start);
  }, [start]);
  // When switching between watching and listening, pick up where the other recording was.
  const carry = useRef<{ time: number; playing: boolean } | null>(null);
  const crossOrigin = /^https:/.test(part.captions) ? "anonymous" as const : undefined;

  const switchTo = (next: "video" | "audio") => {
    if (next === mode) return;
    const el = media.current;
    carry.current = el ? { time: el.currentTime, playing: !el.paused } : null;
    remember(next === "audio", Math.floor(el?.currentTime ?? 0));
    setMode(next);
    setMessage(next === "audio" ? "Audio version selected." : "Video version selected. Captions appear under the video.");
  };
  const resume = () => {
    const el = media.current, from = carry.current;
    carry.current = null;
    if (el && pendingChapter.current !== null) { seekTo(el, pendingChapter.current); pendingChapter.current = null; return; }
    if (!el || !from) return;
    if (from.playing) seekTo(el, from.time); else el.currentTime = from.time;
  };
  const onTime = (event: React.SyntheticEvent<HTMLMediaElement>) => {
    const el = event.currentTarget;
    if (el !== media.current || el.readyState < 1 || carry.current || pendingChapter.current !== null) return;
    setCurrent(chapterAt(part.chapters, el.currentTime));
    const second = Math.floor(el.currentTime);
    if (event.type === "timeupdate" && (second === 0 || Math.abs(second - previous.current) < 5)) return;
    previous.current = second;
    remember(mode === "audio", second);
  };
  const goTo = (index: number) => { remember(mode === "audio", Math.ceil(part.chapters[index].start)); setCurrent(index); if (media.current && media.current.readyState < 1) { pendingChapter.current = part.chapters[index].start; media.current.load(); } else seekTo(media.current, part.chapters[index].start); setMessage(`Selected ${part.chapters[index].title}, starting at ${spokenTime(part.chapters[index].start)}.`); };

  return <div className="player">
    <div className="player-media">
      {mode === "video"
        ? <video ref={media} controls controlsList="nodownload" aria-label={`${part.title}: video`} aria-describedby={helpId} onError={() => setMessage("The video could not be loaded. Open the transcript below or try Listen.")} preload="metadata" playsInline poster={part.poster} crossOrigin={crossOrigin} onTimeUpdate={onTime} onSeeked={onTime} onPause={onTime} onLoadedMetadata={resume}>
            <source src={part.video} type="video/mp4" />
            <track kind="captions" src={part.captions} srcLang="en" label="English captions" default />
            Your browser cannot play this video. The transcript is on this page.
          </video>
        : <audio ref={media} controls controlsList="nodownload" aria-label={`${part.title}: audio`} aria-describedby={helpId} onError={() => setMessage("The audio could not be loaded. Open the transcript below or try Watch.")} preload="metadata" onTimeUpdate={onTime} onSeeked={onTime} onPause={onTime} onLoadedMetadata={resume}>
            <source src={part.audio} type="audio/mpeg" />
            Your browser cannot play this audio. The transcript is on this page.
          </audio>}
      {mode === "video" ? <CaptionsBelow media={media} label={part.title} /> : null}
      <p id={helpId} className="meta">Captions appear below the video. You can pause or adjust the volume at any time. <a href={part.transcript}>Read the transcript for {part.title}</a>.</p>
      <p className="meta" role="status" aria-live="polite">{message}</p>
      <div className="listen-choice" role="group" aria-label={`${part.title}: watch or listen`}>
        <button type="button" className="choice" aria-pressed={mode === "video"} onClick={() => switchTo("video")}>Watch</button>
        <button type="button" className="choice" aria-pressed={mode === "audio"} onClick={() => switchTo("audio")}>Listen</button>
      </div>
    </div>
    <nav className="chapters" aria-label={`${part.title}: chapters in part ${part.part}`}>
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
