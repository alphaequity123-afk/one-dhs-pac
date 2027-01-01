"use client";

import { useState, type SyntheticEvent } from "react";
import { MediaFailure } from "@/components/media-failure";
import styles from "./community-lesson.module.css";

type Cue = { start: number; text: string };

export function ConversationPlayer({ src, cues, heading = "disability-heading" }: { src: string; cues: Cue[]; heading?: string }) {
  const [active, setActive] = useState(-1);

  function follow(event: SyntheticEvent<HTMLAudioElement>) {
    const { currentTime, ended } = event.currentTarget;
    const next = cues.findIndex(cue => cue.start > currentTime);
    setActive(ended ? -1 : (next < 0 ? cues.length : next) - 1);
  }

  return <div>
    <MediaFailure message="The recording is unavailable. You can read the transcript below.">
      <audio controls preload="none" aria-labelledby={heading} src={src}
        onTimeUpdate={follow} onSeeked={follow} onEnded={() => setActive(-1)} />
    </MediaFailure>
    <details className={styles.words}>
      <summary>Read the transcript</summary>
      <p>{cues.map(({ start, text }, index) =>
        <span key={start} aria-current={index === active ? "true" : undefined}>
          {index > 0 && " "}{text}
        </span>
      )}</p>
    </details>
  </div>;
}
