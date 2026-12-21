"use client";
import { useState, type SyntheticEvent } from "react";
import type { EquityVideo as Video } from "@/lib/equity-toolkit/media";

/** One equity video with captions and a transcript link. Playing it pauses any other recording on the page. */
export function EquityVideo({ video }: { video: Video }) {
  const [error, setError] = useState("");
  function playOne(event: SyntheticEvent<HTMLVideoElement>) {
    const current = event.currentTarget;
    current.ownerDocument.querySelectorAll<HTMLMediaElement>("audio, video").forEach(media => { if (media !== current) media.pause(); });
  }
  return <div className="equity-video">
    <video controls playsInline preload="metadata" poster={video.poster} aria-label={`${video.title} video with captions`} onPlay={playOne}
      onError={() => setError("The video didn’t load. You can read the transcript or reload the page to try again.")}>
      <source src={video.src} type="video/mp4" />
      <track kind="captions" src={video.captions} srcLang="en" label="English" />
    </video>
    <p role="status" className="meta">{error}</p>
    <p className="meta">{video.runtime} · <a href={video.transcript}>Read the transcript</a> · <a href={video.captions}>Download the captions</a></p>
  </div>;
}
