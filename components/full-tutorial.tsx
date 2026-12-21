"use client";
import { useRef, useState } from "react";
import chapters from "@/data/one-dhs-workflows-chapters.json";
import transcript from "@/data/one-dhs-workflows-transcript.json";
import { formatTime, spokenTime } from "@/lib/media/player";
import { CaptionsBelow } from "@/components/captions-below";

/** The complete narrated tutorial. `appName` is the application's short name (One DHS or One DSD), so the title and written version match the site. */
export function FullTutorial({ appName = "One DHS" }: { appName?: string }) {
  const player = useRef<HTMLVideoElement>(null);
  // One DSD has its own copy: the same tutorial with its name on the slides and in the closing line.
  const file = `/guide-videos/${appName === "One DSD" ? "one-dsd" : "one-dhs"}-workflows`;
  const [message, setMessage] = useState("");
  const pendingSeek = useRef<number | null>(null);
  async function playFrom(start: number, title: string) {
    const media = player.current;
    if (!media) return;
    try {
      if (media.readyState < 1) { pendingSeek.current = start; media.load(); }
      else { pendingSeek.current = null; media.currentTime = start; }
      await media.play(); setMessage(`Playing ${title}.`);
    }
    catch { setMessage(`Ready at ${title}. Use the video’s Play control to begin, or read the tutorial below.`); }
  }
  return <article id="complete-orientation" style={{ marginBlock: "2.5rem", scrollMarginTop: "1rem" }}>
    <h3>Using {appName} in your work: three guided scenarios</h3>
    <p>Follow a supervisor, an analyst, and a public-service employee through three fictional work situations. Each demonstration includes short steps, a chance to practice and feedback to compare with your response.</p>
    <h4>After this tutorial, you can:</h4>
    <ul className="plain-list"><li>Frame a focused work question in Ask.</li><li>Review the answer, sources and important limits.</li><li>Find a relevant job family, pathway and guided practice.</li><li>Refine working notes and check the next step before applying it.</li></ul>
    <p id="tutorial-player-help">Start when you are ready. Use the video controls to pause, adjust volume, hide or show the captions under the video, or view fullscreen. The complete written tutorial below includes every teaching point and practice prompt; you can work through it at your own pace.</p>
    <video ref={player} onLoadedMetadata={() => { if (player.current && pendingSeek.current !== null) { player.current.currentTime = pendingSeek.current; pendingSeek.current = null; } }} controls playsInline preload="none" width={1600} height={900} poster={`${file}.upscaled-4k.webp`} style={{ width: "100%", height: "auto", background: "#003865" }} aria-label={`Using ${appName} in your work: complete narrated tutorial`} aria-describedby="tutorial-player-help" onError={() => setMessage("The video could not be loaded. You can read the complete tutorial below or try loading the page again.")}>
      <source src={`${file}.mp4`} type="video/mp4" />
      <track kind="captions" srcLang="en" label="English" src={`${file}.vtt`} default />
      Your browser cannot play this video. Read the complete tutorial below.
    </video>
    <CaptionsBelow media={player} label={`Using ${appName} in your work`} />
    <p role="status" aria-live="polite">{message}</p>
    <nav aria-label="Complete tutorial chapters"><p>Choose a chapter:</p><ul>{chapters.map(c => <li key={c.title}><button type="button" className="tool" onClick={() => void playFrom(c.start, c.title)} aria-label={`${c.title}, starts at ${spokenTime(c.start)}`}>{c.title} ({formatTime(c.start)})</button></li>)}</ul></nav>
    <details id="complete-orientation-transcript" className="tutorial-transcript">
      <summary>Read the complete tutorial and practice prompts</summary>
      <p>The written version includes the on-screen teaching points and narration. The individual guides accompany the lesson visually. They do not add instructions beyond those provided here. Take as much time as you need for each practice.</p>
      <nav aria-label="Written tutorial chapters"><ul>{chapters.map((chapter, i) => <li key={chapter.title}><a href={`#tutorial-written-${i}`}>{chapter.title}</a></li>)}</ul></nav>
      {chapters.map((chapter, chapterIndex) => <section key={chapter.title} aria-labelledby={`tutorial-written-${chapterIndex}`}>
        <h4 id={`tutorial-written-${chapterIndex}`}>{chapter.title}</h4>
        {transcript.filter(scene => scene.chapter === chapter.title).map(scene => <section key={scene.title}>
          {/* Accessibility (WCAG 2.4.6): every chapter uses the same step names, so the chapter is named for
              screen readers. Nothing visible changes. */}
          <h5>{scene.title}<span className="sr-only">{`: ${chapter.title}`}</span></h5>
          <button className="tool" type="button" onClick={() => void playFrom(scene.start, `${scene.chapter}: ${scene.title}`)} aria-label={`Watch this step (${formatTime(scene.start)}): ${scene.chapter}, ${scene.title}, starts at ${spokenTime(scene.start)}`}>Watch this step ({formatTime(scene.start)})</button>
          <ul>{scene.bullets.map(point => <li key={point}>{point}</li>)}</ul>
          <p>{scene.narration.replaceAll("One DHS", appName)}</p>
          {scene.practice_seconds ? <p><strong>Time to reflect.</strong> The recording allows {scene.practice_seconds} seconds here. Pause it if you need more time, or continue with this written version at your own pace.</p> : null}
        </section>)}
      </section>)}
    </details>
    <p><a href={`${file}.txt`} download>Download the complete tutorial transcript (plain text)</a> · <a href={`${file}.vtt`} download>Download the English caption file (VTT)</a></p>
  </article>;
}
