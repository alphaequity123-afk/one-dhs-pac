"use client";

import { useEffect, useRef, useState } from "react";
import transcript from "@/data/one-dsd-welcome-transcript.json";

export function DsdWelcomeVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const generation = useRef(0);
  const pendingFrame = useRef<number | null>(null);
  const [playerKey, setPlayerKey] = useState(0);
  const playButton = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"idle" | "opening" | "playing" | "error">("idle");
  const [ready, setReady] = useState(false);
  const [caption, setCaption] = useState("");
  useEffect(() => {
    setReady(true);
    const player = video.current;
    return () => {
      generation.current++;
      if (pendingFrame.current !== null) player?.cancelVideoFrameCallback?.(pendingFrame.current);
    };
  }, []);
  useEffect(() => {
    if (state !== "opening") return;
    const timer = window.setTimeout(() => {
      generation.current++;
      video.current?.pause();
      setState("error");
    }, 20000);
    return () => window.clearTimeout(timer);
  }, [state]);
  function reset() {
    generation.current++;
    const player = video.current;
    if (pendingFrame.current !== null) player?.cancelVideoFrameCallback?.(pendingFrame.current);
    pendingFrame.current = null;
    player?.pause();
    setPlayerKey(key => key + 1);
    setCaption("");
    setState("idle");
    requestAnimationFrame(() => playButton.current?.focus({ preventScroll: true }));
  }
  function begin() {
    const player = video.current;
    if (!player) return;
    const attempt = ++generation.current;
    if (player.error) player.load();
    activateCaptions();
    setState("opening");
    void player.play().catch(() => {
      if (generation.current === attempt) setState("error");
    });
  }
  function reveal() {
    const player = video.current;
    if (!player || player.paused) return;
    const attempt = generation.current;
    const ready = () => {
      if (generation.current === attempt) setState("playing");
      pendingFrame.current = null;
    };
    if (typeof player.requestVideoFrameCallback === "function") pendingFrame.current = player.requestVideoFrameCallback(ready);
    else if (player.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) requestAnimationFrame(ready);
  }
  function activateCaptions() {
    const track = video.current?.textTracks[0];
    if (!track) return;
    track.mode = "hidden";
    const sync = () => setCaption(Array.from(track.activeCues ?? []).map(cue => (cue as VTTCue).text).join(" "));
    track.oncuechange = sync;
    sync();
  }
  const opening = state === "opening";
  const idle = state === "idle" || state === "error";
  return <div className="dsd-welcome-media pac-fullhero-image">
    <div className="dsd-welcome-bar"><details><summary>Transcript</summary><div className="dsd-welcome-transcript">{transcript}</div></details><span>Welcome!</span></div>
    <div className="dsd-welcome-frame">
      <video key={playerKey} ref={video} src="/videos/one-dsd/welcome-720.mp4?v=title-2" controls inert={state !== "playing"} preload="metadata" playsInline poster="/images/home/one-dsd-walkthrough-title.png" aria-label="One DSD welcome video" onLoadedMetadata={activateCaptions} onPlay={activateCaptions} onPlaying={reveal} onEnded={reset} onError={() => setState("error")}>
        <track src="/captions/one-dsd-welcome.vtt?v=title-2" kind="captions" srcLang="en" label="English" />
      </video>
      <img className="dsd-welcome-photo" hidden={!idle} src="/images/home/people-access-culture-hero-team-4k.jpg" alt="" fetchPriority="high" />
      {state === "playing" && <span className="dsd-avatar-label">This is an avatar</span>}
      <div className="dsd-welcome-intro" hidden={!opening} role="img" aria-label="One DSD People, Access and Culture program walkthrough"><img src="/images/home/one-dsd-walkthrough-title.png" alt="" /></div>
      {idle ? <button disabled={!ready} ref={playButton} className="dsd-welcome-play" type="button" aria-label="Play One DSD welcome video" onClick={begin}>{state === "error" ? "Retry" : "▶ Play"}</button> : <button className="dsd-welcome-close" type="button" onClick={reset}>Close video ×</button>}
    </div>
    <div className="dsd-welcome-captions" aria-label="Video captions">{state === "error" ? <span role="alert">The welcome video could not play. Retry or open the transcript above.</span> : opening ? <span role="status">Opening the welcome video…</span> : caption}</div>
  </div>;
}
