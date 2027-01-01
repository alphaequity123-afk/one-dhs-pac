import { unitId } from "@/lib/unit";
import type { Metadata } from "next";
import Link from "next/link";
import { MediaFailure } from "@/components/media-failure";
import styles from "@/lib/leadership/style-podcasts.json";
import equityTranscript from "@/public/audio/transcripts/dhs-equity-policy-and-toolkit.json";
import accessTranscript from "@/public/audio/transcripts/anti-racism-public-service.json";
import coursePodcasts from "@/data/audio/course-podcasts.json";
import f23 from "@/data/audio/F23.json";
import f24 from "@/data/audio/F24.json";
import a21 from "@/data/audio/A21.json";
import a22 from "@/data/audio/A22.json";

export const metadata: Metadata = { title: "Audio library" };

const conversations = [
  { id: "equity-toolkit", title: "DHS equity policy and toolkit", src: "/audio/dhs-equity-policy-and-toolkit.mp3", transcript: equityTranscript },
  { id: "anti-racism-public-service", title: "Fair access in public service: the rules we inherit", src: "/audio/anti-racism-public-service.mp3", transcript: accessTranscript },
];
const courseTitles: Record<string, string> = {
  "ei-understanding-emotions": "Emotional Intelligence: Understanding Emotions and Choosing a Response",
  "ei-conversations-and-leadership": "Emotional Intelligence in Conversations, Teams, and Leadership",
  "cv-understanding-your-lens": "Cultural Values: Understanding Your Own Lens",
  "cv-decisions-and-services": "Cultural Values in Decisions, Services, and Team Practice",
};

// Guidance shorter than this is shown as text, without a player: a few seconds
// of audio is not worth an extra click (owner, 2026-12-20).
const SHORT_RECORDING_SECONDS = 30;

export default function AudioLibraryPage() {
  return <div className="shell" style={{ maxWidth: "70rem", paddingBottom: "3rem" }}>
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › Audio library</nav>
    <h1>Audio library</h1>
    <p className="lede">Listen to leadership conversations and course recordings, or read the words alongside them.</p>
    {unitId() !== "dsd" && <section aria-labelledby="conversations"><h2 id="conversations">Conversations</h2>
      <div className="cards">{conversations.map(item => <article className="card" id={`podcast-${item.id}`} key={item.id}>
        <h3>{item.title}</h3>
        <MediaFailure><audio controls preload="none" src={item.src} aria-label={item.title}>Your browser cannot play this recording.</audio></MediaFailure>
        <details><summary>Read the transcript</summary>
          {item.transcript.status !== "reviewed" ? <p>This transcript has not been reviewed against the recording.</p> : null}
          {item.transcript.segments.map((segment, index) => <p key={index}>{segment.text}</p>)}
        </details>
      </article>)}</div>
    </section>}
    <section aria-labelledby="leadership-audio"><h2 id="leadership-audio">Leadership conversations</h2>
      <p>Listen to the conversations on the leadership style pages, with their transcripts.</p>
      <ul className="list">{Object.entries(styles).map(([slug, podcast]) => <li key={slug}><Link href={`/learn/leadership/styles/${slug}`}>{podcast.title}</Link></li>)}</ul>
    </section>
    {unitId() !== "dsd" && <section aria-labelledby="course-conversations"><h2 id="course-conversations">Course conversations</h2>
      <p>Listen to these conversations and explore the related learning resources.</p>
      <div className="cards">{Object.entries(coursePodcasts).map(([id, podcast]) => <article className="card" key={id}>
        <h3>{courseTitles[id]}</h3><MediaFailure><audio controls preload="none" src={podcast.src} aria-label={courseTitles[id]}>Your browser cannot play this recording.</audio></MediaFailure>
        <details><summary>Read the transcript</summary><p style={{ whiteSpace: "pre-line" }}>{podcast.transcript}</p></details>
        <p><Link href={`/r/${id}`}>Open the related learning resource</Link></p>
      </article>)}</div>
    </section>}
    <section aria-labelledby="guided-listening"><h2 id="guided-listening">Guided listening</h2>
      <p>Listen to introductions and read short guidance from the self-directed learning collection.</p>
      <div className="cards">{[f23, f24, a21, a22].map(course => <article className="card" key={course.id}>
        <h3>{course.title}</h3>
        {"src" in course && course.src ? <><MediaFailure><audio controls preload="none" src={course.src} aria-label={`${course.title}: introduction`}>Your browser cannot play this recording.</audio></MediaFailure><details><summary>Read the introduction</summary>{course.turns.map((turn, i) => <p key={i}>{turn.text}</p>)}</details></> : null}
        {course.guidance.map(item => <div key={item.id} style={{ marginTop: "1.25rem" }}>{item.title.trim().toLowerCase() === course.title.trim().toLowerCase() ? null : <h4>{item.title}</h4>}{item.durationSeconds < SHORT_RECORDING_SECONDS ? <p style={{ whiteSpace: "pre-line" }}>{item.text}</p> : <><MediaFailure><audio controls preload="none" src={item.src} aria-label={item.title}>Your browser cannot play this recording.</audio></MediaFailure><details><summary>Read the transcript</summary><p style={{ whiteSpace: "pre-line" }}>{item.text}</p></details></>}</div>)}
      </article>)}</div>
    </section>
    <section aria-labelledby="course-audio"><h2 id="course-audio">Listen within a course</h2>
      <p>These courses include audio, video, captions and transcripts where recordings are available.</p>
      <ul className="list"><li><Link href="/trainings/assertive-communication">Assertive Communication</Link></li><li><Link href="/trainings/cultural-humility">Cultural Humility</Link></li><li><Link href="/trainings/psychological-safety">Psychological Safety</Link></li></ul>
    </section>
  </div>;
}
