"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import "./narrated-media.css";

export function clock(seconds: number) {
  const t = Math.round(seconds);
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}

function SymbolPath({ d }: { d: string }) {
  return <svg width="21" height="21" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}

type Props = {
  title: string;
  src: string;
  duration: number;
  trackSrc: string;
} & (
  | { poster: string; audioRef?: never; slides?: never }
  | { audioRef: RefObject<HTMLAudioElement | null>; slides: (seconds: number) => ReactNode; poster?: never }
);

export function NarratedMedia({ title, src, trackSrc, duration, poster, audioRef, slides }: Props) {
  const movie = useRef<HTMLVideoElement>(null);
  const film = audioRef ?? movie;
  const frame = useRef<HTMLDivElement>(null);
  // Reserve the same space from first paint. Only offer Play once it can handle a click.
  const [controls, setControls] = useState<"loading" | "native" | "ready">("loading");
  const ready = controls === "ready";
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cc, setCC] = useState(true);
  const [caption, setCaption] = useState("");
  const [time, setTime] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [canExpand, setCanExpand] = useState(true);
  const [failed, setFailed] = useState(false);
  const [missingText, setMissingText] = useState(false);

  useEffect(() => {
    const media = film.current!;
    const track = media.querySelector("track")!;
    const captions = track.track;
    if (!captions) {
      setControls("native");
      return;
    }
    const update = () => {
      const cue = (captions.activeCues?.[0] ??
        (media.currentTime === 0 && captions.cues?.[0]?.startTime === 0 ? captions.cues[0] : undefined)) as VTTCue | undefined;
      setTime(media.currentTime);
      setCaption(cue?.text.replace(/\s+/g, " ") ?? "");
    };
    // Hidden keeps WebVTT timing (including after seeking) without painting over the image.
    captions.mode = "hidden";
    captions.addEventListener("cuechange", update);
    media.addEventListener("seeked", update);
    track.addEventListener("load", update);
    update();
    setControls("ready");
    setCanExpand(!!document.fullscreenEnabled);
    const sync = () => setFullscreen(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      captions.removeEventListener("cuechange", update);
      media.removeEventListener("seeked", update);
      track.removeEventListener("load", update);
      document.removeEventListener("fullscreenchange", sync);
      if (!media.isConnected) media.pause();
    };
  }, [film, trackSrc]);

  function play() {
    const media = film.current!;
    if (media.paused) void media.play().catch(() => { if (media.error) setFailed(true); });
    else media.pause();
  }
  function expand() {
    if (fullscreen) void document.exitFullscreen().catch(() => setFullscreen(!!document.fullscreenElement));
    else void frame.current?.requestFullscreen().catch(() => setCanExpand(false));
  }
  const playLabel = !ready ? "Loading player" : playing ? "Pause" : "Play";
  const soundLabel = muted ? "Unmute" : "Mute";
  const expandLabel = fullscreen ? "Exit full screen" : "Full screen";
  const elapsed = Math.floor(time);
  const stream = {
    "aria-label": title, src,
    controls: controls === "native",
    onError: () => setFailed(true),
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setTime(duration),
    onTimeUpdate: () => setTime(film.current?.currentTime ?? 0),
    onVolumeChange: () => setMuted(!!film.current?.muted),
  };
  const subtitles = <track kind="captions" label="English" srcLang="en" src={trackSrc} default onError={() => setMissingText(true)} />;
  return <>
    <div ref={frame} className="narrated welcome-film" role="group" aria-label={title}>
      <div className="welcome-picture">
        {slides ? <>
          <div className="goal-screen" onClick={ready ? play : undefined}>{slides(time)}</div>
          <audio {...stream} ref={audioRef} preload="metadata">{subtitles}</audio>
        </> : (
          <video {...stream} ref={movie} playsInline preload="auto" poster={poster} width="3840" height="2160"
            onClick={ready ? play : undefined}>
            {subtitles}
            <a href={src}>Open the introduction</a>
          </video>
        )}
      </div>
      {controls !== "native" && <>
        <div className="welcome-controls" inert={!ready} aria-busy={!ready}>
          <input className="welcome-seek" type="range" aria-label={slides ? "Seek through " + title : "Seek through the introduction"} min={0} max={duration} step={0.1}
            style={{ backgroundSize: (time / duration * 100) + "% 4px, 100% 4px" }}
            value={time} aria-valuetext={clock(elapsed) + " of " + clock(duration)}
            onChange={e => { const t = e.currentTarget.valueAsNumber; film.current!.currentTime = t; setTime(t); }}
            onKeyDown={e => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const media = film.current!;
                media.currentTime = Math.max(0, Math.min(duration, media.currentTime + (e.key === "ArrowRight" ? 5 : -5)));
                setTime(media.currentTime);
              }
            }} />
          <div className="welcome-buttons">
            <button type="button" className="play-film" disabled={!ready} onClick={play} aria-label={playLabel} title={playLabel}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                {ready ? <path d={playing ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3.7q0-1.6 1.6-.7L21 11q1.5 1 0 2L7.6 21q-1.6.9-1.6-.7Z"}/> :
                  <path d="M3 10h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4z"/>}
              </svg>
            </button>
            <span className="welcome-clock">{clock(time >= duration ? time : elapsed)} <span>/</span> {clock(duration)}</span>
            <button type="button" aria-label={soundLabel} title={soundLabel} onClick={() => { film.current!.muted = !muted; }}>
              <SymbolPath d={muted ? "M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6" : "M11 4 5 9H2v6h3l6 5z M15 9a4 4 0 0 1 0 6 M18 5.5a9 9 0 0 1 0 13"} />
            </button>
            <select aria-label="Playback speed" title="Playback speed" defaultValue="1" onChange={e => { film.current!.playbackRate = Number(e.currentTarget.value); }}>
              {[0.75, 1, 1.25, 1.5, 2].map(n => <option key={n} value={n}>{n}×</option>)}
            </select>
            <button type="button" className="welcome-cc" aria-label="Closed captions" title={cc ? "Hide captions" : "Show captions"} aria-pressed={cc}
              onClick={() => setCC(!cc)}><span>CC</span></button>
            {canExpand && <button type="button" aria-label={expandLabel} title={expandLabel} onClick={expand}>
              <SymbolPath d={fullscreen ? "M3 9h5V4m8 0v5h5m0 6h-5v5m-8 0v-5H3" : "M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"} />
            </button>}
          </div>
        </div>
        {cc && <div className={slides ? "welcome-captions dn-caption" : "welcome-captions"} aria-live="off">
          <span>{missingText ? "Captions could not load. The transcript is below." : caption}</span>
        </div>}
      </>}
    </div>
    <noscript><p><a href={src}>Open the recording</a> or read the transcript below.</p></noscript>
    {failed && <p role="status">The recording could not load. <a href={src}>Open the file</a> or read the transcript below.</p>}
  </>;
}
