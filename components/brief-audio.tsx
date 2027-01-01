"use client";

import { useEffect, useRef } from "react";
import { MediaFailure } from "@/components/media-failure";

/** A reload may continue speech that the listener had already started in this tab. */
export function BriefAudio({ title, src }: { title: string; src: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    const key = "brief-introduction:" + src;
    let position = 0, lastSaved = 0, attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let resume = false, playing = false;
    const play = () => { playing = true; };
    const pause = () => { if (!audio.error) playing = false; save(); };
    const interrupted = key + ":playing";
    try {
      position = Number(sessionStorage.getItem(key)) || 0;
      const at = Number(sessionStorage.getItem(interrupted));
      sessionStorage.removeItem(interrupted);
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      resume = nav?.type === "reload" && Date.now() - at < 90000 && position > 0;
    } catch {}
    const save = () => {
      if (audio.ended || audio.error || audio.seeking || !audio.readyState) return;
      position = audio.currentTime;
      try { sessionStorage.setItem(key, String(position)); } catch {}
    };
    const leave = () => {
      save();
      try {
        if (playing && !audio.paused && !audio.ended) sessionStorage.setItem(interrupted, String(Date.now()));
        else sessionStorage.removeItem(interrupted);
      } catch {}
    };
    const update = () => {
      if (audio.ended || audio.error || audio.seeking) return;
      if (audio.currentTime > position + .5) attempts = 0;
      if (Math.abs(lastSaved - audio.currentTime) >= 1) {
        lastSaved = audio.currentTime;
        save();
      }
    };
    const restore = () => {
      if (position > 0 && position < audio.duration - .25 && audio.paused) audio.currentTime = position;
      if (resume) {
        resume = false;
        void audio.play().catch(() => {});
      }
    };
    const finish = () => {
      position = 0;
      resume = false;
      try { sessionStorage.removeItem(key); } catch {}
    };
    const retry = () => {
      if (timer || attempts >= 2 || audio.error?.code !== 2) return;
      attempts++;
      resume = playing && !audio.ended;
      timer = setTimeout(() => {
        timer = undefined;
        if (audio.error) audio.load();
      }, 800 * attempts);
    };
    audio.addEventListener("timeupdate", update);
    audio.addEventListener("play", play);
    audio.addEventListener("pause", pause);
    audio.addEventListener("ended", finish);
    audio.addEventListener("loadedmetadata", restore);
    audio.addEventListener("error", retry);
    window.addEventListener("pagehide", leave);
    if (audio.readyState) restore();
    return () => {
      clearTimeout(timer);
      audio.removeEventListener("timeupdate", update);
      audio.removeEventListener("play", play);
      audio.removeEventListener("pause", pause);
      audio.removeEventListener("ended", finish);
      audio.removeEventListener("loadedmetadata", restore);
      audio.removeEventListener("error", retry);
      window.removeEventListener("pagehide", leave);
    };
  }, [src]);
  return <MediaFailure message="You can read the introduction below.">
    <audio ref={ref} controls preload="metadata" aria-label={`Introduction to ${title}`} src={src} />
  </MediaFailure>;
}
