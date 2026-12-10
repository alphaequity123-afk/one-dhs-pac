"use client";

import { useRef, useState } from "react";
import transcript from "@/data/one-dsd-welcome-transcript.json";

export function DsdWelcomeVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [caption, setCaption] = useState("");
  const reset = () => {
    if (video.current) { video.current.pause(); video.current.load(); }
    setCaption(""); setStarted(false);
  };
  const activateCaptions = () => {
    const track = video.current?.textTracks[0];
    if (!track) return;
    track.mode = "hidden";
    track.oncuechange = () => setCaption(Array.from(track.activeCues ?? []).map(cue => (cue as VTTCue).text).join(" "));
  };
  return <div className="dsd-welcome-media pac-fullhero-image">
    <div className="dsd-welcome-bar"><span>Welcome!</span><details><summary>Transcript</summary><div className="dsd-welcome-transcript">{transcript}</div></details></div>
    <div className="dsd-welcome-frame">
      <video ref={video} controls preload="metadata" playsInline poster="/images/home/people-access-culture-hero-team-4k.jpg" aria-label="One DSD welcome video" onLoadedMetadata={activateCaptions} onPlay={() => setStarted(true)} onEnded={reset}>
        <source src="/media/one-dsd-welcome/v1/video.mp4" type="video/mp4" />
        <track src="/captions/one-dsd-welcome.vtt" kind="captions" srcLang="en" label="English" />
      </video>
      <span className="dsd-avatar-label">This is an avatar</span>
      {!started ? <button className="dsd-welcome-play" type="button" aria-label="Play One DSD welcome video" onClick={() => { void video.current?.play(); }}>▶ Play</button> : <button className="dsd-welcome-close" type="button" onClick={reset}>Close video ×</button>}
    </div>
    <div className="dsd-welcome-captions" aria-label="Video captions">{caption}</div>
  </div>;
}
