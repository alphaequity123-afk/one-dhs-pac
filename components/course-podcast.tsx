import coursePodcasts from "@/data/audio/course-podcasts.json";
import completedPodcasts from "@/data/audio/completed-course-podcasts.json";
import { MediaFailure } from "@/components/media-failure";

type Podcast = { src: string; transcript: string; seconds: number };
const PODCASTS: Record<string, Podcast> = { ...coursePodcasts, ...completedPodcasts };

/** The course slugs that carry a two-voice podcast. */
export const coursePodcastSlugs = (): string[] => Object.keys(PODCASTS);

const length = (seconds: number) => { const minutes = Math.round(seconds / 60); return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`; };

/**
 * A course's two-voice podcast, as the original course page offered it (owner, 2026-12-21: old course addresses open
 * this page and keep their podcasts). The recordings keep their approved cast and their address; the conversation's
 * words are shown with it.
 */
export function CoursePodcast({ slug, title }: { slug: string; title: string }) {
  const podcast = Object.hasOwn(PODCASTS, slug) ? PODCASTS[slug] : undefined;
  if (!podcast) return null;
  const [heading, ...rest] = podcast.transcript.trim().split(/\n{2,}/);
  const turns = /:/.test(heading) ? [heading, ...rest] : rest;
  return <section className="course-podcast" id="course-audio" aria-labelledby="course-audio-title">
    <h2 id="course-audio-title">Listen to the podcast</h2>
    <p className="meta">{length(podcast.seconds)}</p>
    <MediaFailure message="This recording could not be loaded. Read the conversation below.">
      <audio controls preload="none" src={podcast.src} aria-label={`Podcast: ${title}`}>Your browser cannot play this recording. Read the conversation below.</audio>
    </MediaFailure>
    <details>
      <summary>Read the conversation</summary>
      {turns.map((turn, i) => <p key={i}>{turn}</p>)}
    </details>
  </section>;
}
