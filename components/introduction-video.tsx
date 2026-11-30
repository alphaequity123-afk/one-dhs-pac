"use client";

import { useRef } from "react";

/**
 * The program introduction (owner, 2026-11-30): a small "Watch the introduction" button in the opening view.
 * The video opens in a dialog sized to the screen, so the whole picture and its captions are visible at once.
 */
const MEDIA = "/videos/introduction";

export function IntroductionVideo() {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const close = () => { video.current?.pause(); dialog.current?.close(); };
  return <>
    <button type="button" className="home-watch" onClick={() => dialog.current?.showModal()}>
      <span aria-hidden="true">▶</span> Watch the introduction
    </button>
    <dialog ref={dialog} className="home-intro-dialog" aria-labelledby="home-intro-title" onClose={() => video.current?.pause()}
      onClick={e => { if (e.target === dialog.current) close(); }}>
      <div className="home-intro-head">
        <h2 id="home-intro-title">Introduction to People, Access and Culture</h2>
        <button type="button" className="home-intro-close" onClick={close}>Close</button>
      </div>
      <video ref={video} controls playsInline preload="none" poster={`${MEDIA}/poster.jpg`} aria-label="Introduction to People, Access and Culture">
        <source src={`${MEDIA}/lesson.mp4`} type="video/mp4" />
        <track kind="captions" src={`${MEDIA}/captions.vtt`} srcLang="en" label="English" default />
        Your browser cannot play this video. The transcript has every word.
      </video>
      <p><a href={`${MEDIA}/transcript.txt`}>Read the transcript</a></p>
    </dialog>
  </>;
}
