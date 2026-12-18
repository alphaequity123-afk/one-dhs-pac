"use client";

import { useFlowStep } from "@/components/use-flow-step";
import { resumeRecording } from "@/components/course-flow";
import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { CaptionsBelow } from "./captions-below";
import { ADSA_WORK_GOALS } from "@/lib/equity-toolkit/adsa-work-links";
import { chapterAt, formatTime, spokenTime } from "@/lib/media/player";
import series from "@/data/adsa-series.json";

const { films } = series;
type Film = (typeof films)[number];
const toolkit = "/learn/equity-toolkit";
const workPlan = toolkit + "/goals#equity-work-plan";
const resourceId = (film: Film) => film.number ? "resources-" + film.slug : "resources";

// Only film fragments select a video. Jumping to a resource, a skip link or
// another part of the page must not reset the user's place in the series.
export function filmAtHash(hash: string) {
  if (!hash || hash === "#") return films[0];
  return films.find(film => "#" + film.slug === hash);
}

function focusFilm() {
  const heading = document.getElementById("adsa-now");
  if (!heading) return;
  heading.focus({ preventScroll: true });
  if (heading.getBoundingClientRect().top < 0 || heading.getBoundingClientRect().bottom > window.innerHeight)
    heading.scrollIntoView({ block: "start", behavior: "instant" });
}

function revisitFilm(event: MouseEvent<HTMLAnchorElement>) {
  // Selecting the active film again does not fire hashchange. Let someone
  // reading its resources go back to the player without losing their place.
  if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
    event.currentTarget.hash === window.location.hash) {
    event.preventDefault();
    focusFilm();
  }
}

function CopyFilmLink({ film }: { film: Film }) {
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  async function copy() {
    const url = new URL("/learn/adsa-goals#" + film.slug, window.location.origin).href;
    setCopied(false);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setLink("");
    } catch {
      setLink(url);
    }
  }
  return <div className="adsa-copy">
    <button type="button" onClick={copy}>Copy video link</button>
    <span role="status">{copied ? "Link copied" : link ? "Select and copy this link." : ""}</span>
    {link && <input readOnly aria-label={"Link to " + film.title} value={link} onFocus={e => e.target.select()} />}
  </div>;
}

