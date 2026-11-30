"use client";

/** The program introduction, directly under the still landing picture (owner, 2026-11-28). */
const MEDIA = "/videos/introduction";

export function IntroductionVideo() {
  return <section className="home-intro" aria-labelledby="home-intro-title">
    <h2 id="home-intro-title">Watch the introduction</h2>
    <video onPlay={e => e.currentTarget.scrollIntoView({ behavior: "smooth", block: "center" })} controls playsInline preload="none" poster={`${MEDIA}/poster.jpg`} aria-label="Introduction to People, Access and Culture">
      <source src={`${MEDIA}/lesson.mp4`} type="video/mp4" />
      <track kind="captions" src={`${MEDIA}/captions.vtt`} srcLang="en" label="English" default />
      Your browser cannot play this video. The transcript has every word.
    </video>
    <p><a href={`${MEDIA}/transcript.txt`}>Read the transcript</a></p>
  </section>;
}
