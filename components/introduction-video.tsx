"use client";

import { IntroductionPlayer } from "@/components/introduction-player";

/** The program introduction, directly under the still landing picture (owner, 2026-11-28). Captions show under the
 * picture, never over the people (owner, 2026-11-29). */
export function IntroductionVideo() {
  const media = "/videos/introduction";
  return <section className="home-intro" aria-labelledby="home-intro-title">
    <h2 id="home-intro-title">Watch the introduction</h2>
    <IntroductionPlayer media={media} />
    <p><a href={`${media}/transcript.txt`}>Read the transcript</a></p>
  </section>;
}