export function AdsaFilm({ film, player, remember }: {
  film: Film; player: RefObject<HTMLVideoElement | null>; remember?: (second: number, exact: boolean) => void;
}) {
  const [chapter, setChapter] = useState(0);
  const [status, setStatus] = useState("");
  const [choice, setChoice] = useState<number | null>(null);
  const [canResume, setCanResume] = useState(false);
  const pending = useRef<number | null>(null);
  const sequence = useRef(0);

  useEffect(() => {
    const video = player.current;
    return () => { sequence.current++; video?.pause(); };
  }, [player]);

  function syncChapter(event: React.SyntheticEvent<HTMLVideoElement>) {
    const video = event.currentTarget;
    if (video !== player.current || pending.current !== null || !video.isConnected) return;
    setChapter(chapterAt(film.chapters, video.currentTime));
    if (video.readyState >= 1) remember?.(Math.floor(video.currentTime), event.type !== "timeupdate");
  }

  function pauseForPractice() {
    const video = player.current;
    if (!video || video.ended || (video.paused && !video.currentTime)) return;
    sequence.current++;
    video.pause();
    setCanResume(true);
    setStatus("");
  }

  // A film waits for an explicit play request, even when opened by a shared link.
  async function play(index?: number) {
    const video = player.current;
    if (!video) return;
    const attempt = ++sequence.current;
    const bounds = video.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
      video.focus({ preventScroll: true });
      video.scrollIntoView({ block: "center", behavior: "instant" });
    }
    try {
      if (index !== undefined) {
        const part = film.chapters[index];
        setChapter(index);
        setStatus("Opening " + part.title + "…");
        if (video.readyState < 1) {
          pending.current = part.start;
          video.load();
        } else {
          pending.current = null;
          video.currentTime = part.start;
        }
      }
      await video.play();
      if (attempt === sequence.current) setStatus("");
    } catch {
      if (attempt === sequence.current) setStatus("Use Play on the video or open the transcript below.");
    }
  }

  return <section className="adsa-film" aria-labelledby="adsa-now">
    <div className="adsa-meta">
      <span>{film.number ? "Goal " + film.number : "Overview"} · {formatTime(film.durationSeconds)}</span>
      <CopyFilmLink film={film} />
    </div>
    <h2 id="adsa-now" tabIndex={-1}>{film.title}</h2>
    <p>{film.description}</p>
    <video ref={player} controls playsInline preload="none" width={1600} height={900}
      poster={film.media + "/poster.jpg"} aria-label={film.title}
      onTimeUpdate={syncChapter} onSeeked={syncChapter} onPause={syncChapter}
      onPlaying={() => { setCanResume(false); setStatus(""); }}
      onLoadedMetadata={() => {
        if (player.current && pending.current !== null) {
          player.current.currentTime = pending.current;
          pending.current = null;
        }
      }}
      onError={() => {
        sequence.current++;
        pending.current = null;
        setStatus("The video could not load. You can read the transcript and use the resources below.");
      }}>
      <source src={film.media + "/video.mp4"} type="video/mp4" />
      <track kind="captions" srcLang="en" label="English" src={film.media + "/captions.vtt"} default />
      Read the transcript below if your browser cannot play this video.
    </video>
    <CaptionsBelow media={player} label={film.title} openCaptions />
    <p className="adsa-status" role="status">{status}</p>

    <details className="adsa-fold">
      <summary>Chapters and transcript</summary>
      <div>
        <div className="adsa-actions">
          <a href={film.media + "/transcript.txt"} download>Download transcript (TXT)</a>
          <a href={film.media + "/captions.vtt"} download>Download captions (VTT)</a>
        </div>
        {film.chapters.map((part, i) => <section className="adsa-part" key={part.start}>
          <h3>{part.title}</h3>
          <button type="button" aria-current={chapter === i ? "step" : undefined}
            aria-label={`Play ${part.title} from ${spokenTime(part.start)}`} onClick={() => void play(i)}>
            Play from {formatTime(part.start)}
          </button>
          {part.lines.map((line, lineIndex) => <p key={lineIndex}>
            <strong>{line.speaker === "Gary Banks" ? "Gary Banks, Equity Consultant" : "Kelly, Instructor"}</strong>
            {" · "}{line.text}
          </p>)}
        </section>)}
      </div>
    </details>

    <details className="adsa-fold" onToggle={e => { if (e.currentTarget.open) pauseForPractice(); }}>
      <summary>Try a decision</summary>
      <div>
        <h3 id="adsa-question">{film.question}</h3>
        <p>Try either response and compare the results. Your choices stay on this page.</p>
        <div className="adsa-options" role="group" aria-labelledby="adsa-question">
          {film.choices.map((option, i) => <button key={option.label} type="button" aria-pressed={choice === i}
            aria-controls="adsa-feedback" onClick={() => { pauseForPractice(); setChoice(i); }}>
            {option.label}
          </button>)}
        </div>
        <div id="adsa-feedback" role="status">{choice !== null && <p>{film.choices[choice].feedback}</p>}</div>
        {canResume && <button type="button" onClick={() => void play()}>Continue the video</button>}
      </div>
    </details>
    <a className="adsa-jump" href={"#" + resourceId(film)}>
      {film.number ? "Resources and action steps for goal " + film.number : "Use the companion resources"} ↓
    </a>
  </section>;
}

