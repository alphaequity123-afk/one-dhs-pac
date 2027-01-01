"use client";

import { NarratedMedia } from "@/components/narrated-media";
import welcome from "@/data/agency-welcome.json";
export { clock } from "@/components/narrated-media";

const path = "/agency-welcome/what-brings-us-here";
// Keep the film and its timed text on the same revision in browser caches.
const revision = "?cut=2";

export function WelcomeFilm() {
  return <>
    <NarratedMedia title="What Brings Us Here" src={path + ".mp4" + revision}
      poster="/agency-welcome/title.webp" duration={welcome.seconds} trackSrc={path + ".vtt" + revision} />
    <details className="welcome-transcript">
      <summary>Read the transcript</summary>
      {welcome.paragraphs.map((p,i) => <p key={i}>{p}</p>)}
      <a href={path + ".vtt"} download>Download English captions</a>
    </details>
  </>;
}
