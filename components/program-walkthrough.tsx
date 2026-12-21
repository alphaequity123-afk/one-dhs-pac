"use client";

import { useRef, useState } from "react";
import walkthrough from "@/data/program-walkthrough-v3.json";
import { chapterAt, formatTime, spokenTime } from "@/lib/media/player";
import { CaptionsBelow } from "@/components/captions-below";

const { chapters, media, durationSeconds } = walkthrough;
const decisions = chapters.filter(item => item.choices.length > 0);
const seriesPage = "/learn/adsa-goals";
const earlierTour = "/learning-media/program-tour/v2";
type Scene = (typeof chapters)[number];

function Discussion({ scene }: { scene: Scene }) {
  return <>
    <h3>Gary Banks, Equity Consultant</h3><p>{scene.narration}</p>
    {scene.kelly && <><h3>Kelly, Instructor</h3><p>{scene.kelly}</p></>}
  </>;
}

function SceneTools({ links }: { links: Scene["links"] }) {
  const visible = links.length > 6 ? 3 : links.length;
  const tools = links.map(link => <li key={link.href + link.label}><a href={link.href}>{link.label}</a></li>);
  return <>
    <ul>{tools.slice(0, visible)}</ul>
    {links.length > visible && <details className="tour-more">
      <summary>{links.length - visible} more resources for this scene</summary>
      <ul>{tools.slice(visible)}</ul>
    </details>}
  </>;
}

// Keep each choice local to its scene. These optional comparisons are available
// before, during or after the film, including for staff who use only the text.
function Decision({ scene, pause, resume, pausedHere }: {
  scene: Scene; pause: () => void; resume: () => void; pausedHere: boolean;
}) {
  const [selected, select] = useState<number | null>(null);
  const feedback = selected === null ? "" : scene.choices[selected].feedback;
  const id = "tour-decision-" + scene.number;
  return <details className="tour-decision" id={id}>
    <summary onClick={event => {
      if (!event.currentTarget.closest("details")?.open) pause();
    }}>
      <span>Scene {scene.number}</span> {scene.prompt}
    </summary>
    <div className="tour-options" role="group" aria-label={scene.prompt}>
      {scene.choices.map((choice, i) => <button key={choice.label} type="button"
        onClick={() => { pause(); select(i); }}
        aria-pressed={selected === i} aria-controls={id + "-feedback"}>
        <span aria-hidden="true">{i === 0 ? "A" : "B"}</span>
        <span>{choice.label}</span>
      </button>)}
    </div>
    <div role="status" id={id + "-feedback"} className="tour-feedback">
      {feedback && <p>{feedback}</p>}
    </div>
    {pausedHere && <button className="tour-resume" type="button" onClick={resume}>Continue the video</button>}
  </details>;
}

