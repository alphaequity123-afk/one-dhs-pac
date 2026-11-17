"use client";
import { useRef } from "react";
import chapters from "@/data/one-dhs-workflows-chapters.json";
export function FullTutorial() {
  const player = useRef<HTMLVideoElement>(null);
  return <article id="complete-orientation" style={{ marginBlock: "2.5rem", scrollMarginTop: "1rem" }}>
      <h3>Using One DHS in your work: three guided scenarios</h3>
      <p>Follow a supervisor, an analyst, and a public-service employee as they use Ask, Learn and Practice. The fictional examples include time to prepare your own notes.</p>
      <video ref={player} controls playsInline preload="none" width={1280} height={720} poster="/guide-videos/one-dhs-workflows.png" style={{ width: "100%", height: "auto", background: "#003865" }} aria-label="Using One DHS in your work: complete narrated tutorial">
        <source src="/guide-videos/one-dhs-workflows.mp4" type="video/mp4" />
        <track kind="captions" srcLang="en" label="English" src="/guide-videos/one-dhs-workflows.vtt" />
        <a href="/guide-videos/one-dhs-workflows.mp4">Open the video</a>
      </video>
      <nav aria-label="Tutorial chapters"><p>Choose a chapter:</p><ul>{chapters.map(c => <li key={c.title}><button type="button" className="tool" onClick={() => { if (player.current) { player.current.currentTime = c.start; void player.current.play(); } }}>{c.title} ({Math.floor(c.start / 60)}:{String(Math.floor(c.start % 60)).padStart(2, "0")})</button></li>)}</ul></nav>
      <p><a href="/guide-videos/one-dhs-workflows.txt" download>Download the full transcript</a></p>
    </article>;
}
