"use client";

import { useRef, useState } from "react";
import walkthrough from "@/data/program-walkthrough-v2.json";
import goalModel from "@/data/equity-toolkit/equity-goals.json";
import { chapterAt, formatTime, spokenTime } from "@/lib/media/player";
import { CaptionsBelow } from "@/components/captions-below";

const { chapters, media, durationSeconds } = walkthrough;
const goalsPage = "/learn/equity-toolkit/goals";

// Use the same names and anchors as the work plan. The goal list is also
// available in the written chapters, independent of playback or sound.
function GoalLinks({ numbers }: { numbers: number[] }) {
  const goals = goalModel.goals.filter(goal => numbers.includes(goal.number));
  if (!goals.length) return null;
  return <div className="tour-goals">
    <strong>{goals.length === 1 ? "ADSA equity goal" : "ADSA equity goals"}</strong>
    <ul>{goals.map(goal => <li key={goal.id}>
      <a href={goalsPage + "#" + goal.id}><span>{goal.number}</span> {goal.title}</a>
    </li>)}</ul>
  </div>;
}

export function ProgramWalkthrough() {
  const player = useRef<HTMLVideoElement>(null);
  const pendingSeek = useRef<number | null>(null);
  const request = useRef(0);
  const [active, setActive] = useState(0);
  const [message, setMessage] = useState("");
  const chapter = chapters[active];
  const tool = chapter.links[0];

  function followVideo() {
    if (player.current && pendingSeek.current === null) {
      setActive(chapterAt(chapters, player.current.currentTime));
    }
  }

  async function playChapter(index: number) {
    const video = player.current;
    if (!video) return;
    const { start, title } = chapters[index];
    const attempt = ++request.current;
    setActive(index);
    setMessage("Opening " + title + "…");
    // The chapter list and the written chapters can be several screens below the player.
    const bounds = video.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
      video.focus({ preventScroll: true });
      video.scrollIntoView({ block: "center", behavior: "instant" });
    }
    try {
      if (video.readyState < 1) {
        pendingSeek.current = start;
        video.load();
      } else {
        pendingSeek.current = null;
        video.currentTime = start;
      }
      await video.play();
      if (attempt === request.current) setMessage("");
    } catch {
      if (attempt === request.current) setMessage("Select Play on the video or read the chapter below.");
    }
  }

  return <article className="program-walkthrough" aria-label="One DSD program tour">
    <div className="tour-utility" id="tour-player">
      <span><strong>{formatTime(durationSeconds)}</strong> · {chapters.length} chapters</span>
      <a href="#tour-chapters">Choose a chapter</a>
      <a href="#walkthrough-written">Read the tour</a>
    </div>
    <div className="tour-stage">
      <div className="tour-media">
        <video ref={player} controls playsInline preload="metadata" width={1600} height={900}
          poster="/images/video-posters/walkthrough-dsd.upscaled-4k.webp"
          aria-label="A tour of One DSD People, Access and Culture" aria-describedby="walkthrough-help"
          onTimeUpdate={followVideo} onSeeked={followVideo} onPause={followVideo}
          onPlaying={() => setMessage("")}
          onLoadedMetadata={() => {
            if (player.current && pendingSeek.current !== null) {
              player.current.currentTime = pendingSeek.current;
              pendingSeek.current = null;
            }
          }}
          onError={() => {
            request.current++;
            pendingSeek.current = null;
            setMessage("The video could not load. You can retry or read the complete tour below.");
          }}>
          <source src={media + "/video.mp4"} type="video/mp4" />
          <track kind="captions" srcLang="en" label="English" src={media + "/captions.vtt"} default />
          Read the full tour below if your browser cannot play this video.
        </video>
        <CaptionsBelow media={player} label="One DSD tour" openCaptions />
        <p role="status" className="tour-status">{message}</p>
      </div>
      <section className="tour-current" aria-labelledby="tour-title">
        <span className="tour-eyebrow">Chapter {chapter.number} of {chapters.length} · {formatTime(chapter.start)}</span>
        <h2 id="tour-title">{chapter.title}</h2>
        <p>{chapter.takeaway}</p>
        {tool && <a className="tour-tool" href={tool.href} onClick={() => player.current?.pause()}>
          {tool.label} <span aria-hidden="true">→</span>
        </a>}
        <GoalLinks numbers={chapter.goals} />
      </section>
    </div>

    <nav aria-labelledby="tour-chapters">
      <h2 id="tour-chapters">Choose a chapter</h2>
      <p id="walkthrough-help">Select a chapter to play from there. Pause at any time to explore the tool or review the goals.</p>
      <ol className="walkthrough-chapters">
        {chapters.map((item, i) => <li key={item.number}>
          <button type="button" onClick={() => void playChapter(i)} aria-current={i === active ? "step" : undefined}
            aria-label={`Play chapter ${item.number}, ${item.title}, from ${spokenTime(item.start)}`}>
            <span className="tour-number">{item.number}</span>
            <span>{item.title}</span>
            <span className="tour-time">{formatTime(item.start)}</span>
          </button>
        </li>)}
      </ol>
      <a className="tour-return" href="#tour-player">Back to the video ↑</a>
    </nav>

    <section className="tour-practice" aria-labelledby="tour-practice-title">
      <h2 id="tour-practice-title">Try a decision</h2>
      <p>A team wants to replace mailed reminders with texts. What would you ask two people who share a phone?</p>
      <div className="tour-actions">
        <a href="/learn/equity-toolkit/practice?guide=reminders#try-a-practice-decision">Practice with Kelly and Gary</a>
        <a href={goalsPage}>Explore all six ADSA goals and the work plan</a>
      </div>
    </section>

    <section aria-labelledby="walkthrough-written">
      <h2 id="walkthrough-written">Read the tour</h2>
      <div className="tour-actions">
        <a href={media + "/transcript.txt"} download>Download transcript (TXT)</a>
        <a href={media + "/captions.vtt"} download>Download captions (VTT)</a>
      </div>
      {chapters.map((item, i) => <details key={item.number} className="tour-text" id={"walkthrough-chapter-" + item.number}>
        <summary>{item.number}. {item.title}</summary>
        <div>
          <h3>Gary Banks, Equity Consultant</h3>
          <p>{item.narration}</p>
          {item.kelly && <><h3>Kelly, Instructor</h3><p>{item.kelly}</p></>}
          <h3>Key points</h3>
          <ul>{item.points.map(point => <li key={point.title}><strong>{point.title}</strong> — {point.detail}</li>)}</ul>
          <GoalLinks numbers={item.goals} />
          <h3>Explore this chapter</h3>
          <ul>{item.links.map(link => <li key={link.href + link.label}><a href={link.href}>{link.label}</a></li>)}</ul>
          <div className="tour-actions">
            <button type="button" onClick={() => void playChapter(i)}>Play chapter {item.number} ({formatTime(item.start)})</button>
            <a href="#tour-player">Back to the video ↑</a>
          </div>
        </div>
      </details>)}
    </section>
  </article>;
}
