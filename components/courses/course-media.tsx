"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { courseMediaSrc } from "@/lib/media/course-media";

/**
 * Pictures and players for the course pages moved from the original One DSD app. Their files are served through
 * lib/media/course-media.ts; when a file does not load (for example before the media are in the shared bucket), the
 * picture or player is hidden and the words stay on the page.
 */

export function CourseImage({ src, alt, className, caption, loading = "lazy" }: { src: string; alt: string; className?: string; caption?: ReactNode; loading?: "lazy" | "eager" }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // A picture that failed before the page became interactive reports no error event; check once after hydration.
  useEffect(() => { const img = ref.current; if (img?.complete && img.naturalWidth === 0) setFailed(true); }, []);
  if (failed) return caption ? <p className="course-image-note">{caption}</p> : null;
  // eslint-disable-next-line @next/next/no-img-element -- files come from the media bucket or the original app, not next/image
  const image = <img ref={ref} src={courseMediaSrc(src)} alt={alt} loading={loading} className={className} onError={() => setFailed(true)} />;
  return caption !== undefined ? <figure>{image}{caption ? <figcaption>{caption}</figcaption> : null}</figure> : image;
}

function pauseOthers(current: HTMLMediaElement) {
  document.querySelectorAll<HTMLMediaElement>("audio, video").forEach(media => { if (media !== current) media.pause(); });
}

/** An audio player. When the recording does not load, a short note replaces it; the transcript is given separately. */
export function CourseAudio({ src, title }: { src: string; title: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <p className="course-media-note" role="status">This recording is not available right now. The words are below.</p>;
  return <audio className="course-audio" controls preload="none" src={courseMediaSrc(src)} aria-label={title} onError={() => setFailed(true)} onPlay={event => pauseOthers(event.currentTarget)} />;
}

/** A video with captions and its transcript. When the video does not load, it is hidden and the transcript opens. */
export function CourseVideo({ src, captions, poster, title, transcript }: { src: string; captions?: string; poster?: string; title: string; transcript?: string[] }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { const video = ref.current; if (video && (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE)) setFailed(true); }, []);
  return <figure className="course-video">
    {failed ? <p className="course-media-note" role="status">This video is not available right now. Every word is in the transcript below.</p>
      : <video ref={ref} controls playsInline preload="metadata" poster={courseMediaSrc(poster)} aria-label={title} onError={() => setFailed(true)} onPlay={event => pauseOthers(event.currentTarget)}>
        <source src={courseMediaSrc(src)} type="video/mp4" onError={() => setFailed(true)} />
        {captions ? <track kind="captions" src={courseMediaSrc(captions)} srcLang="en" label="English" default /> : null}
        Your browser cannot play this video. The transcript below has every word.
      </video>}
    {transcript?.length ? <details open={failed}><summary>Read the transcript</summary>{transcript.map((line, i) => <p key={i}>{line}</p>)}</details> : null}
  </figure>;
}
