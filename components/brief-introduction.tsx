import introductions from "@/data/brief-introductions.json";
import { MediaFailure } from "@/components/media-failure";

type Introduction = { seconds: number; transcript: string[] };

/**
 * A spoken introduction at the top of a community brief, in the program owner's voice (owner request, 2026-12-20).
 * The recording is a fixed file; there is no generated or fallback voice. The transcript is always available.
 */
export function BriefIntroduction({ slug, title }: { slug: string; title: string }) {
  const id = slug.replace(/^community-/, "");
  const introduction = (introductions as Record<string, Introduction>)[id];
  if (!introduction) return null;
  const minutes = Math.max(1, Math.round(introduction.seconds / 60));
  return <section className="brief-introduction" aria-labelledby="brief-introduction-title">
    <h2 id="brief-introduction-title">An introduction to this brief</h2>
    <p id="brief-introduction-help">Listen to a short introduction to this brief, about {minutes === 1 ? "1 minute" : `${minutes} minutes`}. The words are below.</p>
    <MediaFailure message="This recording could not be loaded. Read the introduction below, or try again."><audio controls preload="none" controlsList="nodownload" aria-label={`Listen: an introduction to ${title}`} aria-describedby="brief-introduction-help" src={`/equity-toolkit-additions/audio/${id}.mp3`} /></MediaFailure>
    <details className="transcript">
      <summary>Read the introduction</summary>
      {introduction.transcript.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    </details>
  </section>;
}
