import { MediaFailure } from "@/components/media-failure";
import type { LessonVideo as Video } from "@/lib/rise/videos";

const length = (seconds: number) => { const minutes = Math.max(1, Math.round(seconds / 60)); return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`; };

/**
 * A lesson's recorded discussion, as the original application showed it at the top of the lesson (owner,
 * 2026-12-21: nothing is lost). Captions come with the recording; the full conversation is written out below it.
 */
export function LessonVideo({ video, title }: { video: Video; title: string }) {
  return <section className="lesson-video" aria-label={`Watch: ${title}`}>
    <MediaFailure message="This video could not be loaded. Read the conversation below.">
      <video controls playsInline preload="none" poster={video.poster} aria-label={`Watch: ${title}`} style={{ width: "100%", maxWidth: "46rem", aspectRatio: "16 / 9", background: "#102b40" }}>
        <source src={video.src} type="video/mp4" />
        <track kind="captions" src={video.captions} srcLang="en" label="English" default />
        <a href={video.src}>Open the video</a>
      </video>
    </MediaFailure>
    <p className="meta">{length(video.seconds)}</p>
    <details>
      <summary>Read the conversation</summary>
      {video.transcript.map((line, i) => <p key={i}>{line}</p>)}
    </details>
  </section>;
}
