import type { Metadata } from "next";
import Link from "next/link";
import styles from "@/lib/leadership/style-podcasts.json";
import equityTranscript from "@/public/audio/transcripts/dhs-equity-policy-and-toolkit.json";
import accessTranscript from "@/public/audio/transcripts/anti-racism-public-service.json";

export const metadata: Metadata = { title: "Audio library" };

const conversations = [
  { id: "equity-toolkit", title: "DHS equity policy and toolkit", src: "/audio/dhs-equity-policy-and-toolkit.mp3", transcript: equityTranscript },
  { id: "anti-racism-public-service", title: "Fair access in public service: the rules we inherit", src: "/audio/anti-racism-public-service.mp3", transcript: accessTranscript },
];

export default function AudioLibraryPage() {
  return <div className="shell" style={{ maxWidth: "70rem", paddingBottom: "3rem" }}>
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / Audio library</nav>
    <h1>Audio library</h1>
    <p className="lede">Listen to conversations and course recordings, or read the words alongside them.</p>
    <section aria-labelledby="conversations"><h2 id="conversations">Conversations</h2>
      <div className="cards">{conversations.map(item => <article className="card" id={`podcast-${item.id}`} key={item.id}>
        <h3>{item.title}</h3>
        <audio controls preload="none" src={item.src} aria-label={item.title}>Your browser cannot play this recording.</audio>
        <details><summary>Read the transcript</summary>
          {item.transcript.status !== "reviewed" ? <p>This transcript has not been reviewed against the recording.</p> : null}
          {item.transcript.segments.map((segment, index) => <p key={index}>{segment.text}</p>)}
        </details>
      </article>)}</div>
    </section>
    <section aria-labelledby="leadership-audio"><h2 id="leadership-audio">Leadership conversations</h2>
      <p>Listen to the conversations on the leadership style pages, with their transcripts.</p>
      <ul className="list">{Object.entries(styles).map(([slug, podcast]) => <li key={slug}><Link href={`/learn/leadership/styles/${slug}`}>{podcast.title}</Link></li>)}</ul>
    </section>
    <section aria-labelledby="course-audio"><h2 id="course-audio">Listen within a course</h2>
      <p>These courses include audio, video, captions and transcripts where recordings are available.</p>
      <ul className="list"><li><Link href="/trainings/assertive-communication">Assertive Communication</Link></li><li><Link href="/trainings/cultural-humility">Cultural Humility</Link></li><li><Link href="/trainings/psychological-safety">Psychological Safety</Link></li></ul>
    </section>
  </div>;
}