// Short introductions to the links make the resource list usable without the
// videos. Group by destination so the same tool has the same purpose throughout.
const resourceUse: Record<string, string> = {
  "/learn/equity-toolkit/practice": "Before changing how you send reminders, practice asking what works for two people who share a phone.",
  "/one-dsd/team": "Find a division contact when a question needs input from another section or unit.",
  "/learn/equity-in-practice": "When choosing a starting point, compare examples from service planning, communication, contracting and onboarding.",
  "/practice/disability/data": "Before relying on a completion rate, look for people who could not start or finish the process.",
  "/r/operational-equity-review-canvas-eight-steps-for-any-decision": "While options are open, organize the evidence, possible barriers and next steps for a team discussion.",
  "/learn/equity-toolkit/apply": "Use a decision from your work to identify the questions and evidence your analysis needs.",
  "/practice/disability/outreach": "Before inviting people, decide what they can influence and how they can participate.",
  "/minnesota-communities/prepare": "Check timing, language support and participation options when arranging a conversation.",
  "/r/reporting-back-what-we-heard-what-changed-what-could-not-and-why": "After gathering feedback, explain what changed, what stayed the same and why.",
  "/minnesota-communities/assumptions": "When an assumption shapes your plan, turn it into a question you can ask directly.",
  "/practice/disability/orientation": "Before someone starts a role, check whether they can use the materials and find support.",
  "/r/inclusive-hiring-lifecycle-eight-stages-from-role-design-to-outcomes": "Work with human resources to examine access from job design through selection and follow-up.",
  "/r/stay-conversations-learning-why-people-stay-before-they-leave": "Prepare a conversation about what helps a colleague stay and what could improve.",
  "/r/team-climate-action-plan-template": "After staff raise a concern, choose an action, name an owner and agree on a check-in.",
  "/learn/leadership/shared-decision-review": "Before assigning visible work, review who heard about it and how the choice will be made.",
  "/learn/leadership/team-kits": "Prepare a discussion where staff can practice a response and hear other approaches.",
  "/r/cultural-humility-vs-checklist": "Before applying general knowledge to one person, practice asking about their individual preferences.",
  "/r/equity-in-contracts-grants-and-procurement-where-the-questions-belong": "Before settling the scope, ask who can change the requirements and which procedures apply.",
  "/practice/disability/funding": "When planning outreach, compare how much time different suppliers would have to respond.",
  "/r/equity-impact-questions-for-policy-budget-technology-and-procurement": "While comparing proposals, identify who would benefit and who might face extra work or cost.",
  "/practice/plain-language": "Before sending a notice, make the action, deadline and route to help easy to find.",
  "/r/language-access-checklist": "When planning a service or meeting, identify the language assistance people need and how to arrange it.",
  "/r/tool-card-national-clas-standards": "Review a service against the National Standards for Culturally and Linguistically Appropriate Services.",
  "/r/plain-language-and-accessible-documents-checklist": "Check wording, structure and accessibility in the final document before sharing it.",
  "/calendar": "When proposing dates, consider observances and check with the people you hope to include.",
};