export function ProgramWalkthrough() {
  const player = useRef<HTMLVideoElement>(null);
  const pendingSeek = useRef<number | null>(null);
  const request = useRef(0);
  const [active, setActive] = useState(0);
  const [message, setMessage] = useState("");
  const [pausedFor, setPausedFor] = useState<number | null>(null);
  const scene = chapters[active];

  function followVideo() {
    if (player.current && pendingSeek.current === null)
      setActive(chapterAt(chapters, player.current.currentTime));
  }

  function pauseFor(number: number) {
    const video = player.current;
    if (!video || video.ended || (video.paused && !video.currentTime)) return;
    request.current++;
    video.pause();
    setPausedFor(number);
    setMessage("");
  }

  function openDecision(number: number) {
    const details = document.getElementById("tour-decision-" + number);
    if (!(details instanceof HTMLDetailsElement)) return;
    pauseFor(number);
    details.open = true;
    details.querySelector("summary")?.focus({ preventScroll: true });
    details.scrollIntoView({ block: "start", behavior: "instant" });
  }

  // Only a learner's explicit Play, Jump or Continue request can start the
  // video. A scene change while watching never moves focus or pauses playback.
  async function play(index?: number) {
    const video = player.current;
    if (!video) return;
    const attempt = ++request.current;
    setPausedFor(null);
    const bounds = video.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
      video.focus({ preventScroll: true });
      video.scrollIntoView({ block: "center", behavior: "instant" });
    }
    try {
      if (index !== undefined) {
        const { start, title } = chapters[index];
        setActive(index);
        setMessage("Opening " + title + "…");
        if (video.readyState < 1) {
          pendingSeek.current = start;
          video.load();
        } else {
          pendingSeek.current = null;
          video.currentTime = start;
        }
      }
      await video.play();
      if (attempt === request.current) setMessage("");
    } catch {
      if (attempt === request.current) setMessage("Select Play on the video or read the tour below.");
    }
  }

  return <article className="program-walkthrough" aria-label="One DSD welcome tour">
    <div className="tour-utility" id="tour-player">
      <span><strong>{formatTime(Math.round(durationSeconds))}</strong> · {chapters.length} scenes</span>
      <a href="#tour-decisions">Try a decision</a>
      <a href="#walkthrough-written">Read the tour</a>
      <a href={seriesPage}>ADSA videos</a>
      <a href={seriesPage + "#resources"}>Companion resources</a>
    </div>
    <div className="tour-stage">
      <div className="tour-media">
        <video ref={player} controls playsInline preload="metadata" width={1600} height={900}
          poster={media + "/poster.jpg"} aria-label="One DSD tour with Gary Banks and Kelly"
          aria-describedby="walkthrough-help"
          onTimeUpdate={followVideo} onSeeked={followVideo} onPause={followVideo}
          onPlaying={() => { setMessage(""); setPausedFor(null); }}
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
      <nav aria-labelledby="tour-scenes" className="tour-scenes">
        <h2 id="tour-scenes">Jump to a scene</h2>
        <ol>
          {chapters.map((item, i) => <li key={item.number}>
            <button type="button" onClick={() => void play(i)} aria-current={i === active ? "step" : undefined}
              aria-label={`Play scene ${item.number}, ${item.title}, from ${spokenTime(item.start)}`}>
              <span className="tour-number">{item.number}</span>
              <span>{item.title}</span>
              <span className="tour-time">{formatTime(item.start)}</span>
            </button>
          </li>)}
        </ol>
      </nav>
      <section className="tour-current" aria-labelledby="tour-title">
        <div>
          <h2 id="tour-title"><span>Scene {scene.number}</span> {scene.title}</h2>
          <p>{scene.takeaway}</p>
          {scene.choices.length > 0 && <div className="tour-actions">
            <button type="button" className="tour-decision-link" onClick={() => openDecision(scene.number)}>
              Try this decision
            </button>
          </div>}
        </div>
        <div>
          <h3>Explore this scene</h3>
          <ul className="tour-tools">
            {scene.links.slice(0, 3).map(link => <li key={link.href}>
              <a href={link.href} onClick={() => player.current?.pause()}>{link.label}</a>
            </li>)}
          </ul>
        </div>
      </section>
    </div>
    <section aria-labelledby="tour-decisions">
      <h2 id="tour-decisions">What would you do?</h2>
      <p id="walkthrough-help">Watch straight through or open a question to pause the video. Try either response and compare what changes. These questions are optional. Your choices stay on this page.</p>
      {decisions.map(item => <Decision key={item.number} scene={item}
        pause={() => pauseFor(item.number)} resume={() => void play()} pausedHere={pausedFor === item.number} />)}
    </section>

    <section aria-labelledby="walkthrough-written">
      <h2 id="walkthrough-written">Read the tour</h2>
      <p>Open any scene for the conversation, key points and links to the tools you can try.</p>
      {chapters.map((item, i) => <details key={item.number} className="tour-text" id={"walkthrough-chapter-" + item.number}>
        <summary>{item.number}. {item.title} <span className="tour-time">({formatTime(item.start)})</span></summary>
        <div>
          <Discussion scene={item} />
          <h3>Key points</h3>
          <ul>{item.points.map(point => <li key={point.title}><strong>{point.title}</strong> — {point.detail}</li>)}</ul>
          <h3>Tools for this scene</h3>
          <SceneTools links={item.links} />
          <div className="tour-actions">
            <button type="button" onClick={() => void play(i)}>Play scene {item.number} ({formatTime(item.start)})</button>
            {item.choices.length > 0 && <button type="button" onClick={() => openDecision(item.number)}>Try this decision</button>}
          </div>
        </div>
      </details>)}
      <div className="tour-actions">
        <a href={media + "/transcript.txt"} download>Download transcript (TXT)</a>
        <a href={media + "/captions.vtt"} download>Download captions (VTT)</a>
      </div>
    </section>

    <section className="tour-practice" aria-labelledby="tour-practice-title">
      <h2 id="tour-practice-title">The six ADSA equity goals in practice</h2>
      <p>The Aging and Disability Services Administration (ADSA) equity goals are one part of One DSD. This separate, optional series pairs each goal with a workplace example and tools you can use.</p>
      <div className="tour-actions">
        <a href={seriesPage}>Choose an ADSA video</a>
        <a href={seriesPage + "#resources"}>Explore companion resources</a>
      </div>
    </section>
    <div className="tour-actions tour-earlier">
      <a href={earlierTour + "/video.mp4"}>Earlier ten-chapter tour (MP4)</a>
      <a href={earlierTour + "/transcript.txt"}>Earlier transcript (TXT)</a>
    </div>
  </article>;
}
