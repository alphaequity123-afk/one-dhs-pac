"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./feature.module.css";
import { CaptionsBelow } from "@/components/captions-below";

type Chapter = {
  id: string | number;
  title: string;
  guide: number;
  start: number;
  end: number;
};

function isChapter(entry: unknown): entry is Chapter {
  if (!entry || typeof entry !== "object") return false;
  const item = entry as Partial<Chapter>;
  return (
    (typeof item.id === "string" || typeof item.id === "number") &&
    typeof item.title === "string" &&
    item.title.length > 0 &&
    typeof item.start === "number" &&
    Number.isFinite(item.start) &&
    item.start >= 0 &&
    typeof item.end === "number" &&
    Number.isFinite(item.end) &&
    item.end > item.start &&
    typeof item.guide === "number"
  );
}
function clock(seconds: number) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export default function FeaturePlayer({
  media,
  title,
}: {
  media: string;
  title: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const pendingSeek = useRef<number | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterError, setChapterError] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [time, setTime] = useState(0);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadChapters() {
      try {
        const response = await fetch(`${media}/chapters.json`, {
          signal: controller.signal,
        });
        if (!response.ok) throw Error("chapters");
        const data: unknown = await response.json();
        if (!Array.isArray(data) || !data.length || !data.every(isChapter))
          throw Error("chapters");
        setChapters(data);
        setChapterError(false);
      } catch {
        if (!controller.signal.aborted) setChapterError(true);
      }
    }
    void loadChapters();
    return () => controller.abort();
  }, [media, retry]);

  function seek(start: number) {
    const element = video.current;
    if (!element) return;
    setTime(start);
    if (element.readyState >= 1) element.currentTime = start;
    else pendingSeek.current = start;
    void element.play().catch(() => {
      // The native play button stays available when a browser requires a fresh activation.
    });
  }

  return (
    <div className={styles.watch}>
      <div>
        <video
          ref={video}
          className={styles.video}
          controls
          playsInline
          preload="metadata"
          src={`${media}/video.mp4`}
          poster={`${media}/poster.png`}
          aria-label={title}
          onLoadedMetadata={(event) => {
            setVideoError(false);
            if (pendingSeek.current !== null) {
              event.currentTarget.currentTime = pendingSeek.current;
              pendingSeek.current = null;
            }
          }}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onSeeked={(event) => setTime(event.currentTarget.currentTime)}
          onError={() => setVideoError(true)}
        >
          <track
            kind="captions"
            src={`${media}/captions.vtt`}
            srcLang="en"
            label="English"
            default
          />
        </video>
        <CaptionsBelow media={video} label={title} />
        {videoError && (
          <p role="status">
            The video could not load.{" "}
            <button
              className={styles.linkButton}
              type="button"
              onClick={() => video.current?.load()}
            >
              Try the video again
            </button>{" "}
            or{" "}
            <a
              href="#transcript"
              onClick={() =>
                document.getElementById("transcript")?.setAttribute("open", "")
              }
            >
              read the transcript
            </a>
            .
          </p>
        )}
      </div>
      <section className={styles.chapters} aria-labelledby="chapter-heading">
        <h2 id="chapter-heading">Chapters</h2>
        {chapters.length > 0 ? (
          <ol>
            {chapters.map((chapter) => (
              <li key={chapter.id}>
                <button
                  type="button"
                  onClick={() => seek(chapter.start)}
                  aria-current={
                    time >= chapter.start && time < chapter.end
                      ? "step"
                      : undefined
                  }
                >
                  <span>{chapter.title}</span>
                  <span className={styles.time}>{clock(chapter.start)}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : chapterError ? (
          <p role="status">
            Chapter times could not load.{" "}
            <button
              className={styles.linkButton}
              type="button"
              onClick={() => setRetry((value) => value + 1)}
            >
              Try again
            </button>
            .
          </p>
        ) : (
          <p role="status">Loading chapter times…</p>
        )}
      </section>
    </div>
  );
}
