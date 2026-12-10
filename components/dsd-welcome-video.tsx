"use client";

import { useEffect, useRef, useState } from "react";
import transcript from "@/data/one-dsd-welcome-transcript.json";

export function DsdWelcomeVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const timers = useRef<number[]>([]);
  const playbackGeneration = useRef(0);
  const [started, setStarted] = useState(false);
  const [intro, setIntro] = useState(false);
  const [fading, setFading] = useState(false);
  const [caption, setCaption] = useState("");
  const clearTimers = () => { timers.current.forEach(window.clearTimeout); timers.current = []; };
  useEffect(() => () => { timers.current.forEach(window.clearTimeout); }, []);
  const reset = () => {
    playbackGeneration.current++; clearTimers(); setIntro(false); setFading(false);
    if (video.current) { video.current.pause(); video.current.load(); }
    setCaption(""); setStarted(false);
  };
  // If the video cannot start, take the title card away and leave the player's own controls in view,
  // so the viewer sees the poster and a working Play control instead of a blank frame.
  const showPlayerInstead = (generation: number) => {
    if (generation !== playbackGeneration.current) return;
    clearTimers(); setIntro(false); setFading(false); setStarted(true);
  };
  const begin = () => {
    const generation = ++playbackGeneration.current;
    clearTimers(); setIntro(true); setFading(false);
    // Start buffering while the title card is on screen so the first frame is ready when the card leaves.
    const player = video.current;
    if (player) { player.preload = "auto"; player.load(); }
    timers.current.push(window.setTimeout(() => {
      void video.current?.play().catch(() => showPlayerInstead(generation));
    }, 2000));
    // The card stays up until a real frame is drawn (see revealVideoFrame). If that never happens, stop waiting.
    timers.current.push(window.setTimeout(() => showPlayerInstead(generation), 15000));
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
    // The video is already showing its first frame underneath, so fading the card reveals the picture, never black.
    const reveal = () => {
      if (generation !== playbackGeneration.current) return;
      clearTimers(); setFading(true);
      timers.current.push(window.setTimeout(() => {
        if (generation === playbackGeneration.current) { setIntro(false); setFading(false); }
      }, 400));
    };
    if (typeof player.requestVideoFrameCallback === "function") player.requestVideoFrameCallback(reveal);
    else window.requestAnimationFrame(reveal);
  };
  return <div className="dsd-welcome-media pac-fullhero-image">
    <div className="dsd-welcome-bar"><details><summary>Transcript</summary><div className="dsd-welcome-transcript">{transcript}</div></details><span>Welcome!</span></div>
    <div className="dsd-welcome-frame">
      <video ref={video} controls={started} preload="metadata" playsInline poster="/images/home/people-access-culture-hero-team-4k.jpg" aria-label="One DSD welcome video" onLoadedMetadata={activateCaptions} onPlay={() => { activateCaptions(); setStarted(true); }} onPlaying={revealVideoFrame} onError={() => showPlayerInstead(playbackGeneration.current)} onEnded={reset}>
        <source src="/media/one-dsd-welcome/v1/video.mp4" type="video/mp4" />
        <track src="/captions/one-dsd-welcome.vtt" kind="captions" srcLang="en" label="English" />
      </video>
      {started ? <span className="dsd-avatar-label">This is an avatar</span> : null}
      {intro ? <div className={`dsd-welcome-intro${fading ? " is-fading" : ""}`} role="img" aria-label="One DSD People, Access and Culture program walkthrough, presented by the digital twin of Gary Banks"><img src="/images/home/one-dsd-walkthrough-title.png" alt="" /></div> : null}
      {!started && !intro ? <button className="dsd-welcome-play" type="button" aria-label="Play One DSD welcome video" onClick={begin}>▶ Play</button> : <button className="dsd-welcome-close" type="button" onClick={reset}>Close video ×</button>}
    </div>
    <div className="dsd-welcome-captions" aria-label="Video captions">{caption}</div>
  </div>;
}