function ResourceLinks({ film }: { film: Film }) {
  const links = film.links.filter(link => link.href !== toolkit && link.href !== workPlan);
  if (!links.length) return null;
  return <ul className="adsa-links">{links.map(link => <li key={link.href}>
    <a href={link.href}>{link.label}</a>
    <span>{resourceUse[link.href.split(/[?#]/)[0]]}</span>
  </li>)}</ul>;
}

function WorkExamples({ film }: { film: Film }) {
  return <dl className="adsa-examples">
    <div><dt>For employees</dt><dd>{film.staff}</dd></div>
    <div><dt>For managers and supervisors</dt><dd>{film.leader}</dd></div>
    <div><dt>What to check</dt><dd>{film.measure}</dd></div>
  </dl>;
}

// Every tool and goal is available as plain HTML, without opening a video.
function CompanionResources() {
  return <section id="resources" aria-labelledby="adsa-resources-title" tabIndex={-1}>
    <h2 id="adsa-resources-title">Companion resources</h2>
    <p>Start with the decision in front of you. You can use these tools on their own or alongside a video.</p>
    <div className="adsa-tools">
      <section>
        <span>For employees and teams</span>
        <h3><a href={toolkit}>Equity Analysis Toolkit</a></h3>
        <p>Before you settle on a change, identify who may face a barrier, whose perspective is missing and which alternatives to compare.</p>
      </section>
      <section>
        <span>For managers and supervisors</span>
        <h3><a href={workPlan}>Three-Goal Work Plan</a></h3>
        <p>When your team sets priorities under the ADSA plan, choose three goals. Name who will act, what you will check and when you will review progress.</p>
      </section>
    </div>
    <p><a href="/learning-media/adsa/field-guide.pdf" download>Download the One DSD field guide (PDF, 8 pages)</a> for all 28 action steps, six examples and a work group discussion sheet.</p>
    <h3>Find resources by goal</h3>
    {films.map(film => {
      const goal = ADSA_WORK_GOALS.find(item => item.number === film.number);
      return <details key={film.slug} id={"resources-" + film.slug} className="adsa-fold adsa-goal">
        <summary>{goal ? "Goal " + goal.number + " · " + goal.title : "Across all six goals"}</summary>
        <div>
          <ResourceLinks film={film} />
          <WorkExamples film={film} />
          {goal && <details className="adsa-steps">
            <summary>ADSA action steps for goal {goal.number}</summary>
            <p>From the ADSA Equity and Inclusion Implementation Plan</p>
            <ol>{goal.actions.map(step => <li key={step.id}>{step.sourceText}</li>)}</ol>
          </details>}
          <a className="adsa-jump" onClick={revisitFilm} href={"#" + film.slug}>Go to the {goal ? "goal " + goal.number : "overview"} video ↑</a>
        </div>
      </details>;
    })}
    <section className="adsa-team">
      <h3>Connect with the One DSD Team</h3>
      <p>Gary Banks leads the <a href="/one-dsd/team">One DSD Team</a>, our division’s single equity team. Each section and unit should have a liaison who brings questions to the team and shares what they learn.</p>
    </section>
  </section>;
}

export function AdsaSeries() {
  const [film, setFilm] = useState(films[0]);
  const player = useRef<HTMLVideoElement>(null);
  const [second, setSecond] = useState(0);
  useFlowStep({
    kind: "course",
    position: [films.indexOf(film), second],
    detail: `${formatTime(second)} · ${film.title}`.slice(0, 114),
    restore: pos => {
      const [index, time] = pos;
      const chosen = films[index];
      if (pos.length !== 2 || !Number.isInteger(index) || !chosen ||
          !Number.isInteger(time) || time < 0 || time > chosen.durationSeconds) return;
      setFilm(chosen);
      setSecond(time);
      requestAnimationFrame(() => { if (player.current) resumeRecording(player.current, time); });
    },
  });

  useEffect(() => {
    let frame = 0;
    function sync(event?: HashChangeEvent) {
      cancelAnimationFrame(frame);
      const hash = window.location.hash;
      const selection = filmAtHash(hash);
      if (selection) {
        setFilm(selection);
        setSecond(0);
        if (event && hash) frame = requestAnimationFrame(focusFilm);
      } else if (hash === "#resources" || hash.startsWith("#resources-")) {
        if (event) player.current?.pause();
        const group = document.getElementById(hash.slice(1));
        if (group instanceof HTMLDetailsElement) group.open = true;
      }
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => { window.removeEventListener("hashchange", sync); cancelAnimationFrame(frame); };
  }, []);

  return <>
    <div className="adsa-stage">
      <AdsaFilm key={film.slug} film={film} player={player} remember={(time, exact) => {
        if (Number.isInteger(time) && time >= 0 && time <= film.durationSeconds)
          setSecond(old => exact || Math.abs(old - time) >= 5 ? time : old);
      }} />
      <nav className="adsa-list" id="films" aria-labelledby="adsa-list-title" tabIndex={-1}>
        <h2 id="adsa-list-title">Choose a video</h2>
        <ol>{films.map(item => <li key={item.slug}>
          <a href={"#" + item.slug} onClick={revisitFilm} aria-current={film.slug === item.slug ? "true" : undefined}
            aria-label={(item.number ? "Goal " + item.number + ", " + item.title : "Overview") + ", " + spokenTime(item.durationSeconds)}>
            <span className="adsa-number" aria-hidden="true">{item.number || "▶"}</span>
            <span>{item.number ? item.title : "Overview"}</span>
            <span className="adsa-time">{formatTime(item.durationSeconds)}</span>
          </a>
        </li>)}</ol>
        <p>Each video stands on its own. Choose one that fits your work, then select Play.</p>
      </nav>
    </div>
    <CompanionResources />
  </>;
}
