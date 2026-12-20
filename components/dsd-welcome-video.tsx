"use client";

import { useEffect, useRef, useState } from "react";
import transcript from "@/data/one-dsd-welcome-transcript.json";
import { POSTER_LARGE_FROM, POSTER_LARGE_WIDTH, posterUrl } from "@/lib/poster-image";

const STILL = "/images/home/people-access-culture-hero-team-4k.jpg";

export function DsdWelcomeVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const timers = useRef<number[]>([]);
  const playbackGeneration = useRef(0);
  const [started, setStarted] = useState(false);
  const [intro, setIntro] = useState(false);
  const [fading, setFading] = useState(false);
  const [caption, setCaption] = useState("");
  // A phone gets a 1200-pixel still; a screen that can show more asks for the full-size one once the page is open.
  const [poster, setPoster] = useState(posterUrl(STILL));
  useEffect(() => { if (window.innerWidth * window.devicePixelRatio > POSTER_LARGE_FROM) setPoster(posterUrl(STILL, POSTER_LARGE_WIDTH)); }, []);
  const clearTimers = () => { timers.current.forEach(window.clearTimeout); timers.current = []; };
  useEffect(() => () => { timers.current.forEach(window.clearTimeout); }, []);
  const reset = () => {
    playbackGeneration.current++; clearTimers(); setIntro(false); setFading(false);
    if (video.current) { video.current.pause(); video.current.load(); }
    setCaption(""); setStarted(false);
  };
  const begin = () => {
    playbackGeneration.current++; clearTimers(); setIntro(true); setFading(false);
    timers.current.push(window.setTimeout(() => setFading(true), 2000));
    timers.current.push(window.setTimeout(() => {
      void video.current?.play().catch(() => { setIntro(false); setFading(false); });
    }, 2400));
  };
  const activateCaptions = () => {
    const track = video.current?.textTracks[0];
    if (!track) return;
    track.mode = "hidden";
    track.oncuechange = () => setCaption(Array.from(track.activeCues ?? []).map(cue => (cue as VTTCue).text).join(" "));
  };
  const revealVideoFrame = () => {
    const player = video.current;
    if (!player) return;
    const generation = playbackGeneration.current;
    const reveal = () => {
      if (generation === playbackGeneration.current) { setIntro(false); setFading(false); }
    };
    if (typeof player.requestVideoFrameCallback === "function") player.requestVideoFrameCallback(reveal);
    else window.requestAnimationFrame(reveal);
  };
  return <div className="dsd-welcome-media pac-fullhero-image">
    <div className="dsd-welcome-bar"><details><summary>Transcript</summary><div className="dsd-welcome-transcript">{transcript}</div></details><span>Welcome!</span></div>
    <div className="dsd-welcome-frame">
      <video ref={video} controls={started} preload="metadata" playsInline poster={poster} aria-label="One DSD welcome video" onLoadedMetadata={activateCaptions} onPlay={() => { activateCaptions(); setStarted(true); }} onPlaying={revealVideoFrame} onEnded={reset}>
        <source src="/media/one-dsd-welcome/v1/video.mp4" type="video/mp4" />
        <track src="/captions/one-dsd-welcome.vtt" kind="captions" srcLang="en" label="English" />
      </video>
      {started ? <span className="dsd-avatar-label">This is an avatar</span> : null}
      {intro ? <div className={`dsd-welcome-intro${fading ? " is-fading" : ""}`} role="img" aria-label="One DSD People, Access and Culture program walkthrough, presented by the digital twin of Gary Banks"><img src="/images/home/one-dsd-walkthrough-title.png" alt="" /></div> : null}
      {!started && !intro ? <button className="dsd-welcome-play" type="button" aria-label="Play One DSD welcome video" onClick={begin}>Play</button> : <button className="dsd-welcome-close" type="button" onClick={reset}>Close video</button>}
    </div>
    <div className="dsd-welcome-captions" aria-label="Video captions">{caption}</div>
  </div>;
}
