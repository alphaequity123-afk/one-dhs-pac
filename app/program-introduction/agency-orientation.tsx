"use client";

import { useEffect, useRef, useState } from "react";
import { DsdNarration } from "@/components/dsd-narration";
import { MediaFailure } from "@/components/media-failure";
import short from "@/data/program-introduction-short.json";
import tracks from "@/data/dsd-orientation.json";
import { WelcomeFilm, clock } from "./welcome-film";

type Goal = { href: string; meaning: string; check: string };

export function AgencyOrientation({ goals }: { goals: Goal[] }) {
  const [index, select] = useState(0);
  const screen = useRef<HTMLDivElement>(null);
  const active = goals[index - 1];
  const next = index + 1;
  // Opt-in local screening. Regular visits and the landing page stay click-to-play.
  const followWelcome = useRef(false);
  const previewStarted = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || location.hostname !== "127.0.0.1") return;
    const requested = new URLSearchParams(location.search).get("play");
    const isWelcome = index === 0 && location.hash === "#watch" && requested === "welcome-and-goal-1";
    const directGoal = index > 0 && location.hash === "#equity-goal-" + index && requested === "goal-" + index;
    const continuing = index === 1 && followWelcome.current;
    if (!isWelcome && !directGoal && !continuing) return;
    const media = screen.current?.querySelector<HTMLMediaElement>(isWelcome ? "video" : "audio");
    if (!media) return;
    const onEnd = () => {
      followWelcome.current = true;
      location.hash = "equity-goal-1";
    };
    const onPlaying = () => console.info("Orientation preview playing", index, media.currentTime);
    const onPause = () => console.info("Orientation preview paused", index, media.currentTime);
    media.addEventListener("playing", onPlaying);
    media.addEventListener("pause", onPause);
    if (isWelcome) media.addEventListener("ended", onEnd, {once:true});
    const frame = requestAnimationFrame(() => {
      followWelcome.current = false;
      if ((!continuing && previewStarted.current) || media.currentTime > 0 || !media.paused) return;
      previewStarted.current = true;
      void media.play().catch(error => {
        console.info("Orientation preview waiting", index, error.name);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("playing", onPlaying);
      media.removeEventListener("pause", onPause);
      media.removeEventListener("ended", onEnd);
    };
  }, [index]);
  useEffect(() => {
    function changeLesson() {
      const hash = location.hash;
      const target = /^#equity-goal-([1-6])$/.exec(hash);
      if (!target && !["#watch", "#short-version", ""].includes(hash)) return;
      select(target ? Number(target[1]) : 0);
    }
    changeLesson();
    window.addEventListener("hashchange", changeLesson);
    return () => window.removeEventListener("hashchange", changeLesson);
  }, []);
  // Wait for the new player to replace the previous one before positioning it.
  // Otherwise scroll anchoring can follow the "Next" link down the longer lesson.
  useEffect(() => {
    if (location.hash !== (index ? "#equity-goal-" + index : "#watch")) return;
    const frame = requestAnimationFrame(() => {
      screen.current?.focus({ preventScroll: true });
      screen.current?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [index]);

  return <div className="agency-orientation" onPlayCapture={event => {
    // The overview, video and goal narrations should never talk over each other.
    for (const media of event.currentTarget.querySelectorAll<HTMLMediaElement>("video, audio")) {
      if (media !== event.target) media.pause();
    }
  }}>
    <div className="orientation-layout">
      <div className="orientation-current" ref={screen} id="watch" tabIndex={-1}
        role="region" aria-label={index ? "Goal " + index + " · " + tracks[index].title : "What Brings Us Here"}>
        {index === 0 ? <WelcomeFilm /> : <>
          <a className="back-to-film" href="#watch">← What Brings Us Here</a>
          <DsdNarration key={index} index={index} />
          <div className="orientation-apply" key={active.href}>
            <p>{active.meaning}</p>
            <p><strong>What to check</strong> · {active.check}</p>
            <a href={active.href}>Explore the full lesson</a>
          </div>
        </>}
        <div className="orientation-continue">
          {index < goals.length ?
            <a href={"#equity-goal-" + next}><span>{index === 0 ? "Start with" : "Next"} Goal {next}</span> {tracks[next].title} <span aria-hidden="true">→</span></a>
            : <a href="/learn/equity-toolkit#analysis-1">Try the Equity Analysis Toolkit <span aria-hidden="true">→</span></a>}
        </div>
      </div>
      <nav className="orientation-list" aria-labelledby="orientation-goals">
        <h2 id="orientation-goals">Six equity goals</h2>
        <p>Explore how one administration puts equity into practice. Which goal speaks to your work?</p>
        <ol>{goals.map((goal, i) => {
          const n = i + 1, track = tracks[n];
          return <li key={goal.href}>
            <a href={"#equity-goal-" + n} aria-current={index === n ? "step" : undefined}
              onClick={() => { if (index === n) screen.current?.scrollIntoView(); }}>
              <span className="orientation-no">{n}</span>
              <span>{track.title}</span>
              <span className="orientation-duration">{clock(Number(track.caps.at(-1)?.[1]))}</span>
            </a>
          </li>;
        })}</ol>
        <a href="/learn/equity-toolkit/goals" className="orientation-plan">View the goals and work plan <span aria-hidden="true">→</span></a>
      </nav>
    </div>
    <details className="orientation-overview" onToggle={e => {
      if (!e.currentTarget.open) e.currentTarget.querySelector("audio")?.pause();
    }}>
      <summary>Listen to the short program overview <span>{clock(short.seconds)}</span></summary>
      <MediaFailure message="The overview could not load. The transcript is below.">
        <audio controls preload="none" src={short.audio} aria-label="Short program overview" />
      </MediaFailure>
      <details><summary>Read the overview transcript</summary>
        {short.paragraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
      </details>
    </details>
  </div>;
}

