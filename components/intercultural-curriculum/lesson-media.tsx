"use client";
import { useRef, useState } from "react";
import type { LessonMedia, TranscriptSection } from "@/lib/intercultural-curriculum/curriculum";

/**
 * The lesson video with captions, chapters and the complete transcript (moved from the original application's
 * components/intercultural-lesson-video.tsx). The transcript is in the page as sent, inside a closed disclosure.
 */
export function InterculturalLessonVideo({ id, title, media, transcript }: { id: string; title: string; media: LessonMedia; transcript: TranscriptSection[] }) {
  const video = useRef<HTMLVideoElement>(null);
  const pendingSeek = useRef<number | null>(null);
  const [message, setMessage] = useState("");
  return <div className="intercultural-media-panel" role="group" aria-label="Video explainer"><section aria-labelledby={`watch-${id}`}>
    <h2 id={`watch-${id}`}>Watch and work through the lesson</h2>
    <video ref={video} controls preload="metadata" playsInline poster={media.poster} aria-label={title}
      onLoadedMetadata={() => { if (video.current && pendingSeek.current !== null) { video.current.currentTime = pendingSeek.current; pendingSeek.current = null; } }}
      onError={() => setMessage("This video could not be loaded. You can read its complete transcript below.")}
      onPlay={event => document.querySelectorAll<HTMLMediaElement>("audio,video").forEach(other => { if (other !== event.currentTarget) other.pause(); })}>
      <source src={media.video} type="video/mp4" />
      <track kind="captions" src={media.captions} srcLang="en" label="English" default />
      Your browser cannot play this video. The full transcript is below.
    </video>
    <p role="status">{message}</p>
    <a href={media.video}>Open the video</a>{" | "}<a href={media.captions}>Download captions</a>
    <details><summary>Go to a chapter</summary><ol>{media.chapters.map((chapter, index) => <li key={`${index}-${chapter.title}`}>
      <button type="button" onClick={() => {
        const element = video.current;
        if (!element) return;
        if (element.readyState < 1) { pendingSeek.current = chapter.start; element.load(); } else element.currentTime = chapter.start;
        element.focus();
      }}>{chapter.title}</button>
    </li>)}</ol></details>
    <details><summary>Read the complete transcript for {title}</summary>{transcript.map(section => <section key={section.title}><h3>{section.title}</h3><p>{section.text}</p></section>)}</details>
  </section></div>;
}
